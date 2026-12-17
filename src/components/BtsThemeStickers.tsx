import Image from "next/image";
import { getBtsThemeSticker } from "@/lib/bts-theme-stickers";

export default function BtsThemeStickers({ themeId }: { themeId: string }) {
  const sticker = getBtsThemeSticker(themeId);
  if (!sticker) return null;

  return (
    <div className={`bts-sticker-layer bts-sticker-layer--${sticker.variant}`} aria-hidden="true">
      <Image
        className="bts-sticker-image"
        src={sticker.src}
        alt=""
        width={sticker.width}
        height={sticker.height}
        sizes="(max-width: 540px) 100px, 180px"
        unoptimized
        loading="eager"
      />
    </div>
  );
}
