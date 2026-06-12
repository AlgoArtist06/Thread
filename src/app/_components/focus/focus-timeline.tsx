"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { NotificationsBell } from "~/app/_components/chat/notifications-bell";
import { formatTime } from "~/app/_components/mail/format";
import { ThemeToggle } from "~/app/_components/theme-toggle";
import { useMail } from "~/app/_components/mail/store";
import { useToast } from "~/app/_components/mail/toast";
import type { CalendarEventItem } from "~/server/calendar/service";
import type { ClassifiedEmail } from "~/server/api/routers/mail";
import { api } from "~/trpc/react";

/** sessionStorage handshake: focus → inbox "open this thread on arrival". */
export const OPEN_THREAD_KEY = "thread:open";

type TimelineItem =
  | { kind: "event"; time: Date; event: CalendarEventItem }
  | { kind: "invite"; time: Date; event: CalendarEventItem }
  | { kind: "email"; time: Date; email: ClassifiedEmail };

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * One chronological feed for the day: this morning's email worth reading,
 * upcoming meetings, and calendar invites awaiting a reply, interleaved
 * by time. Today first, then tomorrow's schedule.
 */
export function FocusTimeline() {
  const { integrations } = useMail();
  const today = startOfDay(new Date());
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const dayAfter = new Date(today.getTime() + 48 * 60 * 60 * 1000);

  const eventsQuery = api.calendar.events.useQuery(
    { from: today.toISOString(), to: dayAfter.toISOString() },
    { enabled: integrations.calendar, staleTime: 30_000 }
  );
  const mailQuery = api.mail.list.useInfiniteQuery(
    { folder: "inbox", search: "newer_than:1d" },
    {
      enabled: integrations.gmail,
      staleTime: 30_000,
      getNextPageParam: (last) => last.nextPageToken,
    }
  );

  const { todayItems, tomorrowItems, invites } = useMemo(() => {
    const events = eventsQuery.data ?? [];
    const emails = mailQuery.data?.pages.flatMap((p) => p.items) ?? [];

    const invites = events.filter((e) => e.myResponse === "needsAction");

    const items: TimelineItem[] = [
      ...events.map((event): TimelineItem => ({
        kind: event.myResponse === "needsAction" ? "invite" : "event",
        time: new Date(event.start),
        event,
      })),
      ...emails.map((email): TimelineItem => ({
        kind: "email",
        time: new Date(email.date),
        email,
      })),
    ].sort((a, b) => a.time.getTime() - b.time.getTime());

    return {
      todayItems: items.filter(
        (i) => i.time >= today && i.time < tomorrow
      ),
      tomorrowItems: items.filter(
        (i) => i.kind !== "email" && i.time >= tomorrow && i.time < dayAfter
      ),
      invites,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsQuery.data, mailQuery.data]);

  const loading =
    (integrations.calendar && eventsQuery.isPending) ||
    (integrations.gmail && mailQuery.isPending);
  const nothingConnected = !integrations.gmail && !integrations.calendar;

  return (
    <>
      <header className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-4 py-2.5">
        <div>
          <h1 className="font-serif text-base text-ink">Focus</h1>
          <p className="text-xs text-ink-faint">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <NotificationsBell subscribe={false} />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-6 py-6">
          {nothingConnected ? (
            <div className="py-20 text-center">
              <p className="text-sm text-ink-soft">
                Connect Gmail and Google Calendar to build your daily feed.
              </p>
              <Link
                href="/chat"
                className="mt-3 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep"
              >
                Connect Gmail &amp; Calendar
              </Link>
            </div>
          ) : loading ? (
            <FocusSkeleton />
          ) : (
            <>
              {invites.length > 0 && (
                <section className="mb-8">
                  <SectionTitle>Awaiting your reply</SectionTitle>
                  <div className="space-y-2">
                    {invites.map((event) => (
                      <InviteCard key={event.id} event={event} />
                    ))}
                  </div>
                </section>
              )}

              <section>
                <SectionTitle>Today</SectionTitle>
                {todayItems.length === 0 ? (
                  <p className="rounded-xl border border-line bg-surface px-4 py-6 text-center text-sm text-ink-faint">
                    Nothing on the timeline yet — new email and meetings
                    appear here as they come in.
                  </p>
                ) : (
                  <Timeline items={todayItems} />
                )}
              </section>

              {tomorrowItems.length > 0 && (
                <section className="mt-8">
                  <SectionTitle>Tomorrow</SectionTitle>
                  <Timeline items={tomorrowItems} />
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">
      {children}
    </h2>
  );
}

function Timeline({ items }: { items: TimelineItem[] }) {
  const now = new Date();
  return (
    <div className="relative space-y-1.5 border-l border-line pl-5">
      {items.map((item) => {
        const key =
          item.kind === "email"
            ? `email-${item.email.id}`
            : `${item.kind}-${item.event.id}`;
        const past = item.time < now;
        return (
          <div key={key} className="relative">
            <span
              aria-hidden
              className={`absolute top-3.5 -left-[1.45rem] h-2 w-2 rounded-full border-2 border-paper ${
                item.kind === "email"
                  ? past
                    ? "bg-line-strong"
                    : "bg-accent"
                  : item.kind === "invite"
                    ? "bg-clay"
                    : "bg-accent"
              }`}
            />
            {item.kind === "email" ? (
              <EmailItem email={item.email} />
            ) : (
              <EventItem event={item.event} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function EmailItem({ email }: { email: ClassifiedEmail }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        sessionStorage.setItem(OPEN_THREAD_KEY, email.threadId);
        router.push("/inbox");
      }}
      className="flex w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left transition duration-100 hover:bg-hover"
    >
      <span className="w-14 shrink-0 text-xs tabular-nums text-ink-faint">
        {formatTime(email.date)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span
            className={`truncate text-sm ${email.unread ? "font-semibold text-ink" : "text-ink-soft"}`}
          >
            {email.from.name || email.from.email}
          </span>
          {email.priority === "high" && (
            <span className="shrink-0 rounded border border-clay/30 bg-clay-tint px-1 text-[9px] font-semibold tracking-wide text-clay uppercase">
              High
            </span>
          )}
        </span>
        <span className="block truncate text-xs text-ink-faint">
          {email.subject}
        </span>
      </span>
    </button>
  );
}

function EventItem({ event }: { event: CalendarEventItem }) {
  return (
    <Link
      href="/calendar"
      className="flex w-full items-baseline gap-3 rounded-lg px-3 py-2 transition duration-100 hover:bg-hover"
    >
      <span className="w-14 shrink-0 text-xs tabular-nums text-ink-faint">
        {event.allDay ? "All day" : formatTime(event.start)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">
          {event.title}
        </span>
        <span className="block truncate text-xs text-ink-faint">
          {event.allDay
            ? "Calendar event"
            : `Until ${formatTime(event.end)}`}
          {event.location && ` · ${event.location}`}
          {event.attendees.length > 1 &&
            ` · ${event.attendees.length} attendees`}
        </span>
      </span>
      {event.meetLink && (
        <span className="shrink-0 rounded border border-line bg-paper-deep px-1.5 py-0.5 text-[10px] font-medium text-ink-soft">
          Meet
        </span>
      )}
    </Link>
  );
}

function InviteCard({ event }: { event: CalendarEventItem }) {
  const { toast } = useToast();
  const utils = api.useUtils();
  const respond = api.calendar.respond.useMutation({
    onSuccess: () => {
      toast("RSVP sent");
      void utils.calendar.events.invalidate();
    },
    onError: (error) => toast("Couldn't send RSVP", error.message),
  });

  return (
    <div className="rounded-xl border border-clay/25 bg-surface px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium text-ink">
          {event.title}
        </p>
        <p className="shrink-0 text-xs tabular-nums text-ink-faint">
          {new Date(event.start).toLocaleDateString(undefined, {
            weekday: "short",
          })}{" "}
          {event.allDay ? "all day" : formatTime(event.start)}
        </p>
      </div>
      <p className="mt-0.5 truncate text-xs text-ink-faint">
        Invited by {event.organizer?.name ?? "unknown"}
      </p>
      <div className="mt-2 flex gap-1.5">
        {(["accepted", "tentative", "declined"] as const).map((response) => (
          <button
            key={response}
            type="button"
            disabled={respond.isPending}
            onClick={() => respond.mutate({ eventId: event.id, response })}
            className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink-soft transition duration-150 hover:border-line-strong hover:text-ink disabled:opacity-50"
          >
            {response === "accepted"
              ? "Accept"
              : response === "tentative"
                ? "Maybe"
                : "Decline"}
          </button>
        ))}
      </div>
    </div>
  );
}

function FocusSkeleton() {
  return (
    <div aria-hidden className="animate-pulse space-y-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-3 w-12 rounded bg-paper-deep" />
          <div className="h-10 flex-1 rounded-lg bg-paper-deep/60" />
        </div>
      ))}
    </div>
  );
}
