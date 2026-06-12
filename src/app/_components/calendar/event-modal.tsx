"use client";

import { useEffect, useMemo, useState } from "react";

import { useToast } from "~/app/_components/mail/toast";
import type { CalendarEventItem } from "~/server/calendar/service";
import { api } from "~/trpc/react";

export type EventModalState =
  | { mode: "create"; start: Date; end: Date }
  | { mode: "edit"; event: CalendarEventItem };

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const rsvpLabels: Record<string, string> = {
  accepted: "Going",
  declined: "Declined",
  tentative: "Maybe",
  needsAction: "No reply",
};

export function EventModal({
  state,
  onClose,
}: {
  state: EventModalState;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const utils = api.useUtils();
  const editing = state.mode === "edit" ? state.event : null;

  const [title, setTitle] = useState(editing?.title ?? "");
  const [start, setStart] = useState(
    toLocalInput(editing ? new Date(editing.start) : state.mode === "create" ? state.start : new Date())
  );
  const [end, setEnd] = useState(
    toLocalInput(editing ? new Date(editing.end) : state.mode === "create" ? state.end : new Date())
  );
  const [location, setLocation] = useState(editing?.location ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [attendeeInput, setAttendeeInput] = useState(
    editing?.attendees
      .filter((a) => !a.self)
      .map((a) => a.email)
      .join(", ") ?? ""
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      e.stopPropagation();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const attendees = useMemo(
    () =>
      attendeeInput
        .split(/[,;\s]+/)
        .map((email) => email.trim())
        .filter(Boolean),
    [attendeeInput]
  );
  const invalidAttendees = attendees.filter((a) => !EMAIL_RE.test(a));

  const settle = () => {
    void utils.calendar.events.invalidate();
    onClose();
  };

  const create = api.calendar.create.useMutation({
    onSuccess: (event) => {
      toast(
        "Event created",
        attendees.length > 0
          ? `Invitations sent to ${attendees.join(", ")}`
          : event.title
      );
      settle();
    },
    onError: (error) => toast("Couldn't create event", error.message),
  });
  const update = api.calendar.update.useMutation({
    onSuccess: () => {
      toast("Event updated");
      settle();
    },
    onError: (error) => toast("Couldn't update event", error.message),
  });
  const remove = api.calendar.delete.useMutation({
    onSuccess: () => {
      toast("Event deleted");
      settle();
    },
    onError: (error) => toast("Couldn't delete event", error.message),
  });
  const respond = api.calendar.respond.useMutation({
    onSuccess: () => {
      toast("RSVP updated");
      void utils.calendar.events.invalidate();
    },
    onError: (error) => toast("Couldn't update RSVP", error.message),
  });

  const pending =
    create.isPending || update.isPending || remove.isPending;
  const valid =
    title.trim().length > 0 &&
    invalidAttendees.length === 0 &&
    new Date(end) > new Date(start);

  function submit() {
    if (!valid || pending) return;
    const input = {
      title: title.trim(),
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      attendees,
    };
    if (editing) update.mutate({ eventId: editing.id, ...input });
    else create.mutate(input);
  }

  const iAmInvited = editing && !editing.organizer?.self && editing.myResponse;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close event"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/30"
      />
      <div
        role="dialog"
        aria-label={editing ? "Edit event" : "Create event"}
        className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-y-auto rounded-2xl border border-line-strong bg-surface shadow-[0_16px_64px_rgba(33,30,25,0.24)]"
      >
        <div className="border-b border-line px-5 py-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event title"
            autoFocus
            className="w-full bg-transparent font-serif text-lg text-ink placeholder-ink-faint outline-none"
          />
        </div>

        <div className="space-y-3 px-5 py-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs text-ink-soft">Starts</span>
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-full rounded-lg border border-line bg-paper px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-ink-soft">Ends</span>
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full rounded-lg border border-line bg-paper px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs text-ink-soft">Location</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Add location or meeting link"
              className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm text-ink placeholder-ink-faint outline-none focus:border-accent"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-ink-soft">
              Invite attendees
            </span>
            <input
              value={attendeeInput}
              onChange={(e) => setAttendeeInput(e.target.value)}
              placeholder="email@example.com, …"
              className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm text-ink placeholder-ink-faint outline-none focus:border-accent"
            />
            {invalidAttendees.length > 0 && (
              <span className="mt-1 block text-xs text-clay">
                Invalid: {invalidAttendees.join(", ")}
              </span>
            )}
            {attendees.length > 0 && invalidAttendees.length === 0 && (
              <span className="mt-1 block text-xs text-ink-faint">
                Google Calendar will email invitations on save.
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-ink-soft">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full resize-none rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm text-ink outline-none focus:border-accent"
            />
          </label>

          {editing && editing.attendees.length > 0 && (
            <div>
              <span className="mb-1 block text-xs text-ink-soft">Attendees</span>
              <div className="space-y-1">
                {editing.attendees.map((attendee) => (
                  <div
                    key={attendee.email}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="truncate text-ink">
                      {attendee.name || attendee.email}
                      {attendee.organizer && (
                        <span className="ml-1.5 text-xs text-ink-faint">
                          organizer
                        </span>
                      )}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        attendee.responseStatus === "accepted"
                          ? "bg-accent-tint text-accent"
                          : attendee.responseStatus === "declined"
                            ? "bg-error-tint text-error"
                            : "bg-paper-deep text-ink-soft"
                      }`}
                    >
                      {rsvpLabels[attendee.responseStatus] ?? "No reply"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {iAmInvited && (
            <div>
              <span className="mb-1 block text-xs text-ink-soft">
                Your RSVP
              </span>
              <div className="flex gap-1.5">
                {(["accepted", "tentative", "declined"] as const).map(
                  (response) => (
                    <button
                      key={response}
                      type="button"
                      disabled={respond.isPending}
                      onClick={() =>
                        editing &&
                        respond.mutate({ eventId: editing.id, response })
                      }
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition duration-150 ${
                        editing?.myResponse === response
                          ? "border-accent/40 bg-accent-tint text-accent"
                          : "border-line text-ink-soft hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {rsvpLabels[response]}
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-5 py-3">
          {editing ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => remove.mutate({ eventId: editing.id })}
              className="rounded-lg px-3 py-1.5 text-sm text-error transition duration-150 hover:bg-error-tint disabled:opacity-50"
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line px-4 py-1.5 text-sm text-ink-soft transition duration-150 hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!valid || pending}
              onClick={submit}
              className="rounded-lg bg-accent px-4 py-1.5 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep disabled:opacity-50"
            >
              {pending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : attendees.length > 0
                    ? "Create & invite"
                    : "Create event"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
