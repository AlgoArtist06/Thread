"use client";

import { useEffect, useState } from "react";

import { api } from "~/trpc/react";

/**
 * Live notification feed fed by Corsair webhooks. Opening the chat keeps an
 * SSE connection to /api/notifications/stream; new Gmail/Calendar events
 * invalidate the list so the bell updates without polling Google.
 *
 * Pass `subscribe={false}` where something else already owns the SSE
 * connection (the mail shell's RealtimeUpdates) to avoid a duplicate stream.
 */
export function NotificationsBell({ subscribe = true }: { subscribe?: boolean }) {
  const utils = api.useUtils();
  const { data: notifications } = api.notifications.list.useQuery();
  const markAllRead = api.notifications.markAllRead.useMutation({
    onSuccess: () => utils.notifications.list.invalidate(),
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!subscribe) return;
    const source = new EventSource("/api/notifications/stream");
    source.onmessage = () => {
      void utils.notifications.list.invalidate();
    };
    return () => source.close();
  }, [utils, subscribe]);

  const unread = notifications?.filter((n) => !n.readAt).length ?? 0;

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) markAllRead.mutate();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={
          unread > 0 ? `Notifications (${unread} unread)` : "Notifications"
        }
        className="relative flex h-8 w-8 items-center justify-center rounded-full border border-line bg-paper text-ink-soft transition duration-150 hover:border-line-strong hover:text-ink"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-paper">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div className="absolute right-0 z-20 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_4px_16px_rgba(33,30,25,0.12)]">
            <div className="border-b border-line px-4 py-2.5 text-xs font-semibold tracking-wide text-ink-soft uppercase">
              Notifications
            </div>
            <div className="max-h-96 overflow-y-auto">
              {!notifications?.length ? (
                <p className="px-4 py-6 text-center text-sm text-ink-faint">
                  Nothing yet — new emails and calendar invites appear here in
                  realtime.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className="flex gap-3 border-b border-line px-4 py-3 last:border-b-0"
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.readAt ? "bg-line-strong" : "bg-accent"}`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {n.title}
                      </p>
                      {n.body && (
                        <p className="truncate text-xs text-ink-soft">
                          {n.body}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-ink-faint">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
