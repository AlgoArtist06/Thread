"use client";

import { useEffect, useState } from "react";

/**
 * Light/dark switcher for the top navigation. Toggles the `dark` class on
 * <html> (which swaps the token values in globals.css — instant, no reload)
 * and persists the choice; first visits follow the system preference via
 * the bootstrap script in app/layout.tsx.
 */
export function ThemeToggle() {
  // Resolved on mount: the server doesn't know the theme, so render a
  // neutral placeholder until then to avoid a hydration mismatch.
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // Persistence is best-effort (e.g. blocked storage).
    }
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-paper text-ink-soft transition duration-150 hover:bg-hover hover:text-ink"
    >
      {dark === null ? (
        <span className="h-4 w-4" aria-hidden />
      ) : dark ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
      )}
    </button>
  );
}
