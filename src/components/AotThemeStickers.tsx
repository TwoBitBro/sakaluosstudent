import Image from "next/image";
import {
  getAotThemeSticker,
  type AotStickerPlacement,
} from "@/lib/aot-theme-stickers";

export default function AotThemeStickers({
  themeId,
  placement,
}: {
  themeId: string;
  placement: AotStickerPlacement;
}) {
  const sticker = getAotThemeSticker(themeId, placement);
  if (!sticker) return null;

  return (
    <div
      className={`aot-sticker aot-sticker--${placement}`}
      aria-hidden="true"
    >
      <Image
        className="aot-sticker-image"
        src={sticker.src}
        alt=""
        width={sticker.width}
        height={sticker.height}
        sizes="(max-width: 540px) 76px, 100px"
        loading="eager"
        unoptimized={placement === "tutor-eren"}
      />
    </div>
  );
}
