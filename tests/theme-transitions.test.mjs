import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { themes } from "../src/lib/themes.ts";
import { createThemeTransitionConfig } from "../src/lib/theme-transitions.ts";

const themeStudio = readFileSync(new URL("../src/components/ThemeStudio.tsx", import.meta.url), "utf8");
const cinematicScenes = readFileSync(new URL("../src/components/ThemeCinematicScene.tsx", import.meta.url), "utf8");

describe("cinematic theme transitions", () => {
  it("selects a theme directly from its card without extra controls", () => {
    assert.match(themeStudio, /aria-pressed=\{selectedId === item\.id\}/);
    assert.match(themeStudio, /onClick=\{\(event\) => onSelect\(item\.id, getOrigin\(event\)\)\}/);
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

  it("uses built story environments for the priority scenes", () => {
    for (const cinematicLayer of [
      "aot-stonework",
      "aot-crack-stage-two",
      "aot-flying-debris",
      "demon-cloth-weave",
      "demon-katana-flight",
      "demon-water-current",
      "army-star-body",
      "army-meteor-trail",
      "army-impact-rings",
    ]) {
      assert.ok(cinematicScenes.includes(cinematicLayer), `missing scene layer ${cinematicLayer}`);
    }
  });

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
    }
  });

  it("assigns a perspective paper lift without changing its theme palette", () => {
    const theme = themes.find(({ id }) => id === "warm-greige");
    assert.ok(theme);

    const config = createThemeTransitionConfig(theme);

    assert.ok(config.frames.some(({ transform }) => transform?.includes("perspective")));
    assert.ok(config.mobileFrames.some(({ transform }) => transform?.includes("perspective")));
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
