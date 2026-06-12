"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

type Toast = {
  id: number;
  title: string;
  body?: string;
};

const ToastContext = createContext<{
  toast: (title: string, body?: string) => void;
} | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

let nextId = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((title: string, body?: string) => {
    const id = nextId++;
    setToasts((prev) => [...prev.slice(-3), { id, title, body }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto animate-[fadeup_200ms_ease-out] rounded-xl border border-line bg-surface px-4 py-3 shadow-[0_4px_16px_rgba(33,30,25,0.12)]"
          >
            <p className="truncate text-sm font-medium text-ink">{t.title}</p>
            {t.body && (
              <p className="mt-0.5 truncate text-xs text-ink-soft">{t.body}</p>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
