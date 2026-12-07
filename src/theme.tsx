import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { getItem, setItem } from "./storage";

export type Palette = {
  name: "light" | "dark";
  bg: string; // page
  surface: string; // inputs, cards
  chip: string; // secondary buttons
  ink: string; // main text
  muted: string; // secondary text
  brand: string; // primary buttons, headings
  onBrand: string; // text on brand
  accent: string; // hero labels, selected tab
  onAccent: string;
  line: string;
  danger: string;
  warn: string;
  noticeBg: string;
  noticeInk: string;
};

export const light: Palette = {
  name: "light",
  bg: "#f7f5eb",
  surface: "#ffffff",
  chip: "#e8eade",
  ink: "#172f28",
  muted: "#4b5f55",
  brand: "#174838",
  onBrand: "#ffffff",
  accent: "#d8e7be",
  onAccent: "#172f28",
  line: "#d6dbcc",
  danger: "#9b2c1f",
  warn: "#7a4f00",
  noticeBg: "#f4e7c6",
  noticeInk: "#5c3f12",
};

export const dark: Palette = {
  name: "dark",
  bg: "#101a16",
  surface: "#18261f",
  chip: "#22332b",
  ink: "#e8efe6",
  muted: "#a9bbb0",
  brand: "#9fd3b4",
  onBrand: "#0c1f17",
  accent: "#2c4a3c",
  onAccent: "#e8efe6",
  line: "#2c3d34",
  danger: "#ff9b8c",
  warn: "#f2c46b",
  noticeBg: "#3a2f17",
  noticeInk: "#f6dfa8",
};

/** WCAG contrast ratio between two #rrggbb colors (1 to 21). */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text/background pairs the UI actually uses; tests check each is readable (4.5:1 or better). */
export const textPairs = (p: Palette): [string, string, string][] => [
  ["ink on bg", p.ink, p.bg],
  ["muted on bg", p.muted, p.bg],
  ["ink on surface", p.ink, p.surface],
  ["brand on chip", p.brand, p.chip],
  ["onBrand on brand", p.onBrand, p.brand],
  ["onAccent on accent", p.onAccent, p.accent],
  ["danger on bg", p.danger, p.bg],
  ["warn on bg", p.warn, p.bg],
  ["noticeInk on noticeBg", p.noticeInk, p.noticeBg],
  ["brand on bg", p.brand, p.bg],
];

export type ThemeMode = "system" | "light" | "dark";
type ThemeValue = { p: Palette; mode: ThemeMode; setMode: (m: ThemeMode) => void };
const ThemeContext = createContext<ThemeValue>({ p: light, mode: "system", setMode: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");
  useEffect(() => {
    getItem("theme").then((saved) => {
      if (saved === "light" || saved === "dark" || saved === "system") setModeState(saved);
    });
  }, []);
  const value = useMemo(() => {
    const scheme = mode === "system" ? system : mode;
    return {
      p: scheme === "dark" ? dark : light,
      mode,
      setMode: (m: ThemeMode) => {
        setModeState(m);
        void setItem("theme", m);
      },
    };
  }, [mode, system]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
