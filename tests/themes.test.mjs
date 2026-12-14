import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { themes } from "../src/lib/themes.ts";

const luminance = (hex) => {
  const [red, green, blue] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = [red, green, blue].map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
};

const contrast = (first, second) => {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

describe("Greyish & Neutral themes", () => {
  it("provides five distinct medium-toned palettes", () => {
    const neutralThemes = themes.filter((theme) => theme.category === "neutral");

    assert.deepEqual(neutralThemes.map((theme) => theme.name), [
      "Warm Greige",
      "Steel Grey",
      "Sage Grey",
      "Mauve Grey",
      "Concrete Grey",
    ]);

    for (const theme of neutralThemes) {
      assert.deepEqual(Object.keys(theme.colors).sort(), [
        "accent",
        "background",
        "border",
        "secondary",
        "surface",
        "text",
      ]);
      assert.notEqual(theme.colors.surface, "#000000");
      assert.notEqual(theme.colors.surface, "#ffffff");
      assert.ok(luminance(theme.colors.background) > 0.25 && luminance(theme.colors.background) < 0.5);
      assert.ok(contrast(theme.colors.text, theme.colors.background) >= 4.5);
      assert.ok(contrast(theme.colors.text, theme.colors.surface) >= 4.5);
      assert.ok(contrast(theme.colors.accent, theme.colors.background) >= 4.5);
      assert.ok(contrast(theme.colors.secondary, theme.colors.background) >= 4.5);
      assert.notEqual(theme.colors.background, "#000000");
      assert.notEqual(theme.colors.background, "#ffffff");
    }

    assert.equal(new Set(neutralThemes.map((theme) => theme.colors.background)).size, 5);
  });
});
