import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";

type Toast = { id: number; message: string; tone: "info" | "error"; action?: { label: string; run: () => void } };
type Notify = (message: string, options?: { tone?: Toast["tone"]; action?: Toast["action"] }) => void;

const ToastContext = createContext<Notify>(() => {});

/** Shows short messages in a polite live region, so screen readers announce them without moving focus. */
export function ToastProvider({ children, duration = 5000 }: { children: ReactNode; duration?: number }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const notify = useCallback<Notify>(
    (message, options = {}) => {
      const id = nextId.current++;
      setToasts((all) => [...all.slice(-2), { id, message, tone: options.tone ?? "info", action: options.action }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss, duration],
  );
  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="dm-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx("dm-toast", t.tone === "error" && "dm-toast--error")}>
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action!.run();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
