import type { ThemeOption } from "./themes";

export type ThemeParticleEffect = "petals" | "leaves" | "snow" | "stars" | "burst" | "hearts";

export type ThemeTransitionFrame = Keyframe & {
  clipPath?: string;
};

export type ThemeTransitionConfig = {
  themeId: string;
  sceneId: string;
  animationType: string;
  primaryColor: string;
  secondaryColor: string;
  durationMs: number;
  easing: string;
  transitionStyle: "signature" | "peel";
  mobileAnimationVariant: string;
  particleEffect?: ThemeParticleEffect;
  pointerOrigin?: boolean;
  frames: readonly ThemeTransitionFrame[];
  mobileFrames: readonly ThemeTransitionFrame[];
};

export type ThemeTransitionOrigin = { x: number; y: number };
export type ThemeTransitionRequest = {
  token: number;
  fromTheme: ThemeOption;
  toTheme: ThemeOption;
  origin?: ThemeTransitionOrigin;
};

type MotionSpec = Omit<
  ThemeTransitionConfig,
  | "themeId"
  | "sceneId"
  | "primaryColor"
  | "secondaryColor"
>;

const frames = (
  start: string,
  middle: string,
  end: string,
  middleTransform?: string,
  endTransform?: string,
): ThemeTransitionFrame[] => [
  { clipPath: start, offset: 0 },
  { clipPath: middle, offset: 0.48, ...(middleTransform ? { transform: middleTransform } : {}) },
  { clipPath: end, offset: 1, ...(endTransform ? { transform: endTransform } : {}) },
];

const circleFrames = (
  middleRadius: number,
  mobileMiddleRadius: number,
  middleTransform?: string,
): Pick<MotionSpec, "frames" | "mobileFrames"> => ({
  frames: frames(
    "circle(150vmax at $x $y)",
    `circle(${middleRadius}vmax at $x $y)`,
    "circle(0vmax at $x $y)",
    middleTransform,
  ),
  mobileFrames: frames(
    "circle(150vmax at $x $y)",
    `circle(${mobileMiddleRadius}vmax at $x $y)`,
    "circle(0vmax at $x $y)",
    middleTransform,
  ),
});

const ellipseFrames = (
  middleWidth: number,
  middleHeight: number,
  mobileMiddleWidth: number,
  mobileMiddleHeight: number,
  middleTransform?: string,
): Pick<MotionSpec, "frames" | "mobileFrames"> => ({
  frames: frames(
    "ellipse(160% 160% at $x $y)",
    `ellipse(${middleWidth}% ${middleHeight}% at $x $y)`,
    "ellipse(0% 0% at $x $y)",
    middleTransform,
  ),
  mobileFrames: frames(
    "ellipse(160% 160% at $x $y)",
    `ellipse(${mobileMiddleWidth}% ${mobileMiddleHeight}% at $x $y)`,
    "ellipse(0% 0% at $x $y)",
    middleTransform,
  ),
});

const horizontalWave = (profile: readonly number[]) => {
  const [a, b, c, d, e] = profile;
  return `polygon(0 0, ${a}% 0, ${b}% 20%, ${c}% 40%, ${d}% 60%, ${e}% 80%, ${a}% 100%, 0 100%, 0 50%)`;
};

const verticalWave = (profile: readonly number[]) => {
  const [a, b, c, d, e] = profile;
  return `polygon(0 0, 100% 0, 100% ${a}%, 80% ${b}%, 60% ${c}%, 40% ${d}%, 20% ${e}%, 0 ${a}%)`;
};

const waveFrames = (
  direction: "horizontal" | "vertical",
  profile: readonly number[],
  mobileProfile: readonly number[],
  middleTransform?: string,
  endTransform?: string,
): Pick<MotionSpec, "frames" | "mobileFrames"> => {
  const path = direction === "horizontal" ? horizontalWave : verticalWave;
  const full = [100, 100, 100, 100, 100];
  const empty = [0, 0, 0, 0, 0];
  return {
    frames: frames(path(full), path(profile), path(empty), middleTransform, endTransform),
    mobileFrames: frames(path(full), path(mobileProfile), path(empty), middleTransform, endTransform),
  };
};

const curtainFrames = (): Pick<MotionSpec, "frames" | "mobileFrames"> => ({
  frames: frames(
    "inset(0 0 0 0)",
    "inset(0 46% 0 46%)",
    "inset(0 50% 100% 50%)",
    "scaleX(1.04)",
  ),
  mobileFrames: frames(
    "inset(0 0 0 0)",
    "inset(0 43% 0 43%)",
    "inset(0 50% 100% 50%)",
  ),
});

const paperPeelFrames = (): Pick<MotionSpec, "frames" | "mobileFrames"> => ({
  frames: [
    { clipPath: "inset(0)", transform: "perspective(1200px) rotateY(0deg) translateX(0)", offset: 0 },
    { clipPath: "inset(0)", transform: "perspective(1200px) rotateY(-9deg) translateX(-15%)", offset: 0.46 },
    { clipPath: "inset(0)", transform: "perspective(1200px) rotateY(-25deg) translateX(108%)", offset: 1 },
  ],
  mobileFrames: [
    { clipPath: "inset(0)", transform: "perspective(900px) rotateY(0deg) translateX(0)", offset: 0 },
    { clipPath: "inset(0)", transform: "perspective(900px) rotateY(-5deg) translateX(-10%)", offset: 0.46 },
    { clipPath: "inset(0)", transform: "perspective(900px) rotateY(-14deg) translateX(108%)", offset: 1 },
  ],
});

const blackoutFrames = (): Pick<MotionSpec, "frames" | "mobileFrames"> => ({
  frames: [
    { clipPath: "inset(0)", opacity: 1, offset: 0 },
    { clipPath: "inset(0)", opacity: 1, offset: 0.52 },
    { clipPath: "inset(0)", opacity: 0.72, offset: 0.7 },
    { clipPath: "inset(0)", opacity: 0, offset: 1 },
  ],
  mobileFrames: [
    { clipPath: "inset(0)", opacity: 1, offset: 0 },
    { clipPath: "inset(0)", opacity: 1, offset: 0.6 },
    { clipPath: "inset(0)", opacity: 0.68, offset: 0.76 },
    { clipPath: "inset(0)", opacity: 0, offset: 1 },
  ],
});

const insetRevealFrames = (
  middle: string,
  mobileMiddle: string,
  middleTransform?: string,
): Pick<MotionSpec, "frames" | "mobileFrames"> => ({
  frames: frames("inset(0)", middle, "inset(50% 50% 50% 50%)", middleTransform),
  mobileFrames: frames("inset(0)", mobileMiddle, "inset(50% 50% 50% 50%)"),
});

const motionSpecs: Record<string, MotionSpec> = {
  purple: {
    animationType: "purple-crystal-awakening",
    durationMs: 1600,
    easing: "cubic-bezier(0.22, 0.75, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "touch-origin-portal",
    pointerOrigin: true,
    ...circleFrames(68, 46, "scale(0.94)"),
  },
  midnight: {
    animationType: "midnight-thunder-strike",
    durationMs: 1750,
    easing: "cubic-bezier(0.2, 0.75, 0.22, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-electric-wave",
    ...waveFrames("horizontal", [81, 73, 87, 74, 83], [84, 79, 87, 78, 84]),
  },
  emerald: {
    animationType: "emerald-nature-awakening",
    durationMs: 1800,
    easing: "cubic-bezier(0.34, 0.02, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "vertical-current",
    ...waveFrames("vertical", [79, 68, 82, 71, 77], [83, 75, 84, 77, 82], "skewX(-2deg)"),
  },
  amoled: {
    animationType: "amoled-blackout-light-reveal",
    durationMs: 1650,
    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "short-blackout-reveal",
    ...blackoutFrames(),
  },
  sunset: {
    animationType: "sunset-ember-spiral",
    durationMs: 1700,
    easing: "cubic-bezier(0.2, 0.72, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-ember-spiral",
    pointerOrigin: true,
    ...circleFrames(82, 55, "rotate(16deg) scale(0.84)"),
  },
  sakura: {
    animationType: "sakura-storm",
    durationMs: 1700,
    easing: "cubic-bezier(0.22, 0.7, 0.25, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "light-petal-wave",
    particleEffect: "petals",
    ...waveFrames("horizontal", [84, 72, 87, 74, 82], [86, 79, 88, 79, 84]),
  },
  lavender: {
    animationType: "lavender-butterfly-dream",
    durationMs: 1800,
    easing: "cubic-bezier(0.3, 0.1, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "soft-mist-sweep",
    ...ellipseFrames(100, 120, 110, 125, "translateX(-3%)"),
  },
  sunshine: {
    animationType: "sunshine-sunrise",
    durationMs: 1600,
    easing: "cubic-bezier(0.18, 0.72, 0.25, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "touch-origin-sunrise",
    pointerOrigin: true,
    ...ellipseFrames(92, 82, 112, 98, "scale(1.04)"),
  },
  ocean: {
    animationType: "ocean-wave-crash",
    durationMs: 1800,
    easing: "cubic-bezier(0.2, 0.7, 0.25, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "single-water-ripple",
    pointerOrigin: true,
    ...circleFrames(76, 52, "scaleX(0.88) scaleY(1.08)"),
  },
  mint: {
    animationType: "mint-growing-nature",
    durationMs: 1700,
    easing: "cubic-bezier(0.25, 0.78, 0.25, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-leaf-growth",
    particleEffect: "leaves",
    ...waveFrames("vertical", [76, 66, 83, 69, 78], [81, 73, 85, 75, 82], "scaleY(1.03)"),
  },
  peach: {
    animationType: "peach-blooming-flower",
    durationMs: 1550,
    easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "diagonal-gradient-sweep",
    ...waveFrames("horizontal", [82, 71, 85, 73, 80], [85, 76, 87, 77, 83], "skewX(-8deg)"),
  },
  rosegold: {
    animationType: "rose-gold-metallic-slide",
    durationMs: 1650,
    easing: "cubic-bezier(0.76, 0, 0.24, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "short-metallic-slide",
    ...waveFrames("horizontal", [89, 84, 91, 82, 86], [91, 88, 92, 86, 90], "skewX(5deg)"),
  },
  light: {
    animationType: "pure-white-prism-shutter",
    durationMs: 1500,
    easing: "cubic-bezier(0.3, 0, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-prism-shutter",
    ...insetRevealFrames("inset(0 0 42% 0)", "inset(0 0 46% 0)", "scaleX(1.02)"),
  },
  army: {
    animationType: "borahae-falling-star",
    durationMs: 3100,
    easing: "cubic-bezier(0.2, 0.75, 0.18, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "soft-purple-rays",
    particleEffect: "stars",
    ...waveFrames("horizontal", [78, 69, 85, 72, 80], [82, 76, 86, 76, 83], "skewX(4deg)"),
  },
  "army-love-yourself": {
    animationType: "love-yourself-heart-awakening",
    durationMs: 2900,
    easing: "cubic-bezier(0.24, 0.72, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-heartlight",
    particleEffect: "hearts",
    pointerOrigin: true,
    ...ellipseFrames(76, 88, 82, 94, "scaleX(0.84) rotate(-5deg)"),
  },
  "army-map-soul": {
    animationType: "map-of-the-soul-cosmic-portal",
    durationMs: 3300,
    easing: "cubic-bezier(0.2, 0.7, 0.22, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "reduced-star-galaxy",
    particleEffect: "stars",
    pointerOrigin: true,
    ...circleFrames(84, 58, "rotate(12deg) scale(0.82)"),
  },
  "army-spring-day": {
    animationType: "spring-day-winter-to-spring",
    durationMs: 3200,
    easing: "cubic-bezier(0.25, 0.7, 0.25, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "sparse-snowfall",
    particleEffect: "snow",
    ...waveFrames("vertical", [84, 76, 88, 75, 82], [88, 82, 91, 82, 88]),
  },
  "army-dynamite": {
    animationType: "dynamite-disco-explosion",
    durationMs: 3000,
    easing: "cubic-bezier(0.15, 0.8, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "small-colour-burst",
    particleEffect: "burst",
    pointerOrigin: true,
    ...circleFrames(94, 64, "rotate(-9deg) scale(0.8)"),
  },
  "demon-slayer-tanjiro": {
    animationType: "tanjiro-breathing-technique-slash",
    durationMs: 3300,
    easing: "cubic-bezier(0.24, 0.62, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-water-flow",
    ...waveFrames("horizontal", [79, 70, 87, 68, 80], [84, 77, 89, 76, 85], "skewX(-7deg)"),
  },
  aot: {
    animationType: "aot-wall-destruction",
    durationMs: 3600,
    easing: "cubic-bezier(0.72, 0, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "narrow-shadow-sweep",
    ...waveFrames("horizontal", [73, 66, 79, 68, 75], [79, 73, 82, 72, 79], "skewX(-12deg)", "translateX(-2%)"),
  },
  "warm-greige": {
    animationType: "warm-greige-paper-peel",
    durationMs: 1800,
    easing: "cubic-bezier(0.3, 0.68, 0.2, 1)",
    transitionStyle: "peel",
    mobileAnimationVariant: "mobile-paper-peel",
    ...paperPeelFrames(),
  },
  "steel-grey": {
    animationType: "steel-grey-mechanical-assembly",
    durationMs: 1800,
    easing: "cubic-bezier(0.7, 0, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "short-metal-reveal",
    ...waveFrames("horizontal", [92, 86, 94, 84, 90], [94, 90, 95, 89, 93], "skewX(7deg)"),
  },
  "sage-grey": {
    animationType: "sage-grey-misty-forest",
    durationMs: 1850,
    easing: "cubic-bezier(0.28, 0.68, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-organic-flow",
    ...waveFrames("vertical", [74, 64, 81, 68, 76], [80, 71, 85, 74, 82], "skewX(2deg)"),
  },
  "mauve-grey": {
    animationType: "mauve-grey-silk-curtain",
    durationMs: 1700,
    easing: "cubic-bezier(0.65, 0, 0.25, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "short-curtain",
    ...curtainFrames(),
  },
  "concrete-grey": {
    animationType: "concrete-grey-architectural-assembly",
    durationMs: 1800,
    easing: "cubic-bezier(0.7, 0, 0.2, 1)",
    transitionStyle: "signature",
    mobileAnimationVariant: "compact-panel-reveal",
    ...waveFrames("horizontal", [80, 60, 82, 62, 78], [84, 72, 86, 72, 82], "skewX(-4deg)"),
  },
};

export function createThemeTransitionConfig(theme: ThemeOption): ThemeTransitionConfig {
  const motion = motionSpecs[theme.id];
  if (!motion) {
    throw new Error(`Missing theme transition configuration for "${theme.id}".`);
  }
  return {
    ...motion,
    themeId: theme.id,
    sceneId: theme.id,
    primaryColor: theme.colors.accent,
    secondaryColor: theme.colors.secondary,
  };
}
