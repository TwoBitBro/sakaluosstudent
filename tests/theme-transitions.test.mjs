import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { themes } from "../src/lib/themes.ts";
import { createThemeTransitionConfig } from "../src/lib/theme-transitions.ts";

describe("cinematic theme transitions", () => {
  it("defines one unique desktop and mobile animation for every registered theme", () => {
    const configs = themes.map((theme) => createThemeTransitionConfig(theme));

    assert.equal(configs.length, themes.length);
    assert.deepEqual(
      configs.map(({ themeId }) => themeId).sort(),
      themes.map(({ id }) => id).sort(),
    );
    assert.equal(new Set(configs.map(({ animationType }) => animationType)).size, themes.length);

    for (const [index, config] of configs.entries()) {
      const theme = themes[index];

      assert.equal(config.primaryColor, theme.colors.accent);
      assert.equal(config.secondaryColor, theme.colors.secondary);
      assert.equal(config.sceneId, theme.id);
      assert.ok(config.durationMs >= 1200 && config.durationMs <= 4000);
      assert.ok(theme.category === "special" ? config.durationMs >= 2400 : config.durationMs <= 2000);
      assert.ok(config.animationType.length > 0);
      assert.ok(config.mobileAnimationVariant.length > 0);
      assert.ok(config.frames.length >= 3);
      assert.ok(config.mobileFrames.length >= 3);
      assert.notDeepEqual(config.frames, config.mobileFrames);
      assert.ok(config.soundEffect.durationMs > 0);
      assert.ok(config.soundEffect.startHz > 0);
      assert.ok(config.soundEffect.endHz > 0);
      assert.ok(config.layers.includes("cinematic-scene"));
      assert.ok(config.layers.includes("theme-reveal"));
      assert.ok(config.mobileParticleCount <= config.particleCount);
    }
  });

  it("assigns the SVG-masked peel treatment without changing its theme palette", () => {
    const theme = themes.find(({ id }) => id === "warm-greige");
    assert.ok(theme);

    const config = createThemeTransitionConfig(theme);

    assert.equal(config.transitionStyle, "peel");
    assert.equal(config.primaryColor, theme.colors.accent);
    assert.equal(config.secondaryColor, theme.colors.secondary);
  });

  it("fails explicitly when a new theme has no transition configuration", () => {
    assert.throws(
      () => createThemeTransitionConfig({
        id: "unconfigured",
        name: "Unconfigured",
        category: "dark",
        colors: themes[0].colors,
      }),
      /Missing theme transition configuration/,
    );
  });
});
