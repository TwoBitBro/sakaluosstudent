import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { themes } from "../src/lib/themes.ts";
import { createThemeTransitionConfig } from "../src/lib/theme-transitions.ts";

const themeStudio = readFileSync(new URL("../src/components/ThemeStudio.tsx", import.meta.url), "utf8");
const transitionOverlay = readFileSync(new URL("../src/components/ThemeTransitionOverlay.tsx", import.meta.url), "utf8");
const transitionEffects = readFileSync(new URL("../src/components/ThemeTransitionEffects.tsx", import.meta.url), "utf8");
const animatedRays = readFileSync(new URL("../src/components/AnimatedRays.tsx", import.meta.url), "utf8");
const transitionStyles = readFileSync(new URL("../src/app/theme-transitions.css", import.meta.url), "utf8");

describe("theme transitions", () => {
  it("selects a theme directly from its card without extra controls", () => {
    assert.match(themeStudio, /aria-pressed=\{selectedId === item\.id\}/);
    assert.match(themeStudio, /onClick=\{\(\) => onSelect\(item\.id\)\}/);
    for (const removedControl of [
      "Preview animation",
      "Previewing — not saved",
      "Activate theme",
      "Active theme",
      "Transition sound",
    ]) {
      assert.equal(themeStudio.includes(removedControl), false);
    }
  });
  it("uses a palette-led transition without theme-specific cinematic scenes", () => {
    assert.match(transitionOverlay, /<ThemeTransitionEffects/);
    assert.doesNotMatch(transitionOverlay, /ThemeCinematicScene/);
    assert.doesNotMatch(transitionOverlay, /data-scene=/);
    assert.doesNotMatch(transitionEffects, /anime|weapon|character/i);
  });

  it("uses one short desktop and mobile color dissolve for every registered theme", () => {
    const configs = themes.map((theme) => createThemeTransitionConfig(theme));

    assert.equal(configs.length, themes.length);
    assert.deepEqual(
      configs.map(({ themeId }) => themeId).sort(),
      themes.map(({ id }) => id).sort(),
    );
    assert.deepEqual(new Set(configs.map(({ animationType }) => animationType)), new Set(["color-dissolve"]));

    for (const [index, config] of configs.entries()) {
      const theme = themes[index];

      assert.equal(config.primaryColor, theme.colors.accent);
      assert.equal(config.secondaryColor, theme.colors.secondary);
      assert.equal(config.durationMs, 850);
      assert.equal(config.mobileAnimationVariant, "compact-color-dissolve");
      assert.ok(config.frames.length >= 3);
      assert.ok(config.mobileFrames.length >= 3);
      assert.notDeepEqual(config.frames, config.mobileFrames);
    }
  });

  it("uses the previous and destination colors in the layered dissolve and ray sweep", () => {
    assert.match(transitionOverlay, /previousColor=\{transition\.fromTheme\.colors\.surface\}/);
    assert.match(transitionOverlay, /backgroundColor=\{transition\.toTheme\.colors\.background\}/);
    assert.match(transitionOverlay, /primaryColor=\{config\.primaryColor\}/);
    assert.match(transitionOverlay, /secondaryColor=\{config\.secondaryColor\}/);
    assert.match(transitionEffects, /--ray-primary/);
    assert.match(transitionEffects, /--ray-secondary/);
    assert.match(transitionEffects, /<AnimatedRays/);
    assert.match(animatedRays, /primaryColor/);
    assert.match(animatedRays, /secondaryColor/);
    assert.match(animatedRays, /animated-rays__overlay/);
    assert.match(transitionStyles, /@keyframes theme-transition-ray-sweep/);
    assert.match(transitionStyles, /@keyframes theme-transition-dissolve/);
  });

  it("adds only a small, reusable set of breakaway fragments", () => {
    assert.match(transitionEffects, /northwest.*northeast.*southwest.*southeast/);
    assert.match(transitionStyles, /@keyframes theme-transition-chip-break/);
    assert.equal((transitionEffects.match(/"northwest"|"northeast"|"southwest"|"southeast"/g) ?? []).length, 4);
  });

  it("completes immediately when reduced motion is requested or Web Animations are unavailable", () => {
    assert.match(transitionOverlay, /prefers-reduced-motion: reduce/);
    assert.match(transitionOverlay, /typeof layer\.animate !== "function"/);
    assert.match(transitionStyles, /@media \(prefers-reduced-motion: reduce\)/);
  });

});
