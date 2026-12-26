"use client";

import { useState } from "react";
import type { ThemeCategory, ThemeOption } from "@/lib/themes";

type SpecialSubcategory = "all" | "bts" | "anime";

const categories: { id: ThemeCategory; label: string }[] = [
  { id: "dark", label: "Dark Themes" },
  { id: "light", label: "Light Themes" },
  { id: "neutral", label: "Greyish & Neutral" },
  { id: "special", label: "Special Editions" },
];

const specialSubcategories: { id: SpecialSubcategory; label: string }[] = [
  { id: "all", label: "All Special" },
  { id: "bts", label: "BTS" },
  { id: "anime", label: "Anime" },
];

function isBtsTheme(id: string): boolean {
  return id === "army" || id.startsWith("army-");
}

function isAnimeTheme(id: string): boolean {
  return (
    id === "demon-slayer-tanjiro" ||
    id === "aot" ||
    id === "naruto" ||
    id === "one-piece" ||
    id === "bleach"
  );
}

export default function ThemeStudio({
  themes,
  selectedId,
  category,
  onCategoryChange,
  onSelect,
}: {
  themes: ThemeOption[];
  selectedId: string;
  category: ThemeCategory;
  onCategoryChange: (category: ThemeCategory) => void;
  onSelect: (id: string) => void;
}) {
  const [specialSub, setSpecialSub] = useState<SpecialSubcategory>("all");

  const visibleThemes = themes
    .filter((theme) => theme.category === category)
    .filter((theme) => {
      if (category !== "special" || specialSub === "all") return true;
      if (specialSub === "bts") return isBtsTheme(theme.id);
      return isAnimeTheme(theme.id);
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section id="theme-studio" className="theme-setting" aria-labelledby="theme-studio-title">
      <div className="theme-studio-heading">
        <div>
          <b id="theme-studio-title">Theme Studio</b>
          <small>Choose a theme for your study space.</small>
        </div>
      </div>

      <div className="theme-category-tabs" role="tablist" aria-label="Theme categories">
        {categories.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={category === item.id ? "selected" : ""}
            key={item.id}
            onClick={() => {
              onCategoryChange(item.id);
              if (item.id === "special") setSpecialSub("all");
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {category === "special" && (
        <div className="theme-subcat-tabs" role="tablist" aria-label="Special edition subcategories">
          {specialSubcategories.map((sub) => (
            <button
              type="button"
              role="tab"
              aria-selected={specialSub === sub.id}
              className={specialSub === sub.id ? "selected" : ""}
              key={sub.id}
              onClick={() => setSpecialSub(sub.id)}
            >
              {sub.label}
            </button>
          ))}
        </div>
      )}

      <div className="theme-grid">
        {visibleThemes.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`theme-card ${selectedId === item.id ? "active" : ""}`}
            data-theme-id={item.id}
            aria-pressed={selectedId === item.id}
            onClick={() => onSelect(item.id)}
          >
            <div className={`theme-dashboard-preview ${item.id}`} style={{ backgroundColor: item.colors.background, color: item.colors.text, borderColor: item.colors.border }} aria-hidden="true">
              <span className="theme-preview-main">
                <i className="theme-preview-top" style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }} />
                <i className="theme-preview-banner" style={{ background: item.category === "special" ? `linear-gradient(110deg, ${item.colors.accent}, ${item.colors.surface})` : item.colors.accent }} />
                <i className="theme-preview-title" style={{ backgroundColor: item.colors.text }} />
                <span className="theme-preview-stats">
                  <i style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}><b style={{ backgroundColor: item.colors.accent }} /></i>
                  <i style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}><b style={{ backgroundColor: item.colors.secondary }} /></i>
                  <i style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}><b style={{ backgroundColor: item.colors.accent }} /></i>
                </span>
              </span>
              {item.category === "special" && (
                <span className="army-preview-mark" aria-hidden="true">
                  {item.id === "demon-slayer-tanjiro"
                    ? "DEMON · SLAYER"
                    : item.id === "aot"
                      ? "SURVEY CORPS"
                      : item.id === "naruto"
                        ? "HIDDEN LEAF"
                        : item.id === "one-piece"
                          ? "STRAW HAT"
                          : item.id === "bleach"
                            ? "SOUL REAPER"
                            : "♡ ✦ 7 ✦ ♡"}
                </span>
              )}
            </div>
            <span className="theme-card-label">{item.name}{selectedId === item.id ? " · Active" : ""}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
