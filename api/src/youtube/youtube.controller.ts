import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/guards/jwt-auth.guard';
import { PlaylistParamsDto } from './dto/playlist-params.dto';
import { YoutubeService, type Playlist } from './youtube.service';

@Controller('youtube')
@UseGuards(JwtAuthGuard)
export class YoutubeController {
  constructor(private readonly youtube: YoutubeService) {}

  @Get('playlists')
  playlists(@Req() request: AuthenticatedRequest): Promise<Playlist[]> {
    return this.youtube.getPlaylists(request.user._id.toString());
  }

  @Get('playlists/:id')
  playlist(
    @Req() request: AuthenticatedRequest,
    @Param() { id }: PlaylistParamsDto,
  ): Promise<Playlist> {
    return this.youtube.getPlaylist(request.user._id.toString(), id);
  }
}
