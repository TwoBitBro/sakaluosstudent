export type BtsThemeSticker = {
  src: string;
  width: number;
  height: number;
  variant: "orbit" | "portrait" | "group";
};

const stickersByTheme = {
  army: {
    src: "/images/bts/bts-army-orbit.png",
    width: 1536,
    height: 1536,
    variant: "orbit",
  },
  "army-love-yourself": {
    src: "/images/bts/bts-pastel-logo.png",
    width: 1031,
    height: 1536,
    variant: "portrait",
  },
  "army-map-soul": {
    src: "/images/bts/bts-black-logo.png",
    width: 1191,
    height: 1536,
    variant: "portrait",
  },
  "army-spring-day": {
    src: "/images/bts/bts-group-photo.png",
    width: 1185,
    height: 1536,
    variant: "group",
  },
  "army-dynamite": {
    src: "/images/bts/bts-pastel-logo.png",
    width: 1031,
    height: 1536,
    variant: "portrait",
  },
} satisfies Record<string, BtsThemeSticker>;

function isBtsThemeId(themeId: string): themeId is keyof typeof stickersByTheme {
  return Object.prototype.hasOwnProperty.call(stickersByTheme, themeId);
}

export function getBtsThemeSticker(themeId: string): BtsThemeSticker | undefined {
  return isBtsThemeId(themeId) ? stickersByTheme[themeId] : undefined;
}

export function hasBtsThemeStickers(themeId: string): boolean {
  return getBtsThemeSticker(themeId) !== undefined;
}

export const btsThemeStickerIds = Object.keys(stickersByTheme);
