export type DemonSlayerStickerPlacement =
  | "logo"
  | "peeking"
  | "squad"
  | "huh"
  | "nezuko"
  | "muichiro"
  | "giyu";

export type DemonSlayerThemeSticker = {
  src: string;
  width: number;
  height: number;
};

const demonSlayerThemeId = "demon-slayer-tanjiro";

const stickersByPlacement = {
  logo: {
    src: "/images/demon-slayer/bgclear_transparent_736x736.png",
    width: 736,
    height: 736,
  },
  peeking: {
    src: "/images/demon-slayer/bgclear_transparent_736x1446.png",
    width: 736,
    height: 1446,
  },
  squad: {
    src: "/images/demon-slayer/bgclear_transparent_736x787.png",
    width: 736,
    height: 787,
  },
  huh: {
    src: "/images/demon-slayer/bgclear_transparent_532x568.png",
    width: 532,
    height: 568,
  },
  nezuko: {
    src: "/images/demon-slayer/bgclear_transparent_600x600.png",
    width: 600,
    height: 600,
  },
  muichiro: {
    src: "/images/demon-slayer/bgclear_transparent_736x736(2).png",
    width: 736,
    height: 736,
  },
  giyu: {
    src: "/images/demon-slayer/bgclear_transparent_736x736(1).png",
    width: 736,
    height: 736,
  },
} satisfies Record<DemonSlayerStickerPlacement, DemonSlayerThemeSticker>;

export function isDemonSlayerTheme(themeId: string): boolean {
  return themeId === demonSlayerThemeId;
}

export function getDemonSlayerThemeSticker(
  themeId: string,
  placement: DemonSlayerStickerPlacement,
): DemonSlayerThemeSticker | undefined {
  return isDemonSlayerTheme(themeId) ? stickersByPlacement[placement] : undefined;
}

export const demonSlayerStickerPlacements =
  Object.keys(stickersByPlacement) as DemonSlayerStickerPlacement[];
