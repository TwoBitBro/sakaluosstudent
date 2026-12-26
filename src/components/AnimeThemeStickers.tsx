import Image from "next/image";
import {
  getAnimeThemeSticker,
  type AnimeStickerPlacement,
} from "@/lib/anime-theme-stickers";

/**
 * Strictly theme-scoped sticker badges for Naruto, One Piece, and Bleach.
 * Renders nothing on any other theme.
 */
export default function AnimeThemeStickers({
  themeId,
  placement,
}: {
  themeId: string;
  placement: AnimeStickerPlacement;
}) {
  const sticker = getAnimeThemeSticker(themeId, placement);
  if (!sticker) return null;

  return (
    <div
      className={`anime-theme-sticker anime-theme-sticker--${placement} anime-theme-sticker--${themeId}`}
      aria-hidden="true"
    >
      <Image
        className="anime-theme-sticker-img"
        src={sticker.src}
        alt=""
        width={sticker.width}
        height={sticker.height}
        sizes={placement === "header-badge" ? "(max-width: 600px) 52px, 68px" : "(max-width: 600px) 60px, 78px"}
        unoptimized
        loading="eager"
      />
    </div>
  );
}
