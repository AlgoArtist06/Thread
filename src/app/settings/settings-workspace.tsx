"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { IntegrationConnect } from "~/app/_components/auth/integration-connect";
import { ThemeToggle } from "~/app/_components/theme-toggle";
import { authClient } from "~/server/better-auth/client";
import type { Integration, IntegrationStatus } from "~/server/integrations";
import { api } from "~/trpc/react";

/**
 * Account & data management. This page is part of the Google OAuth
 * verification story: users can see exactly what Thread can access,
 * disconnect Google (revoking access, not just hiding it), and delete
 * their account with all stored data.
 */
export function SettingsWorkspace({
  user,
  integrations,
  googleEnabled,
  googleScopes,
}: {
  user: { name: string; email: string };
  integrations: IntegrationStatus;
  googleEnabled: boolean;
  googleScopes: Record<Integration, readonly string[]>;
}) {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const googleConnected = integrations.gmail || integrations.calendar;

  const disconnect = api.account.disconnectGoogle.useMutation({
    onSuccess: () => router.refresh(),
    onError: (e) => setError(e.message),
  });

  const deleteAccount = api.account.deleteAccount.useMutation({
    onSuccess: async () => {
      await authClient.signOut();
      window.location.href = "/";
    },
    onError: (e) => setError(e.message),
  });

  const busy = disconnect.isPending || deleteAccount.isPending;

  const grants = [
    {
      granted: integrations.gmail && integrations.gmailModify,
      label: "Read and organize Gmail",
      detail: "Show your inbox; archive, star, mark read, and trash messages.",
    },
    {
      granted: integrations.gmailSend,
      label: "Send email",
      detail: "Send messages you compose, reply to, or forward.",
    },
    {
      granted: integrations.calendar,
      label: "Manage calendar events",
      detail: "Show your schedule; create, update, and delete events.",
    },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <Link
              href="/inbox"
              className="text-ink-faint transition duration-150 hover:text-ink"
              aria-label="Back to inbox"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m15 18-6-6 6-6" />
              </svg>
            </Link>
            <h1 className="text-sm font-semibold">Settings</h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-8 px-5 py-8">
        {error && (
          <div className="rounded-lg border border-error/25 bg-error-tint px-3 py-2 text-sm text-error">
            {error}
          </div>
        )}

        {/* Profile */}
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-ink">Account</h2>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent font-serif text-sm text-paper italic">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-medium text-ink">{user.name}</p>
              <p className="text-xs text-ink-faint">{user.email}</p>
            </div>
          </div>
        </section>

        {/* Google integration */}
        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Google connection
              </h2>
              <p className="mt-1 text-xs text-ink-soft">
                Thread requests each permission separately and uses it only
                for the feature it powers. Details in the{" "}
                <Link
                  href="/privacy"
                  className="underline underline-offset-2 hover:text-ink"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
            <IntegrationConnect
              googleEnabled={googleEnabled}
              status={integrations}
              scopes={googleScopes}
              callbackURL="/settings"
            />
          </div>

          <ul className="mt-4 space-y-2.5">
            {grants.map((grant) => (
              <li key={grant.label} className="flex items-start gap-2.5">
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    grant.granted ? "bg-accent" : "bg-line-strong"
                  }`}
                  aria-hidden
                />
                <div>
                  <p className="text-sm text-ink">
                    {grant.label}
                    <span className="ml-2 text-xs text-ink-faint">
                      {grant.granted ? "granted" : "not granted"}
                    </span>
                  </p>
                  <p className="text-xs text-ink-soft">{grant.detail}</p>
                </div>
              </li>
            ))}
          </ul>

          {googleConnected && (
            <div className="mt-5 border-t border-line pt-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => disconnect.mutate()}
                className="rounded-lg border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition duration-150 hover:bg-hover disabled:opacity-50"
              >
                {disconnect.isPending
                  ? "Disconnecting…"
                  : "Disconnect Google & revoke access"}
              </button>
              <p className="mt-2 text-xs text-ink-faint">
                Revokes Thread&apos;s access with Google and deletes the
                stored tokens, push subscriptions, and AI triage labels. You
                can also revoke access from your{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 hover:text-ink"
                >
                  Google Account
                </a>
                .
              </p>
            </div>
          )}
        </section>

        {/* Danger zone */}
        <section className="rounded-xl border border-error/30 bg-surface p-5">
          <h2 className="text-sm font-semibold text-error">Delete account</h2>
          <p className="mt-1 text-xs text-ink-soft">
            Permanently deletes your account, conversations, notifications,
            triage data, and stored Google tokens, and revokes Thread&apos;s
            access to your Google account. This cannot be undone.
          </p>
          {confirmingDelete ? (
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => deleteAccount.mutate()}
                className="rounded-lg bg-error px-3 py-1.5 text-xs font-semibold text-paper transition duration-150 hover:opacity-90 disabled:opacity-50"
              >
                {deleteAccount.isPending
                  ? "Deleting…"
                  : "Yes, permanently delete everything"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition duration-150 hover:bg-hover"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmingDelete(true)}
              className="mt-4 rounded-lg border border-error/40 px-3 py-1.5 text-xs font-medium text-error transition duration-150 hover:bg-error-tint disabled:opacity-50"
            >
              Delete account…
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
