import { useState } from "react";
import { Check, RotateCcw, Save } from "lucide-react";
import type { FeatureFlag, UserRole } from "../../types/models";
import { FONT_OPTIONS, THEME_PRESETS, useTheme } from "./ThemeContext";

interface ThemeStudioViewProps {
  accessToken: string;
  userRole: UserRole;
  featureFlags: FeatureFlag[];
}

const RADIUS_OPTIONS = [
  { label: "Sharp Print (0px)", value: "0px" },
  { label: "Subtle (0.25rem)", value: "0.25rem" },
  { label: "Rounded (0.5rem)", value: "0.5rem" },
  { label: "Soft (0.75rem)", value: "0.75rem" },
];

export function ThemeStudioView({
  accessToken,
  userRole,
  featureFlags,
}: ThemeStudioViewProps) {
  const { theme, isSaving, themeError, previewTheme, saveTheme, resetToDefault } = useTheme();
  const [savedNotice, setSavedNotice] = useState(false);

  const customThemesFlag = featureFlags.find((f) => f.key === "custom_themes");
  const isDisabledForUser =
    customThemesFlag !== undefined && !customThemesFlag.is_enabled && userRole !== "admin";

  const handleSave = async () => {
    setSavedNotice(false);
    const ok = await saveTheme(accessToken);
    if (ok) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    }
  };

  return (
    <div>
      <div className="edition-topbar">
        <span>Type &amp; Press Studio</span>
        <span>{theme.mode === "dark" ? "Night Press" : "Daylight Paper"}</span>
      </div>

      <h1 className="pf edition-h1">Theme Studio</h1>
      <div className="edition-sub">
        Customize paper stock, ink mode, typography, and press geometry. Saved to your profile.
      </div>

      {isDisabledForUser && (
        <div
          role="alert"
          className="ledger-card"
          style={{
            marginTop: 18,
            borderColor: "var(--accent-color)",
            color: "var(--accent-color)",
          }}
        >
          Custom themes are currently disabled by the Managing Editor (admin). You may preview
          locally, but saving is restricted.
        </div>
      )}

      {themeError && (
        <div
          role="alert"
          style={{
            marginTop: 16,
            padding: "10px 12px",
            border: "1px solid var(--accent-color)",
            color: "var(--accent-color)",
            fontSize: 14,
          }}
        >
          {themeError}
        </div>
      )}

      {savedNotice && (
        <div
          style={{
            marginTop: 16,
            padding: "10px 12px",
            border: "1px solid var(--border-color)",
            backgroundColor: "var(--surface-color)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 14,
          }}
        >
          <Check size={16} /> Theme saved to your Supabase profile.
        </div>
      )}

      <div style={{ marginTop: 22 }}>
        <div className="section-heading">Press Presets</div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
            gap: 12,
          }}
        >
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => previewTheme(preset.config)}
              className="ledger-card"
              style={{
                textAlign: "left",
                cursor: "pointer",
                color: "var(--ink-color)",
                borderColor:
                  theme.bgColor === preset.config.bgColor &&
                  theme.accentColor === preset.config.accentColor
                    ? "var(--accent-color)"
                    : "var(--border-color)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <strong className="pf" style={{ fontSize: 17 }}>
                  {preset.name}
                </strong>
                <span
                  style={{
                    width: 16,
                    height: 16,
                    backgroundColor: preset.config.accentColor,
                    border: "1px solid var(--border-color)",
                    borderRadius: preset.config.radius,
                    flexShrink: 0,
                  }}
                />
              </div>
              <div style={{ fontSize: 13, color: "var(--ink-muted)", marginTop: 6 }}>
                {preset.subtitle}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div
        className="ledger-card"
        style={{
          marginTop: 22,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 16,
        }}
      >
        <div>
          <label
            htmlFor="theme-mode"
            style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
          >
            Edition Mode
          </label>
          <select
            id="theme-mode"
            className="ledger-select"
            value={theme.mode}
            onChange={(e) => {
              const nextMode = e.target.value;
              if (nextMode === "dark" && theme.bgColor === "#F4ECD8") {
                previewTheme({ mode: "dark", bgColor: "#09090b", surfaceColor: "#18181b" });
              } else if (nextMode === "light" && theme.bgColor === "#09090b") {
                previewTheme({ mode: "light", bgColor: "#F4ECD8", surfaceColor: "#E9DEC2" });
              } else {
                previewTheme({ mode: nextMode });
              }
            }}
          >
            <option value="light">Light (Paper)</option>
            <option value="dark">Dark (Night Press)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="theme-font"
            style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
          >
            Typeface
          </label>
          <select
            id="theme-font"
            className="ledger-select"
            value={theme.fontFamily}
            onChange={(e) => previewTheme({ fontFamily: e.target.value })}
          >
            {FONT_OPTIONS.map((font) => (
              <option key={font.value} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="theme-radius"
            style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
          >
            Corner Radius
          </label>
          <select
            id="theme-radius"
            className="ledger-select"
            value={theme.radius}
            onChange={(e) => previewTheme({ radius: e.target.value })}
          >
            {RADIUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="theme-accent"
            style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
          >
            Accent Ink
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="theme-accent"
              type="color"
              value={theme.accentColor}
              onChange={(e) => previewTheme({ accentColor: e.target.value })}
              style={{ width: 46, height: 42, padding: 2, border: "1px solid var(--border-color)", background: "var(--bg-color)" }}
            />
            <input
              type="text"
              className="ledger-input"
              value={theme.accentColor}
              onChange={(e) => previewTheme({ accentColor: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="theme-bg"
            style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
          >
            Page Background
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="theme-bg"
              type="color"
              value={theme.bgColor}
              onChange={(e) => previewTheme({ bgColor: e.target.value })}
              style={{ width: 46, height: 42, padding: 2, border: "1px solid var(--border-color)", background: "var(--bg-color)" }}
            />
            <input
              type="text"
              className="ledger-input"
              value={theme.bgColor}
              onChange={(e) => previewTheme({ bgColor: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="theme-surface"
            style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}
          >
            Surface Panel
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="theme-surface"
              type="color"
              value={theme.surfaceColor}
              onChange={(e) => previewTheme({ surfaceColor: e.target.value })}
              style={{ width: 46, height: 42, padding: 2, border: "1px solid var(--border-color)", background: "var(--bg-color)" }}
            />
            <input
              type="text"
              className="ledger-input"
              value={theme.surfaceColor}
              onChange={(e) => previewTheme({ surfaceColor: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
        <button
          type="button"
          className="btn-ledger btn-accent"
          onClick={handleSave}
          disabled={isSaving || isDisabledForUser}
        >
          <Save size={16} /> {isSaving ? "Saving..." : "Save to Press"}
        </button>
        <button
          type="button"
          className="btn-ledger btn-outline"
          onClick={resetToDefault}
          disabled={isSaving}
        >
          <RotateCcw size={16} /> Reset to Daily Ledger
        </button>
      </div>
    </div>
  );
}
