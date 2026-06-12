"use client";

import { useState } from "react";

function inputClass(error?: string) {
  return `w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder-ink-faint outline-none transition duration-150 focus:border-accent focus:ring-2 focus:ring-accent/15 ${
    error ? "border-error" : "border-line-strong"
  }`;
}

export function Field({
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  error?: string;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <input className={inputClass(error)} {...props} />
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  );
}

export function PasswordField({
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  error?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          className={`${inputClass(error)} pr-11`}
          {...props}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={show ? "Hide password" : "Show password"}
          onClick={() => setShow((s) => !s)}
          className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-faint transition duration-150 hover:text-ink-soft"
        >
          {show ? (
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
              <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
              <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
              <line x1="2" x2="22" y1="2" y2="22" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  );
}
