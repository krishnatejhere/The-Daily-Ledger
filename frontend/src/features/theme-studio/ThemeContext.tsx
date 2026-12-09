import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { themeApi } from "../../lib/api";
import type { ThemeConfig } from "../../types/models";

export const DAILY_LEDGER_PRESET: ThemeConfig = {
  mode: "light",
  fontFamily: "Libre Caslon Text",
  accentColor: "#8F2A1D",
  bgColor: "#F4ECD8",
  surfaceColor: "#E9DEC2",
  radius: "0px",
};

export const THEME_PRESETS: Array<{ name: string; subtitle: string; config: ThemeConfig }> = [
  {
    name: "The Daily Ledger",
    subtitle: "Classic newsprint, crimson ink, sharp print rules",
    config: DAILY_LEDGER_PRESET,
  },
  {
    name: "Midnight Edition",
    subtitle: "Dark obsidian press, emerald accent, Space Grotesk",
    config: {
      mode: "dark",
      fontFamily: "Space Grotesk",
      accentColor: "#10b981",
      bgColor: "#09090b",
      surfaceColor: "#18181b",
      radius: "0.5rem",
    },
  },
  {
    name: "Broadsheet Sepia",
    subtitle: "Warm parchment, navy ink, Newsreader serif",
    config: {
      mode: "light",
      fontFamily: "Newsreader",
      accentColor: "#1e3a5f",
      bgColor: "#F7F1E3",
      surfaceColor: "#EBE0C8",
      radius: "0.125rem",
    },
  },
  {
    name: "Wire Terminal",
    subtitle: "Charcoal dark, amber teletype, JetBrains Mono",
    config: {
      mode: "dark",
      fontFamily: "JetBrains Mono",
      accentColor: "#f59e0b",
      bgColor: "#111215",
      surfaceColor: "#1b1d22",
      radius: "0.25rem",
    },
  },
];

export const FONT_OPTIONS = [
  { label: "Libre Caslon Text (Editorial Serif)", value: "Libre Caslon Text", category: "serif" },
  { label: "Playfair Display (Masthead Serif)", value: "Playfair Display", category: "serif" },
  { label: "Newsreader (Book Serif)", value: "Newsreader", category: "serif" },
  { label: "Lora (Warm Serif)", value: "Lora", category: "serif" },
  { label: "Space Grotesk (Modern Sans)", value: "Space Grotesk", category: "sans" },
  { label: "Inter (Clean Sans)", value: "Inter", category: "sans" },
  { label: "JetBrains Mono (Teletype Mono)", value: "JetBrains Mono", category: "mono" },
];

function parseHexLuminance(hex: string): number {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0.5;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const linear = [r, g, b].map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const clamp = (n: number) => Math.max(0, Math.min(255, n));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + amount);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + amount);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + amount);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function loadGoogleFont(fontFamily: string) {
  const clean = fontFamily.trim();
  if (!clean) return;
  const encoded = encodeURIComponent(clean).replace(/%20/g, "+");
  const href = `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,600;0,700;0,800;1,400&display=swap`;
  let link = document.getElementById("ledger-dynamic-font") as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement("link");
    link.id = "ledger-dynamic-font";
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

function applyCssVariables(theme: ThemeConfig) {
  const root = document.documentElement;
  const bgLum = parseHexLuminance(theme.bgColor);
  const isDark = theme.mode === "dark" || bgLum < 0.28;

  const inkColor = isDark ? "#F2EDE0" : "#1C1A17";
  const inkMuted = isDark ? "#A9A295" : "#6B6354";
  const borderColor = isDark ? "rgba(242, 237, 224, 0.28)" : "#1C1A17";
  const dottedColor = isDark ? "rgba(242, 237, 224, 0.22)" : "#6B6354";
  const outerBg = isDark ? adjustHex(theme.bgColor, -6) : adjustHex(theme.bgColor, -9);
  const surfaceAlt = isDark ? adjustHex(theme.surfaceColor, 10) : adjustHex(theme.surfaceColor, -8);

  const accentLum = parseHexLuminance(theme.accentColor);
  const accentInk = accentLum > 0.55 ? "#1C1A17" : "#F4ECD8";

  const railBg = isDark ? adjustHex(theme.surfaceColor, -6) : "#1C1A17";
  const railInk = "#F4ECD8";

  const fontMeta = FONT_OPTIONS.find((f) => f.value === theme.fontFamily);
  const fallback =
    fontMeta?.category === "mono"
      ? "monospace"
      : fontMeta?.category === "sans"
      ? "system-ui, sans-serif"
      : "Georgia, serif";

  const fontBody = `"${theme.fontFamily}", ${fallback}`;
  const fontDisplay =
    fontMeta?.category === "sans" || fontMeta?.category === "mono"
      ? `"${theme.fontFamily}", ${fallback}`
      : `"Playfair Display", "${theme.fontFamily}", Georgia, serif`;

  root.style.setProperty("--bg-color", theme.bgColor);
  root.style.setProperty("--outer-bg", outerBg);
  root.style.setProperty("--surface-color", theme.surfaceColor);
  root.style.setProperty("--surface-alt", surfaceAlt);
  root.style.setProperty("--ink-color", inkColor);
  root.style.setProperty("--ink-muted", inkMuted);
  root.style.setProperty("--border-color", borderColor);
  root.style.setProperty("--dotted-color", dottedColor);
  root.style.setProperty("--accent-color", theme.accentColor);
  root.style.setProperty("--accent-ink", accentInk);
  root.style.setProperty("--rail-bg", railBg);
  root.style.setProperty("--rail-ink", railInk);
  root.style.setProperty("--font-body", fontBody);
  root.style.setProperty("--font-display", fontDisplay);
  root.style.setProperty("--radius", theme.radius || "0px");
  root.dataset.themeMode = isDark ? "dark" : "light";

  loadGoogleFont(theme.fontFamily);
}

interface ThemeContextValue {
  theme: ThemeConfig;
  isSaving: boolean;
  themeError: string | null;
  setThemeFromProfile: (config: Partial<ThemeConfig> | null | undefined) => void;
  previewTheme: (partial: Partial<ThemeConfig>) => void;
  saveTheme: (token: string, nextTheme?: ThemeConfig) => Promise<boolean>;
  resetToDefault: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeConfig>(DAILY_LEDGER_PRESET);
  const [isSaving, setIsSaving] = useState(false);
  const [themeError, setThemeError] = useState<string | null>(null);

  useEffect(() => {
    applyCssVariables(theme);
  }, [theme]);

  const setThemeFromProfile = useCallback(
    (config: Partial<ThemeConfig> | null | undefined) => {
      if (!config) return;
      setTheme((prev) => ({
        ...prev,
        ...config,
      }));
    },
    []
  );

  const previewTheme = useCallback((partial: Partial<ThemeConfig>) => {
    setThemeError(null);
    setTheme((prev) => ({ ...prev, ...partial }));
  }, []);

  const saveTheme = useCallback(
    async (token: string, nextTheme?: ThemeConfig): Promise<boolean> => {
      const target = nextTheme ?? theme;
      setIsSaving(true);
      setThemeError(null);
      try {
        const saved = await themeApi.save(token, target);
        setTheme({ ...DAILY_LEDGER_PRESET, ...saved });
        return true;
      } catch (err) {
        setThemeError(err instanceof Error ? err.message : "Failed to save theme");
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [theme]
  );

  const resetToDefault = useCallback(() => {
    setThemeError(null);
    setTheme(DAILY_LEDGER_PRESET);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isSaving,
        themeError,
        setThemeFromProfile,
        previewTheme,
        saveTheme,
        resetToDefault,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
