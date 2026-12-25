import type { ReactNode } from "react";
import { cx } from "./cx";

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "danger" | "warn"; children: ReactNode }) {
  return <span className={cx("dm-badge", tone !== "neutral" && `dm-badge--${tone}`)}>{children}</span>;
}
