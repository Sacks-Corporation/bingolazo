import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/guards/jwt-auth.guard';
import { YoutubeService, type Playlist } from './youtube.service';

@Controller('youtube')
@UseGuards(JwtAuthGuard)
export class YoutubeController {
  constructor(private readonly youtube: YoutubeService) {}

  @Get('playlists')
  playlists(@Req() request: AuthenticatedRequest): Promise<Playlist[]> {
    return this.youtube.getPlaylists(request.user._id.toString());
  }
}
