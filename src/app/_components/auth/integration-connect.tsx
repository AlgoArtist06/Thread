"use client";

import { useState } from "react";

import { authClient } from "~/server/better-auth/client";
import type { Integration, IntegrationStatus } from "~/server/integrations";

/**
 * Compact Gmail / Calendar connect buttons for the chat header — the
 * replacement for the removed /dashboard page. Clicking starts (or
 * upgrades) the Google consent flow; already-granted scopes are always
 * re-requested alongside new ones because better-auth persists only the
 * scopes of the most recent grant.
 */
export function IntegrationConnect({
  googleEnabled,
  status,
  scopes,
  callbackURL = "/chat",
}: {
  googleEnabled: boolean;
  status: IntegrationStatus;
  scopes: Record<Integration, readonly string[]>;
  /** Where Google sends the user after consent. Must be a same-app path. */
  callbackURL?: string;
}) {
  const [pending, setPending] = useState<Integration | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Gmail counts as fully connected only with the send + modify scopes;
  // older grants show as an upgrade so archive/star/send work.
  const gmailComplete = status.gmail && status.gmailSend && status.gmailModify;

  async function connect(kind: Integration) {
    setNotice(null);
    if (!googleEnabled) {
      setNotice(
        "Google OAuth isn't configured. Add BETTER_AUTH_GOOGLE_CLIENT_ID and BETTER_AUTH_GOOGLE_CLIENT_SECRET to .env."
      );
      return;
    }
    setPending(kind);

    const requestedScopes = (["gmail", "calendar"] as const)
      .filter((id) => id === kind || status[id])
      .flatMap((id) => scopes[id]);

    const { error } = await authClient.linkSocial({
      provider: "google",
      callbackURL,
      scopes: requestedScopes,
    });

    if (error) {
      setNotice(error.message ?? "Could not start the Google consent flow.");
      setPending(null);
    }
  }

  const buttons: Array<{
    id: Integration;
    label: string;
    connected: boolean;
    partial: boolean;
  }> = [
    {
      id: "gmail",
      label:
        pending === "gmail"
          ? "Connecting…"
          : !status.gmail
            ? "Connect Gmail"
            : gmailComplete
              ? "Gmail"
              : "Upgrade Gmail",
      connected: gmailComplete,
      partial: status.gmail && !gmailComplete,
    },
    {
      id: "calendar",
      label:
        pending === "calendar"
          ? "Connecting…"
          : status.calendar
            ? "Calendar"
            : "Connect Calendar",
      connected: status.calendar,
      partial: false,
    },
  ];

  return (
    <div className="relative flex items-center gap-2">
      {buttons.map((button) => (
        <button
          key={button.id}
          type="button"
          disabled={pending !== null}
          onClick={() => connect(button.id)}
          title={
            button.connected
              ? `${button.label} is connected — click to re-consent`
              : button.partial
                ? "Connected read-only. Re-connect to let thread send and organize email."
                : `Connect your ${button.id === "gmail" ? "Gmail" : "Google Calendar"}`
          }
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition duration-150 disabled:opacity-60 ${
            button.connected
              ? "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink"
              : button.partial
                ? "border-clay/40 bg-clay-tint text-clay hover:border-clay"
                : "border-accent/40 bg-accent-tint text-accent hover:bg-accent hover:text-paper"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              button.connected
                ? "bg-accent"
                : button.partial
                  ? "bg-clay"
                  : "bg-line-strong"
            }`}
          />
          {button.label}
        </button>
      ))}

      {notice && (
        <div className="absolute top-full right-0 z-30 mt-2 w-72 rounded-xl border border-clay/25 bg-clay-tint px-3 py-2 text-xs text-clay shadow-[0_4px_16px_rgba(33,30,25,0.12)]">
          {notice}
        </div>
      )}
    </div>
  );
}
