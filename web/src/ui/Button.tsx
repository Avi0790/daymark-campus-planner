import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "./cx";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
  /** Shows a spinner, sets aria-busy and blocks clicks, while keeping the label for screen readers. */
  loading?: boolean;
  /** For icon-only buttons. The label becomes the accessible name. */
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  className,
  children,
  disabled,
  onClick,
  type = "button",
  ...rest
}: ButtonProps) {
  const iconOnly = Boolean(icon) && !children;
  return (
    <button
      type={type}
      className={cx("dm-button", `dm-button--${variant}`, size === "sm" && "dm-button--sm", iconOnly && "dm-button--icon", className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
      {...rest}
    >
      {loading ? <span className="dm-spinner" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}
