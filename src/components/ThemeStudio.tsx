"use client";

import type { MouseEvent } from "react";
import type { ThemeCategory, ThemeOption } from "@/lib/themes";
import type { ThemeTransitionOrigin } from "@/lib/theme-transitions";

const categories: { id: ThemeCategory; label: string }[] = [
  { id: "dark", label: "Dark Themes" },
  { id: "light", label: "Light Themes" },
  { id: "neutral", label: "Greyish & Neutral" },
  { id: "special", label: "Special Editions" },
];

export default function ThemeStudio({
  themes,
  selectedId,
  previewingId,
  category,
  soundEnabled,
  onCategoryChange,
  onSoundChange,
  onActivate,
  onPreview,
}: {
  themes: ThemeOption[];
  selectedId: string;
  previewingId: string | null;
  category: ThemeCategory;
  soundEnabled: boolean;
  onCategoryChange: (category: ThemeCategory) => void;
  onSoundChange: (enabled: boolean) => void;
  onActivate: (id: string, origin?: ThemeTransitionOrigin) => void;
  onPreview: (id: string, origin?: ThemeTransitionOrigin) => void;
}) {
  const visibleThemes = themes.filter((theme) => theme.category === category);
  const getOrigin = (event: MouseEvent<HTMLButtonElement>) => (
    event.detail === 0 ? undefined : { x: event.clientX, y: event.clientY }
  );

  return (
    <section id="theme-studio" className="theme-setting" aria-labelledby="theme-studio-title">
      <div className="theme-studio-heading">
        <div>
          <b id="theme-studio-title">Theme Studio</b>
          <small>Preview the full look before applying a theme.</small>
        </div>
        <label className="theme-sound-toggle">
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={(event) => onSoundChange(event.target.checked)}
          />
          <span>Transition sound</span>
          <b>{soundEnabled ? "On" : "Off"}</b>
        </label>
      </div>
      <div className="theme-category-tabs" role="tablist" aria-label="Theme categories">
        {categories.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={category === item.id ? "selected" : ""}
            key={item.id}
            onClick={() => onCategoryChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="theme-grid">
        {visibleThemes.map((item) => (
          <article
            key={item.id}
            className={`theme-card ${selectedId === item.id ? "active" : ""}`}
            data-theme-id={item.id}
            aria-current={selectedId === item.id ? "true" : undefined}
          >
            <div className={`theme-dashboard-preview ${item.id}`} style={{ backgroundColor: item.colors.background, color: item.colors.text, borderColor: item.colors.border }} aria-hidden="true">
              <span className="theme-preview-sidebar" style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}>
                <i style={{ backgroundColor: item.colors.accent }} />
                <i /><i /><i />
              </span>
              <span className="theme-preview-main">
                <i className="theme-preview-top" style={{ borderColor: item.colors.border }} />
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
                      : "♡ ✦ 7 ✦ ♡"}
                </span>
              )}
            </div>
            <span className="theme-card-label">{item.name}</span>
            {selectedId === item.id && <small className="theme-active-label">Active</small>}
            {previewingId === item.id && <small className="theme-previewing-label">Previewing — not saved</small>}
            <span className="theme-card-actions">
              <button
                type="button"
                className="theme-preview-action"
                aria-label={`Preview ${item.name} cinematic animation`}
                onClick={(event) => onPreview(item.id, getOrigin(event))}
              >
                Preview animation
              </button>
              <button
                type="button"
                className="theme-activate-action"
                disabled={selectedId === item.id}
                aria-label={`Activate ${item.name}`}
                onClick={(event) => onActivate(item.id, getOrigin(event))}
              >
                {selectedId === item.id ? "Active theme" : "Activate theme"}
              </button>
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
