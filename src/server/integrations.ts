import { and, eq } from "drizzle-orm";

import { auth } from "~/server/better-auth";
import { db } from "~/server/db";
import { account } from "~/server/db/schema";

/**
 * ─── Google OAuth scopes: single source of truth ────────────────────────────
 *
 * Every scope this application ever requests is defined here, with its
 * justification. This is the reference for the Google OAuth verification
 * submission (see docs/google-oauth-verification.md). Principle of least
 * privilege: nothing broader than what a feature demonstrably uses.
 *
 * gmail.modify (restricted) — read inbox/threads, and archive, star,
 *   mark-read, trash, label. Strictly narrower than the full `mail.google.com`
 *   scope; supersedes gmail.readonly, so readonly is NOT also requested.
 * gmail.send (restricted) — send mail composed by the user (compose, reply,
 *   forward). Does not grant read access by itself.
 * calendar.events (sensitive) — list, create, update, delete events and
 *   register event watch channels. Deliberately NOT the full
 *   `auth/calendar` scope: the app never manages calendars, ACLs, or
 *   settings.
 *
 * Scopes are requested in exactly two places:
 * 1. src/app/_components/auth/integration-connect.tsx — authClient.linkSocial
 * 2. src/app/_components/auth/social-buttons.tsx — sign-in (identity only,
 *    no Gmail/Calendar scopes)
 */
export const SCOPE = {
  gmailModify: "https://www.googleapis.com/auth/gmail.modify",
  gmailSend: "https://www.googleapis.com/auth/gmail.send",
  calendarEvents: "https://www.googleapis.com/auth/calendar.events",
} as const;

/** Legacy scopes from earlier builds; recognized but never requested. */
const LEGACY_SCOPE = {
  gmailReadonly: "https://www.googleapis.com/auth/gmail.readonly",
  calendarFull: "https://www.googleapis.com/auth/calendar",
} as const;

/** The scope sets the connect buttons request, per integration. */
export const GOOGLE_SCOPES = {
  gmail: [SCOPE.gmailModify, SCOPE.gmailSend],
  calendar: [SCOPE.calendarEvents],
} as const;

export type Integration = keyof typeof GOOGLE_SCOPES;

/**
 * `gmail` means read access; accounts connected before the scope overhaul
 * may hold gmail.readonly only, so they keep working read-only until the
 * user re-consents. `gmailModify` gates archive/star/mark-read/trash and
 * draft management; `gmailSend` gates sending.
 */
export type IntegrationStatus = Record<Integration, boolean> & {
  gmailSend: boolean;
  gmailModify: boolean;
};

/**
 * An integration counts as connected when the user's linked Google account
 * was granted its OAuth scope. better-auth persists the scopes of the most
 * recent token grant on the account row, so the connect flow always requests
 * already-granted scopes alongside the new one (see IntegrationConnect) to
 * keep this column cumulative.
 */
export async function getIntegrationStatus(
  userId: string
): Promise<IntegrationStatus> {
  const rows = await db
    .select({ scope: account.scope })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "google")));

  const granted = new Set(
    rows.flatMap((row) => row.scope?.split(/[\s,]+/) ?? [])
  );

  return {
    // modify implies read; legacy read-only grants stay usable.
    gmail:
      granted.has(SCOPE.gmailModify) || granted.has(LEGACY_SCOPE.gmailReadonly),
    gmailSend: granted.has(SCOPE.gmailSend),
    gmailModify: granted.has(SCOPE.gmailModify),
    // The legacy full-calendar grant is a superset of calendar.events.
    calendar:
      granted.has(SCOPE.calendarEvents) ||
      granted.has(LEGACY_SCOPE.calendarFull),
  };
}

/**
 * Returns a valid Google access token for the user, refreshing it via the
 * stored refresh token when expired. Use this from any server code that
 * calls the Gmail or Calendar APIs.
 */
export async function getGoogleAccessToken(userId: string) {
  const { accessToken } = await auth.api.getAccessToken({
    body: { providerId: "google", userId },
  });
  return accessToken;
}

/**
 * Revokes the user's Google grant at Google's OAuth endpoint. Revoking the
 * refresh token invalidates the whole grant (access tokens included), which
 * is what "disconnect" must mean for verification: Thread provably loses
 * access. Best-effort — the tokens are deleted locally regardless, and an
 * already-revoked grant returns 400, which is fine.
 */
export async function revokeGoogleAccess(userId: string): Promise<void> {
  const rows = await db
    .select({
      refreshToken: account.refreshToken,
      accessToken: account.accessToken,
    })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "google")));

  const token = rows[0]?.refreshToken ?? rows[0]?.accessToken;
  if (!token) return;

  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
  }).catch(() => undefined);
}
