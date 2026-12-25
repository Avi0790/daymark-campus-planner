/** Puts the in-browser demo back to its starting data and reloads. */
export async function resetDemoData() {
  const { resetDemo } = await import("../demo/server");
  resetDemo();
  location.reload();
}
