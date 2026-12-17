import type { ThemeOption } from "./themes";

export type ThemeTransitionFrame = Keyframe & {
  clipPath?: string;
};

export type ThemeTransitionConfig = {
  themeId: string;
  animationType: "color-dissolve";
  durationMs: number;
  easing: string;
  mobileAnimationVariant: "compact-color-dissolve";
  frames: readonly ThemeTransitionFrame[];
  mobileFrames: readonly ThemeTransitionFrame[];
  primaryColor: string;
  secondaryColor: string;
};

export type ThemeTransitionRequest = {
  token: number;
  fromTheme: ThemeOption;
  toTheme: ThemeOption;
};

const makeFrames = (middleRadius: number): ThemeTransitionFrame[] => [
  { clipPath: "circle(150vmax at 50% 50%)", offset: 0 },
  { clipPath: `circle(${middleRadius}vmax at 50% 50%)`, offset: 0.42 },
  { clipPath: "circle(0vmax at 50% 50%)", offset: 1 },
];

export function createThemeTransitionConfig(theme: ThemeOption): ThemeTransitionConfig {
  return {
    themeId: theme.id,
    animationType: "color-dissolve",
    durationMs: 850,
    easing: "cubic-bezier(0.2, 0.72, 0.2, 1)",
    mobileAnimationVariant: "compact-color-dissolve",
    frames: makeFrames(98),
    mobileFrames: makeFrames(84),
    primaryColor: theme.colors.accent,
    secondaryColor: theme.colors.secondary,
  };
}
