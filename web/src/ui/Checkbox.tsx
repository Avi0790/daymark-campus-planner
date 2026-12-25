import type { InputHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode };

/** A native checkbox, restyled. Native means Space toggles it and forms and screen readers just work. */
export function Checkbox({ label, className, ...input }: CheckboxProps) {
  return (
    <label className={cx("dm-check", className)}>
      <input type="checkbox" {...input} />
      <span>{label}</span>
    </label>
  );
}
