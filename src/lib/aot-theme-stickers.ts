export type AotStickerPlacement =
  | "flashcards-eren"
  | "flashcards-sasha"
  | "tutor-levi"
  | "tutor-eren"
  | "exam-eren"
  | "library-group"
  | "focus-colossal"
  | "profile-eren"
  | "theme-eren"
  | "footer";

export type AotThemeSticker = {
  src: string;
  width: number;
  height: number;
};

const aotThemeId = "aot";

const stickersByPlacement = {
  "flashcards-eren": {
    src: "/images/aot/bgclear_transparent_736x736(6).png",
    width: 736,
    height: 736,
  },
  "flashcards-sasha": {
    src: "/images/aot/bgclear_transparent_736x736(5).png",
    width: 736,
    height: 736,
  },
  "tutor-levi": {
    src: "/images/aot/bgclear_transparent_548x688.png",
    width: 548,
    height: 688,
  },
  "tutor-eren": {
    src: "/images/aot/the-yegar-transparent.png",
    width: 736,
    height: 736,
  },
  "exam-eren": {
    src: "/images/aot/bgclear_transparent_736x736(7).png",
    width: 736,
    height: 736,
  },
  "library-group": {
    src: "/images/aot/bgclear_transparent_564x564.png",
    width: 564,
    height: 564,
  },
  "focus-colossal": {
    src: "/images/aot/bgclear_transparent_630x630.png",
    width: 630,
    height: 630,
  },
  "profile-eren": {
    src: "/images/aot/bgclear_transparent_600x600(4).png",
    width: 600,
    height: 600,
  },
  "theme-eren": {
    src: "/images/aot/bgclear_transparent_736x736(9).png",
    width: 736,
    height: 736,
  },
  footer: {
    src: "/images/aot/bgclear_transparent_736x714.png",
    width: 736,
    height: 714,
  },
} satisfies Record<AotStickerPlacement, AotThemeSticker>;

export function isAotTheme(themeId: string): boolean {
  return themeId === aotThemeId;
}

export function getAotThemeSticker(
  themeId: string,
  placement: AotStickerPlacement,
): AotThemeSticker | undefined {
  return isAotTheme(themeId) ? stickersByPlacement[placement] : undefined;
}

export const aotStickerPlacements =
  Object.keys(stickersByPlacement) as AotStickerPlacement[];
