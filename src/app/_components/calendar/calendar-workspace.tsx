"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { NotificationsBell } from "~/app/_components/chat/notifications-bell";
import { formatTime } from "~/app/_components/mail/format";
import { ThemeToggle } from "~/app/_components/theme-toggle";
import { useMail } from "~/app/_components/mail/store";
import type { CalendarEventItem } from "~/server/calendar/service";
import { api } from "~/trpc/react";
import { EventModal, type EventModalState } from "./event-modal";

type View = "day" | "week" | "month";

const HOUR_HEIGHT = 52;

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}
function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}
function startOfWeek(date: Date) {
  return addDays(startOfDay(date), -date.getDay());
}
function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

export function CalendarWorkspace() {
  const { integrations } = useMail();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [modal, setModal] = useState<EventModalState | null>(null);

  const range = useMemo(() => {
    if (view === "day") {
      const from = startOfDay(anchor);
      return { from, to: addDays(from, 1) };
    }
    if (view === "week") {
      const from = startOfWeek(anchor);
      return { from, to: addDays(from, 7) };
    }
    const gridStart = startOfWeek(
      new Date(anchor.getFullYear(), anchor.getMonth(), 1)
    );
    return { from: gridStart, to: addDays(gridStart, 42) };
  }, [view, anchor]);

  const query = api.calendar.events.useQuery(
    { from: range.from.toISOString(), to: range.to.toISOString() },
    { enabled: integrations.calendar, staleTime: 30_000 }
  );

  const title = useMemo(() => {
    if (view === "day")
      return anchor.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
    if (view === "week") {
      const end = addDays(range.from, 6);
      const sameMonth = range.from.getMonth() === end.getMonth();
      return `${range.from.toLocaleDateString(undefined, { month: "long", day: "numeric" })} – ${end.toLocaleDateString(
        undefined,
        sameMonth ? { day: "numeric" } : { month: "long", day: "numeric" }
      )}`;
    }
    return anchor.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }, [view, anchor, range.from]);

  function step(direction: 1 | -1) {
    if (view === "day") setAnchor((a) => addDays(a, direction));
    else if (view === "week") setAnchor((a) => addDays(a, 7 * direction));
    else
      setAnchor(
        (a) => new Date(a.getFullYear(), a.getMonth() + direction, 1)
      );
  }

  function createAt(start: Date) {
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    setModal({ mode: "create", start, end });
  }

  return (
    <>
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2.5">
        <h1 className="font-serif text-base text-ink">{title}</h1>

        <div className="flex items-center gap-0.5 rounded-lg border border-line p-0.5">
          <button
            type="button"
            aria-label="Previous"
            onClick={() => step(-1)}
            className="rounded-md px-1.5 py-1 text-ink-faint transition duration-100 hover:bg-hover hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setAnchor(new Date())}
            className="rounded-md px-2 py-1 text-xs font-medium text-ink-soft transition duration-100 hover:bg-hover hover:text-ink"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={() => step(1)}
            className="rounded-md px-1.5 py-1 text-ink-faint transition duration-100 hover:bg-hover hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-0.5 rounded-lg border border-line p-0.5">
            {(["day", "week", "month"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition duration-100 ${
                  view === v
                    ? "bg-accent text-paper"
                    : "text-ink-soft hover:bg-hover hover:text-ink"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => createAt(nextHalfHour())}
            className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep"
          >
            New event
          </button>
          <ThemeToggle />
          <NotificationsBell subscribe={false} />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-surface">
        {!integrations.calendar ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-ink-soft">
              Google Calendar isn&apos;t connected.
            </p>
            <Link
              href="/chat"
              className="mt-3 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep"
            >
              Connect Calendar
            </Link>
          </div>
        ) : query.isPending ? (
          <CalendarSkeleton />
        ) : query.isError ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-error">Couldn&apos;t load your calendar.</p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-3 rounded-lg border border-line-strong px-4 py-2 text-sm transition duration-150 hover:border-line-strong"
            >
              Try again
            </button>
          </div>
        ) : view === "month" ? (
          <MonthGrid
            gridStart={range.from}
            anchor={anchor}
            events={query.data}
            onDayClick={(day) => {
              setAnchor(day);
              setView("day");
            }}
            onEventClick={(event) => setModal({ mode: "edit", event })}
          />
        ) : (
          <TimeGrid
            days={
              view === "day"
                ? [startOfDay(anchor)]
                : Array.from({ length: 7 }, (_, i) => addDays(range.from, i))
            }
            events={query.data}
            onSlotClick={createAt}
            onEventClick={(event) => setModal({ mode: "edit", event })}
          />
        )}
      </div>

      {modal && <EventModal state={modal} onClose={() => setModal(null)} />}
    </>
  );
}

function nextHalfHour() {
  const d = new Date();
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return d;
}

function eventTone(event: CalendarEventItem) {
  if (event.myResponse === "declined")
    return "border-line bg-paper text-ink-faint line-through";
  if (event.myResponse === "needsAction")
    return "border-clay/40 bg-clay-tint text-clay";
  return "border-accent/30 bg-accent-tint text-accent-deep";
}

function MonthGrid({
  gridStart,
  anchor,
  events,
  onDayClick,
  onEventClick,
}: {
  gridStart: Date;
  anchor: Date;
  events: CalendarEventItem[];
  onDayClick: (day: Date) => void;
  onEventClick: (event: CalendarEventItem) => void;
}) {
  const today = new Date();
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  return (
    <div className="flex h-full min-h-[40rem] flex-col">
      <div className="grid shrink-0 grid-cols-7 border-b border-line">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            className="px-2 py-1.5 text-center text-[10px] font-semibold tracking-wider text-ink-faint uppercase"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {days.map((day) => {
          const dayEvents = events
            .filter((e) => sameDay(new Date(e.start), day))
            .sort((a, b) => a.start.localeCompare(b.start));
          const inMonth = day.getMonth() === anchor.getMonth();
          const isToday = sameDay(day, today);
          return (
            <div
              key={day.toISOString()}
              onClick={() => onDayClick(day)}
              className={`cursor-pointer border-r border-b border-line p-1 transition-colors duration-100 last:border-r-0 hover:bg-hover ${
                inMonth ? "" : "bg-paper/60"
              }`}
            >
              <span
                className={`mb-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                  isToday
                    ? "bg-accent font-semibold text-paper"
                    : inMonth
                      ? "text-ink"
                      : "text-ink-faint"
                }`}
              >
                {day.getDate()}
              </span>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventClick(event);
                    }}
                    className={`block w-full truncate rounded border px-1 py-px text-left text-[10px] ${eventTone(event)}`}
                  >
                    {!event.allDay && (
                      <span className="mr-1 tabular-nums opacity-70">
                        {formatTime(event.start)}
                      </span>
                    )}
                    {event.title}
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <span className="block px-1 text-[10px] text-ink-faint">
                    +{dayEvents.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TimeGrid({
  days,
  events,
  onSlotClick,
  onEventClick,
}: {
  days: Date[];
  events: CalendarEventItem[];
  onSlotClick: (start: Date) => void;
  onEventClick: (event: CalendarEventItem) => void;
}) {
  const today = new Date();
  const allDay = events.filter((e) => e.allDay);

  return (
    <div className="flex min-w-0 flex-col">
      {/* Day headers + all-day row */}
      <div className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="grid" style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, 1fr)` }}>
          <div />
          {days.map((day) => (
            <div key={day.toISOString()} className="border-l border-line px-2 py-1.5 text-center">
              <p className="text-[10px] font-semibold tracking-wider text-ink-faint uppercase">
                {day.toLocaleDateString(undefined, { weekday: "short" })}
              </p>
              <p
                className={`mx-auto mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-sm ${
                  sameDay(day, today)
                    ? "bg-accent font-semibold text-paper"
                    : "text-ink"
                }`}
              >
                {day.getDate()}
              </p>
              {allDay
                .filter((e) => sameDay(new Date(e.start), day))
                .map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onEventClick(event)}
                    className={`mt-1 block w-full truncate rounded border px-1 py-px text-[10px] ${eventTone(event)}`}
                  >
                    {event.title}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>

      {/* Hour grid */}
      <div
        className="grid"
        style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, 1fr)` }}
      >
        <div>
          {Array.from({ length: 24 }, (_, hour) => (
            <div
              key={hour}
              style={{ height: HOUR_HEIGHT }}
              className="pr-2 text-right text-[10px] text-ink-faint"
            >
              {hour === 0
                ? ""
                : new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, {
                    hour: "numeric",
                  })}
            </div>
          ))}
        </div>

        {days.map((day) => {
          const dayEvents = events
            .filter((e) => !e.allDay && sameDay(new Date(e.start), day))
            .sort((a, b) => a.start.localeCompare(b.start));
          return (
            <div key={day.toISOString()} className="relative border-l border-line">
              {Array.from({ length: 24 }, (_, hour) => (
                <button
                  key={hour}
                  type="button"
                  aria-label={`Create event at ${hour}:00`}
                  onClick={() => {
                    const start = new Date(day);
                    start.setHours(hour, 0, 0, 0);
                    onSlotClick(start);
                  }}
                  style={{ height: HOUR_HEIGHT }}
                  className="block w-full border-b border-line/60 transition-colors duration-100 hover:bg-hover"
                />
              ))}

              {sameDay(day, today) && <NowLine />}

              {dayEvents.map((event, index) => {
                const start = new Date(event.start);
                const end = new Date(event.end);
                const top =
                  (start.getHours() + start.getMinutes() / 60) * HOUR_HEIGHT;
                const height = Math.max(
                  ((end.getTime() - start.getTime()) / 3_600_000) * HOUR_HEIGHT,
                  20
                );
                // Crude overlap offset keeps simultaneous events readable.
                const overlap = dayEvents
                  .slice(0, index)
                  .filter((other) => new Date(other.end) > start).length;
                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onEventClick(event)}
                    style={{
                      top,
                      height,
                      left: `${4 + overlap * 10}%`,
                      right: "2%",
                    }}
                    className={`absolute overflow-hidden rounded-md border px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-[0_1px_2px_rgba(33,30,25,0.08)] transition duration-100 hover:shadow-[0_2px_8px_rgba(33,30,25,0.14)] ${eventTone(event)}`}
                  >
                    <span className="block truncate font-medium">
                      {event.title}
                    </span>
                    {height > 32 && (
                      <span className="block truncate tabular-nums opacity-70">
                        {formatTime(event.start)} – {formatTime(event.end)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NowLine() {
  const now = new Date();
  const top = (now.getHours() + now.getMinutes() / 60) * HOUR_HEIGHT;
  return (
    <div
      aria-hidden
      style={{ top }}
      className="pointer-events-none absolute right-0 left-0 z-10 flex items-center"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-clay" />
      <span className="h-px flex-1 bg-clay" />
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div aria-hidden className="grid h-full animate-pulse grid-cols-7 gap-px p-px">
      {Array.from({ length: 35 }).map((_, i) => (
        <div key={i} className="min-h-20 rounded bg-paper-deep/50" />
      ))}
    </div>
  );
}
