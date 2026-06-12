import { env } from "~/env";

/**
 * Central application configuration. Every server module that needs the
 * app's identity or public origin reads it from here — never from
 * process.env directly and never as a hardcoded string.
 */

export const APP_NAME = "Thread";
export const APP_DESCRIPTION =
  "Your Gmail and Google Calendar, handled. Triage email, schedule meetings, and stay focused with an AI assistant that works where you do.";

/** Shown on legal pages and in account-deletion / privacy contexts. */
export const SUPPORT_EMAIL = "support@thread.app";

/**
 * The canonical public origin of this deployment, without a trailing slash.
 *
 * Resolution order:
 * 1. BETTER_AUTH_URL — explicit, required in production (see src/env.js).
 * 2. VERCEL_URL — preview deployments, where per-branch URLs are generated.
 * 3. localhost — development fallback only.
 */
export function appUrl(): string {
  if (env.BETTER_AUTH_URL) return env.BETTER_AUTH_URL.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

/** Builds an absolute URL on the app's canonical origin. */
export function absoluteUrl(path: string): string {
  return `${appUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export const isProduction = env.NODE_ENV === "production";
