/** A loading placeholder. Hidden from screen readers: pair it with a status message such as "Loading tasks". */
export function Skeleton({ width = "100%", height = 16 }: { width?: number | string; height?: number | string }) {
  return <span className="dm-skeleton" aria-hidden="true" style={{ width, height }} />;
}
