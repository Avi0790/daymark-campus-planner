import { useId, type InputHTMLAttributes, type Ref } from "react";
import { cx } from "./cx";

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  /** Hides the label visually but keeps it for screen readers. Use only when context makes it obvious. */
  hideLabel?: boolean;
  hint?: string;
  error?: string | null;
  ref?: Ref<HTMLInputElement>;
};

/** A labelled input. Hint and error text are linked with aria-describedby so screen readers read them. */
export function TextField({ label, hideLabel, hint, error, className, ...input }: TextFieldProps) {
  const id = useId();
  const hintId = hint ? id + "-hint" : undefined;
  const errorId = error ? id + "-error" : undefined;
  return (
    <div className={cx("dm-field", className)}>
      <label htmlFor={id} className={cx("dm-field__label", hideLabel && "dm-visually-hidden")}>
        {label}
      </label>
      <input
        id={id}
        className="dm-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        {...input}
      />
      {hint && (
        <span id={hintId} className="dm-field__hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="dm-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
