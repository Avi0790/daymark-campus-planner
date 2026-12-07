import { contrast, dark, light, textPairs } from "./theme";

jest.mock("./storage", () => require("./testStorage"));

describe.each([light, dark])("$name theme", (p) => {
  it.each(textPairs(p))("%s is readable (WCAG AA, 4.5:1)", (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

it("hero card text is readable in both themes", () => {
  expect(contrast("#f7f5eb", light.brand)).toBeGreaterThanOrEqual(4.5);
  expect(contrast("#d8e7be", light.brand)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(dark.brand, dark.accent)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(dark.ink, dark.accent)).toBeGreaterThanOrEqual(4.5);
});

it("contrast matches known values", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
  expect(contrast("#777777", "#777777")).toBe(1);
});
