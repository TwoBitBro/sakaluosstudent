export type AnimeStickerPlacement = "header-badge" | "footer-left";

export type AnimeStickerAsset = {
  src: string;
  width: number;
  height: number;
};

type AnimeThemeId = "naruto" | "one-piece" | "bleach";

const animeStickers: Record<AnimeThemeId, Record<AnimeStickerPlacement, AnimeStickerAsset>> = {
  naruto: {
    "header-badge": { src: "/images/naruto/naruto-emblem.png", width: 512, height: 512 },
    "footer-left": { src: "/images/naruto/naruto-fox.png", width: 512, height: 512 },
  },
  "one-piece": {
    "header-badge": { src: "/images/one-piece/op-hat.png", width: 512, height: 512 },
    "footer-left": { src: "/images/one-piece/op-ship.png", width: 512, height: 512 },
  },
  bleach: {
    "header-badge": { src: "/images/bleach/bleach-blade.png", width: 512, height: 512 },
    "footer-left": { src: "/images/bleach/bleach-mask.png", width: 512, height: 512 },
  },
};

export function isNewAnimeTheme(themeId: string): themeId is AnimeThemeId {
  return themeId === "naruto" || themeId === "one-piece" || themeId === "bleach";
}

export function getAnimeThemeSticker(
  themeId: string,
  placement: AnimeStickerPlacement,
): AnimeStickerAsset | undefined {
  if (!isNewAnimeTheme(themeId)) return undefined;
  return animeStickers[themeId][placement];
}
