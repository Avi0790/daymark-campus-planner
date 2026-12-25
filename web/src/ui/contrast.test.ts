import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// jsdom cannot compute colors, so axe skips contrast. This test reads the tokens and checks the pairs the
// components actually use against WCAG AA (4.5:1 for text).
const css = readFileSync(resolve(__dirname, "tokens.css"), "utf8");

function tokens(selector: string) {
  const start = css.indexOf(selector + " {");
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!]));
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const pairs: [string, string][] = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink", "chip"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["on-brand", "brand"],
  ["on-brand", "brand-hover"],
  ["on-accent", "accent"],
  ["danger", "surface"],
  ["danger", "danger-bg"],
  ["warn", "bg"],
  ["warn", "notice-bg"],
  ["notice-ink", "notice-bg"],
  ["bg", "ink"],
];

for (const theme of [":root", ':root[data-theme="dark"]']) {
  const t = { ...tokens(":root"), ...tokens(theme) };
  it.each(pairs)(`${theme}: --%s on --%s meets 4.5:1`, (fg, bg) => {
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });
}
