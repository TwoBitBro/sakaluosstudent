import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFile } from "node:fs/promises";
import { themes } from "../src/lib/themes.ts";
import { btsThemeStickerIds, getBtsThemeSticker } from "../src/lib/bts-theme-stickers.ts";
import {
  demonSlayerStickerPlacements,
  getDemonSlayerThemeSticker,
} from "../src/lib/demon-slayer-theme-stickers.ts";
import {
  aotStickerPlacements,
  getAotThemeSticker,
} from "../src/lib/aot-theme-stickers.ts";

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

describe("BTS theme stickers", () => {
  it("uses the supplied sticker assets only for the five BTS themes", async () => {
    const expectedIds = [
      "army",
      "army-love-yourself",
      "army-map-soul",
      "army-spring-day",
      "army-dynamite",
    ].sort();

    assert.deepEqual([...btsThemeStickerIds].sort(), expectedIds);
    assert.deepEqual(
      themes.filter(({ category }) => category === "special").map(({ id }) => id).sort(),
      [...expectedIds, "demon-slayer-tanjiro", "aot"].sort(),
    );
    assert.equal(new Set(btsThemeStickerIds.map((id) => getBtsThemeSticker(id)?.src)).size, 4);

    for (const theme of themes.filter(({ category }) => category !== "special")) {
      assert.equal(getBtsThemeSticker(theme.id), undefined);
    }

    assert.equal(getBtsThemeSticker("army-custom"), undefined);

    for (const src of new Set(btsThemeStickerIds.map((id) => getBtsThemeSticker(id)?.src))) {
      const image = await readFile(new URL(`../public${src}`, import.meta.url));
      assert.equal(image.toString("hex", 0, 8), "89504e470d0a1a0a");
      assert.equal(image[25], 6);
    }
  });
});

describe("DemonSlayer Tanjiro theme stickers", () => {
  it("uses all seven supplied assets only for the exact Tanjiro theme", async () => {
    assert.deepEqual([...demonSlayerStickerPlacements].sort(), [
      "giyu",
      "huh",
      "logo",
      "muichiro",
      "nezuko",
      "peeking",
      "squad",
    ]);

    for (const theme of themes) {
      for (const placement of demonSlayerStickerPlacements) {
        const sticker = getDemonSlayerThemeSticker(theme.id, placement);
        assert.equal(
          sticker !== undefined,
          theme.id === "demon-slayer-tanjiro",
        );
      }
    }

    assert.equal(
      getDemonSlayerThemeSticker("demon-slayer-tanjiro-custom", "logo"),
      undefined,
    );

    for (const placement of demonSlayerStickerPlacements) {
      const src = getDemonSlayerThemeSticker(
        "demon-slayer-tanjiro",
        placement,
      )?.src;
      assert.ok(src);
      const image = await readFile(new URL(`../public${src}`, import.meta.url));
      assert.equal(image.toString("hex", 0, 8), "89504e470d0a1a0a");
      assert.equal(image[25], 6);
    }
  });
});

describe("AOT theme stickers", () => {
  it("uses the ten requested assets only for the exact AOT theme", async () => {
    assert.deepEqual([...aotStickerPlacements].sort(), [
      "exam-eren",
      "flashcards-eren",
      "flashcards-sasha",
      "focus-colossal",
      "footer",
      "library-group",
      "profile-eren",
      "theme-eren",
      "tutor-eren",
      "tutor-levi",
    ]);

    const aotTheme = themes.find(({ id }) => id === "aot");
    assert.deepEqual(aotTheme?.colors, {
      background: "#14110F",
      surface: "#1E1916",
      accent: "#8C583A",
      secondary: "#3B596A",
      text: "#EDE6DC",
      border: "#6E432A",
    });

    for (const theme of themes) {
      for (const placement of aotStickerPlacements) {
        const sticker = getAotThemeSticker(theme.id, placement);
        assert.equal(sticker !== undefined, theme.id === "aot");
      }
    }

    assert.equal(getAotThemeSticker("aot-custom", "footer"), undefined);

    for (const placement of aotStickerPlacements) {
      const src = getAotThemeSticker("aot", placement)?.src;
      assert.ok(src);
      const image = await readFile(new URL(`../public${src}`, import.meta.url));
      if (src.endsWith(".jpg")) {
        assert.deepEqual([...image.subarray(0, 3)], [0xff, 0xd8, 0xff]);
      } else {
        assert.equal(image.toString("hex", 0, 8), "89504e470d0a1a0a");
        assert.equal(image[25], 6);
      }
    }

    const page = await readFile(
      new URL("../src/app/(student)/StudentOS.tsx", import.meta.url),
      "utf8",
    );
    const dashboardStart = page.indexOf('{view === "Dashboard"');
    const dashboardEnd = page.indexOf("{isAiView", dashboardStart);
    assert.equal(
      page.slice(dashboardStart, dashboardEnd).includes("AotThemeStickers"),
      false,
    );
  });
});

describe("Android-compatible theme sticker images", () => {
  it("loads every theme sticker directly from the bundled public assets", async () => {
    for (const component of [
      "BtsThemeStickers.tsx",
      "DemonSlayerThemeStickers.tsx",
      "AotThemeStickers.tsx",
    ]) {
      const source = await readFile(
        new URL(`../src/components/${component}`, import.meta.url),
        "utf8",
      );
      assert.match(source, /unoptimized/);
      assert.match(source, /loading="eager"/);
    }

    const stickerSources = [
      ...btsThemeStickerIds.map((id) => getBtsThemeSticker(id)?.src),
      ...demonSlayerStickerPlacements.map((placement) =>
        getDemonSlayerThemeSticker("demon-slayer-tanjiro", placement)?.src,
      ),
      ...aotStickerPlacements.map((placement) =>
        getAotThemeSticker("aot", placement)?.src,
      ),
    ];
    assert.ok(stickerSources.every((src) => src?.startsWith("/images/")));
  });

  it("does not expose the accidental sticker library in app navigation or code", async () => {
    const page = await readFile(new URL("../src/app/(student)/StudentOS.tsx", import.meta.url), "utf8");
    assert.doesNotMatch(page, /Sticker Library|StickerLibrary/);
    await assert.rejects(
      readFile(new URL("../src/components/StickerLibrary.tsx", import.meta.url)),
    );
  });
});
