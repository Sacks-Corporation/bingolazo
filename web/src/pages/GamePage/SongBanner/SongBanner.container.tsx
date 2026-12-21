import { SongBanner } from './SongBanner';

interface SongBannerContainerProps {
  /** `null` mientras el título está oculto. */
  revealed: { name: string; artist?: string } | null;
}

export function SongBannerContainer({ revealed }: SongBannerContainerProps) {
  return <SongBanner revealed={revealed} />;
}
