import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import {
  describeError,
  GOOGLE_TIMEOUT_MS,
  isInvalidGrant,
  readField,
} from '../auth/google-errors';
import type { AppConfig, GoogleConfig } from '../config/configuration';
import { UsersService } from '../users/users.service';

const PLAYLISTS_URL = 'https://www.googleapis.com/youtube/v3/playlists';
const PLAYLIST_ITEMS_URL =
  'https://www.googleapis.com/youtube/v3/playlistItems';
// El máximo que acepta YouTube por página.
const PAGE_SIZE = 50;
const PLAYLIST_PARTS = 'snippet,contentDetails,status';

export type PlaylistPrivacy = 'public' | 'unlisted' | 'private';

export interface Playlist {
  id: string;
  title: string;
  thumbnail?: string;
  videoCount: number;
  /** Las privadas se listan, pero el reproductor no las puede usar. */
  privacy: PlaylistPrivacy;
}

/** Un video que se puede reproducir. */
export interface Video {
  id: string;
  title: string;
}

interface YoutubePlaylistItem {
  snippet: { title: string; resourceId: { videoId?: string } };
  // Los videos borrados llegan como `privacyStatusUnspecified`.
  status?: { privacyStatus?: string };
}

interface YoutubePlaylistItemPage {
  items?: YoutubePlaylistItem[];
  nextPageToken?: string;
}

// Solo estos se pueden reproducir: los privados y los borrados siguen en la
// playlist, pero el reproductor no los muestra.
const PLAYABLE_PRIVACY = new Set(['public', 'unlisted']);

interface YoutubePlaylist {
  id: string;
  snippet: {
    title: string;
    thumbnails?: { default?: { url: string }; medium?: { url: string } };
  };
  contentDetails: { itemCount: number };
  status: { privacyStatus: PlaylistPrivacy };
}

interface YoutubePlaylistPage {
  items?: YoutubePlaylist[];
  nextPageToken?: string;
}

function toPlaylist(item: YoutubePlaylist): Playlist {
  const { title, thumbnails } = item.snippet;
  const thumbnail = thumbnails?.medium?.url ?? thumbnails?.default?.url;

  return {
    id: item.id,
    title,
    ...(thumbnail && { thumbnail }),
    videoCount: item.contentDetails.itemCount,
    privacy: item.status.privacyStatus,
  };
}

/** El motivo que informa YouTube, por ejemplo `quotaExceeded`. */
function getReason(error: unknown): unknown {
  return readField(error, 'response', 'data', 'error', 'errors', '0', 'reason');
}

@Injectable()
export class YoutubeService {
  private readonly logger = new Logger(YoutubeService.name);
  private readonly google: GoogleConfig;

  constructor(
    config: ConfigService<AppConfig, true>,
    private readonly users: UsersService,
  ) {
    this.google = config.get('google', { infer: true });
  }

  /**
   * Playlists propias del usuario. YouTube no permite listar las que guardó
   * de otros canales.
   */
  async getPlaylists(userId: string): Promise<Playlist[]> {
    const client = await this.connect(userId);
    const playlists: Playlist[] = [];
    let pageToken: string | undefined;

    try {
      do {
        const { data } = await client.request<YoutubePlaylistPage>({
          url: PLAYLISTS_URL,
          params: {
            part: PLAYLIST_PARTS,
            mine: true,
            maxResults: PAGE_SIZE,
            ...(pageToken && { pageToken }),
          },
        });

        playlists.push(...(data.items ?? []).map(toPlaylist));
        pageToken = data.nextPageToken;
      } while (pageToken);
    } catch (error) {
      // La cuenta de Google todavía no tiene un canal de YouTube.
      if (getReason(error) === 'channelNotFound') {
        return [];
      }

      throw this.toHttpException(error);
    }

    return playlists;
  }

  /**
   * Una playlist por su id, propia o de otro canal. Las privadas de otros
   * canales son indistinguibles de las que no existen.
   */
  async getPlaylist(userId: string, playlistId: string): Promise<Playlist> {
    const client = await this.connect(userId);
    let items: YoutubePlaylist[] | undefined;

    try {
      const { data } = await client.request<YoutubePlaylistPage>({
        url: PLAYLISTS_URL,
        params: { part: PLAYLIST_PARTS, id: playlistId },
      });
      items = data.items;
    } catch (error) {
      const reason = getReason(error);

      if (reason !== 'playlistNotFound' && reason !== 'playlistForbidden') {
        throw this.toHttpException(error);
      }
    }

    // YouTube acepta varios ids separados por comas: solo vale el exacto.
    const item = items?.find(({ id }) => id === playlistId);

    if (!item) {
      throw new NotFoundException('La playlist no existe o es privada.');
    }

    return toPlaylist(item);
  }

  /**
   * Videos que se pueden reproducir de una playlist, en su orden y sin
   * repetidos. Responde 404 si la playlist ya no existe o es privada de otro
   * canal.
   */
  async getPlaylistVideos(
    userId: string,
    playlistId: string,
  ): Promise<Video[]> {
    const client = await this.connect(userId);
    const videos = new Map<string, Video>();
    let pageToken: string | undefined;

    try {
      do {
        const { data } = await client.request<YoutubePlaylistItemPage>({
          url: PLAYLIST_ITEMS_URL,
          params: {
            part: 'snippet,status',
            playlistId,
            maxResults: PAGE_SIZE,
            ...(pageToken && { pageToken }),
          },
        });

        for (const { snippet, status } of data.items ?? []) {
          const id = snippet.resourceId.videoId;

          if (
            id &&
            !videos.has(id) &&
            PLAYABLE_PRIVACY.has(status?.privacyStatus ?? '')
          ) {
            videos.set(id, { id, title: snippet.title });
          }
        }

        pageToken = data.nextPageToken;
      } while (pageToken);
    } catch (error) {
      const reason = getReason(error);

      if (
        reason === 'playlistNotFound' ||
        reason === 'playlistItemsNotAccessible'
      ) {
        throw new NotFoundException('La playlist no existe o es privada.');
      }

      throw this.toHttpException(error);
    }

    return [...videos.values()];
  }

  // Un cliente por pedido: guarda las credenciales de un usuario puntual.
  private async connect(userId: string): Promise<OAuth2Client> {
    const refreshToken = await this.users.getYoutubeRefreshToken(userId);

    if (!refreshToken) {
      throw this.notConnected();
    }

    const client = new OAuth2Client({
      clientId: this.google.clientId,
      clientSecret: this.google.clientSecret,
      transporterOptions: { timeout: GOOGLE_TIMEOUT_MS },
    });
    client.setCredentials({ refresh_token: refreshToken });

    return client;
  }

  private toHttpException(error: unknown) {
    const reason = getReason(error);

    if (isInvalidGrant(error) || reason === 'insufficientPermissions') {
      return this.notConnected();
    }

    this.logger.error(
      `No se pudieron leer las playlists de YouTube: ${describeError(error)}` +
        (typeof reason === 'string' ? ` (${reason})` : ''),
    );

    return new ServiceUnavailableException('YouTube no está disponible.');
  }

  // 403 y no 401: la sesión de Bingolazo sigue siendo válida, y los clientes
  // la cierran ante un 401.
  private notConnected() {
    return new ForbiddenException(
      'YouTube no está conectado. Volvé a ingresar con Google y aceptá el permiso.',
    );
  }
}
