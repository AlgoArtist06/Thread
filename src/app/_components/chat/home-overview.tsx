"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { OPEN_THREAD_KEY } from "~/app/_components/focus/focus-timeline";
import { formatListDate, formatTime } from "~/app/_components/mail/format";
import type { IntegrationStatus } from "~/server/integrations";
import { api } from "~/trpc/react";

/**
 * What greets the user on /chat before any prompt: today's state of the
 * world — unread count, priority mail, meetings, recent activity — so the
 * screen is useful the moment it loads. The assistant is the command bar
 * below it, not the product.
 */
export function HomeOverview({
  user,
  integrations,
  assistantEnabled,
  onAsk,
}: {
  user: { name: string };
  integrations: IntegrationStatus;
  assistantEnabled: boolean;
  onAsk: (text: string) => void;
}) {
  const router = useRouter();
  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const counts = api.mail.counts.useQuery(undefined, { staleTime: 60_000 });
  const priority = api.mail.list.useQuery(
    { folder: "priority" },
    { enabled: integrations.gmail, staleTime: 60_000 }
  );
  const events = api.calendar.events.useQuery(
    { from: dayStart.toISOString(), to: dayEnd.toISOString() },
    { enabled: integrations.calendar, staleTime: 60_000 }
  );
  const activity = api.notifications.list.useQuery();

  const upcoming = (events.data ?? []).filter(
    (event) => new Date(event.end) > now
  );
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";

  function openEmail(threadId: string) {
    sessionStorage.setItem(OPEN_THREAD_KEY, threadId);
    router.push("/inbox");
  }

  const statParts = [
    integrations.gmail && counts.data?.connected
      ? `${counts.data.inboxUnread} unread`
      : null,
    integrations.calendar
      ? `${upcoming.length} meeting${upcoming.length === 1 ? "" : "s"} left today`
      : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {/* Greeting + day state */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-serif text-xl tracking-tight text-ink">
            {greeting}, <span className="italic">{user.name.split(" ")[0]}</span>
          </h1>
          <p className="mt-0.5 text-xs text-ink-faint">
          {now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  })}
            {statParts.length > 0 && <> · {statParts.join(" · ")}</>}
          </p>
        </div>
        <Link
          href="/inbox"
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition duration-150 hover:border-line-strong hover:text-ink"
        >
          Open inbox →
        </Link>
      </div>

      {!integrations.gmail && !integrations.calendar ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-6 text-center">
          <p className="text-sm text-ink-soft">
            Connect Gmail and Google Calendar (top right) to see your day
            here.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {/* Priority emails */}
          <section className="rounded-lg border border-line bg-surface">
            <header className="flex items-center justify-between border-b border-line px-3 py-2">
              <h2 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                Priority
              </h2>
              <Link
                href="/inbox/priority"
                className="text-xs text-ink-faint transition duration-100 hover:text-ink"
              >
                View all
              </Link>
            </header>
            {!integrations.gmail ? (
              <Hint>Connect Gmail to triage your inbox.</Hint>
            ) : priority.isPending ? (
              <RowSkeleton rows={4} />
            ) : priority.data?.items.length === 0 ? (
              <Hint>Nothing needs your attention right now.</Hint>
            ) : (
              <ul>
                {priority.data?.items.slice(0, 5).map((email) => (
                  <li key={email.id}>
                    <button
                      type="button"
                      onClick={() => openEmail(email.threadId)}
                      className="flex w-full items-baseline gap-2 px-3 py-1.5 text-left transition duration-100 hover:bg-hover"
                    >
                      <span
                        className={`min-w-0 max-w-[40%] flex-none truncate text-[13px] ${
                          email.unread
                            ? "font-semibold text-ink"
                            : "text-ink-soft"
                        }`}
                      >
                        {email.from.name || email.from.email}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-ink-soft">
                        {email.subject}
                      </span>
                      <span className="flex-none text-xs tabular-nums text-ink-faint">
                        {formatListDate(email.date)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Today's meetings */}
          <section className="rounded-lg border border-line bg-surface">
            <header className="flex items-center justify-between border-b border-line px-3 py-2">
              <h2 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
                Today
              </h2>
              <Link
                href="/calendar"
                className="text-xs text-ink-faint transition duration-100 hover:text-ink"
              >
                Calendar
              </Link>
            </header>
            {!integrations.calendar ? (
              <Hint>Connect Google Calendar to see meetings.</Hint>
            ) : events.isPending ? (
              <RowSkeleton rows={4} />
            ) : (events.data ?? []).length === 0 ? (
              <Hint>No meetings today.</Hint>
            ) : (
              <ul>
                {(events.data ?? []).slice(0, 5).map((event) => {
                  const past = new Date(event.end) <= now;
                  return (
                    <li key={event.id}>
                      <Link
                        href="/calendar"
                        className={`flex items-baseline gap-2 px-3 py-1.5 transition duration-100 hover:bg-hover ${
                          past ? "opacity-50" : ""
                        }`}
                      >
                        <span className="w-16 flex-none text-xs tabular-nums text-ink-faint">
                          {event.allDay ? "All day" : formatTime(event.start)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                          {event.title}
                        </span>
                        {event.attendees.length > 1 && (
                          <span className="flex-none text-xs text-ink-faint">
                            {event.attendees.length}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Recent activity */}
      {(activity.data?.length ?? 0) > 0 && (
        <section className="rounded-lg border border-line bg-surface">
          <header className="border-b border-line px-3 py-2">
            <h2 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
              Recent activity
            </h2>
          </header>
          <ul>
            {activity.data?.slice(0, 4).map((item) => (
              <li
                key={item.id}
                className="flex items-baseline gap-2 px-3 py-1.5"
              >
                <span
                  className={`relative top-px h-1.5 w-1.5 flex-none rounded-full ${
                    item.readAt ? "bg-line-strong" : "bg-accent"
                  }`}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink-soft">
                  <span className="font-medium text-ink">{item.title}</span>
                  {item.body && <> — {item.body}</>}
                </span>
                <span className="flex-none text-xs tabular-nums text-ink-faint">
                  {formatListDate(new Date(item.createdAt).toISOString())}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Quiet prompt starters */}
      {assistantEnabled && (
        <div className="flex flex-wrap gap-1.5">
          {[
            "Summarize today's email",
            "What's on tomorrow?",
            "Draft a reply to my latest email",
          ].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onAsk(suggestion)}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-faint transition duration-150 hover:border-line-strong hover:text-ink"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-4 text-[13px] text-ink-faint">{children}</p>;
}

function RowSkeleton({ rows }: { rows: number }) {
  return (
    <div aria-hidden className="animate-pulse space-y-2 px-3 py-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="h-3 w-20 rounded bg-paper-deep" />
          <div className="h-3 flex-1 rounded bg-paper-deep" />
        </div>
      ))}
    </div>
  );
}
