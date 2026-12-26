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

  // One Piece: display Luffy's Straw Hat AND the Thousand Sunny side-by-side on the header.
  if (themeId === "one-piece" && placement === "header-badge") {
    const ship = getAnimeThemeSticker(themeId, "footer-left");
    return (
      <div className="anime-theme-sticker-pair" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--header-badge anime-theme-sticker--one-piece">
          <Image
            className="anime-theme-sticker-img"
            src={sticker.src}
            alt=""
            width={sticker.width}
            height={sticker.height}
            sizes="(max-width: 600px) 44px, 60px"
            unoptimized
            loading="eager"
          />
        </div>
        {ship && (
          <div className="anime-theme-sticker anime-theme-sticker--header-badge anime-theme-sticker--one-piece anime-theme-sticker--ship">
            <Image
              className="anime-theme-sticker-img"
              src={ship.src}
              alt=""
              width={ship.width}
              height={ship.height}
              sizes="(max-width: 600px) 44px, 60px"
              unoptimized
              loading="eager"
            />
          </div>
        )}
      </div>
    );
  }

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
