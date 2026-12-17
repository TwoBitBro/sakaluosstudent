import Image from "next/image";
import {
  getDemonSlayerThemeSticker,
  type DemonSlayerStickerPlacement,
} from "@/lib/demon-slayer-theme-stickers";

export default function DemonSlayerThemeStickers({
  themeId,
  placement,
}: {
  themeId: string;
  placement: DemonSlayerStickerPlacement;
}) {
  const sticker = getDemonSlayerThemeSticker(themeId, placement);
  if (!sticker) return null;

  return (
    <div
      className={`demon-slayer-sticker demon-slayer-sticker--${placement}`}
      aria-hidden="true"
    >
      <Image
        className="demon-slayer-sticker-image"
        src={sticker.src}
        alt=""
        width={sticker.width}
        height={sticker.height}
        sizes="(max-width: 540px) 84px, 110px"
        unoptimized
        loading="eager"
      />
    </div>
  );
}
