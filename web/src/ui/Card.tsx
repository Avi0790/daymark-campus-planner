import type { HTMLAttributes } from "react";
import { cx } from "./cx";

export function Card({ tone = "plain", className, ...rest }: HTMLAttributes<HTMLElement> & { tone?: "plain" | "hero" }) {
  return <section className={cx("dm-card", tone === "hero" && "dm-card--hero", className)} {...rest} />;
}
