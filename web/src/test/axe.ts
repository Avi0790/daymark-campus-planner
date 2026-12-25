import axe from "axe-core";

/**
 * Runs axe-core on a rendered container and fails with a readable list of problems.
 * Color contrast is checked separately (src/ui/contrast.test.ts) because jsdom does not compute styles.
 */
export async function expectNoAxeViolations(container: Element) {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  const problems = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  expect(problems).toEqual([]);
}
