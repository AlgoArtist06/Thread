import {
  calendarApi,
  invalidateTenantSync,
  type CalendarEvent,
  type CalendarEventBody,
} from "~/server/corsair/tenant";
import { createLogger } from "~/server/logger";

const log = createLogger("calendar");

export type EventAttendee = {
  email: string;
  name: string;
  self: boolean;
  organizer: boolean;
  /** accepted | declined | tentative | needsAction */
  responseStatus: string;
};

export type CalendarEventItem = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  /** ISO datetimes; all-day events are normalized to local midnight bounds. */
  start: string;
  end: string;
  allDay: boolean;
  attendees: EventAttendee[];
  organizer: { email: string; name: string; self: boolean } | null;
  meetLink: string | null;
  htmlLink: string | null;
  /** The signed-in user's RSVP, when they are an attendee. */
  myResponse: string | null;
  status: string;
};

function eventBoundary(
  boundary: { dateTime?: string; date?: string } | undefined,
  fallback: string
): { iso: string; allDay: boolean } {
  if (boundary?.dateTime) return { iso: boundary.dateTime, allDay: false };
  if (boundary?.date)
    return { iso: new Date(`${boundary.date}T00:00:00`).toISOString(), allDay: true };
  return { iso: fallback, allDay: false };
}

export function normalizeEvent(event: CalendarEvent): CalendarEventItem {
  const now = new Date().toISOString();
  const start = eventBoundary(event.start, now);
  const end = eventBoundary(event.end, start.iso);
  const attendees: EventAttendee[] = (event.attendees ?? []).map((a) => ({
    email: a.email ?? "",
    name: a.displayName ?? a.email ?? "",
    self: a.self ?? false,
    organizer: a.organizer ?? false,
    responseStatus: a.responseStatus ?? "needsAction",
  }));
  const meetLink =
    event.hangoutLink ??
    event.conferenceData?.entryPoints?.find(
      (e) => e.entryPointType === "video"
    )?.uri ??
    null;

  return {
    id: event.id ?? "",
    title: event.summary ?? "(untitled)",
    description: event.description ?? null,
    location: event.location ?? null,
    start: start.iso,
    end: end.iso,
    allDay: start.allDay,
    attendees,
    organizer: event.organizer
      ? {
          email: event.organizer.email ?? "",
          name: event.organizer.displayName ?? event.organizer.email ?? "",
          self: event.organizer.self ?? false,
        }
      : null,
    meetLink,
    htmlLink: event.htmlLink ?? null,
    myResponse: attendees.find((a) => a.self)?.responseStatus ?? null,
    status: event.status ?? "confirmed",
  };
}

async function withAuthRetry<T>(userId: string, run: () => Promise<T>) {
  try {
    return await run();
  } catch (error) {
    invalidateTenantSync(userId);
    throw error;
  }
}

export async function listEvents(
  userId: string,
  range: { from: string; to: string }
): Promise<CalendarEventItem[]> {
  const api = await calendarApi(userId);
  return withAuthRetry(userId, async () => {
    const result = await api.events.getMany({
      calendarId: "primary",
      timeMin: range.from,
      timeMax: range.to,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 250,
    });
    return (result.items ?? [])
      .filter((e) => e.status !== "cancelled")
      .map(normalizeEvent);
  });
}

export type EventInput = {
  title: string;
  description?: string;
  location?: string;
  start: string; // ISO datetime
  end: string; // ISO datetime
  allDay?: boolean;
  attendees?: string[]; // email addresses
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Defense-in-depth ahead of the tRPC zod layer: every attendee address is
 * checked before any Google call so a bad address can never abort an event
 * half-created or silently drop an invitation.
 */
function validateAttendees(attendees: string[] | undefined): string[] {
  const emails = (attendees ?? []).map((email) => email.trim()).filter(Boolean);
  const invalid = emails.filter((email) => !EMAIL_RE.test(email));
  if (invalid.length > 0) {
    throw new Error(
      `Invalid attendee email address${invalid.length > 1 ? "es" : ""}: ${invalid.join(", ")}`
    );
  }
  return emails;
}

/** Builds the Google event resource (the nested `event` body, no attendees). */
function toGoogleEvent(input: EventInput): CalendarEventBody {
  const boundary = (iso: string) =>
    input.allDay
      ? { date: iso.slice(0, 10) }
      : {
          dateTime: iso,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        };
  return {
    summary: input.title,
    description: input.description?.length ? input.description : undefined,
    location: input.location?.length ? input.location : undefined,
    start: boundary(input.start),
    end: boundary(input.end),
  };
}

/**
 * ROOT CAUSE / FIX — why invitations were not being sent:
 *
 * 1. Corsair's `events.create` accepts `sendUpdates` in its schema but its
 *    implementation forwards only the event body to Google (no query
 *    params), so Google falls back to its API default of sending NO
 *    invitation emails. `events.update` and `events.delete` DO forward
 *    `sendUpdates`.
 * 2. This module previously passed a flat payload (`summary` etc. at the
 *    top level, `eventId` instead of `id`), which Corsair's validation
 *    rejects outright ("event: expected object").
 *
 * The fix: create the event WITHOUT attendees, then immediately
 * `events.update` it WITH the attendees and `sendUpdates: "all"`. Google
 * always emails invitations to attendees newly added by an update, and
 * update is the path where Corsair forwards `sendUpdates` — so delivery is
 * deterministic. Events without attendees keep the single create call.
 */
export async function createEvent(userId: string, input: EventInput) {
  const attendees = validateAttendees(input.attendees);
  const api = await calendarApi(userId);

  return withAuthRetry(userId, async () => {
    const event = toGoogleEvent(input);
    const created = await api.events.create({ calendarId: "primary", event });

    if (attendees.length === 0 || !created.id) {
      return normalizeEvent(created);
    }

    try {
      // Adding the attendees via update is what triggers the invitation
      // emails (see root-cause note above).
      const withAttendees = await api.events.update({
        calendarId: "primary",
        id: created.id,
        event: { ...event, attendees: attendees.map((email) => ({ email })) },
        sendUpdates: "all",
      });
      return normalizeEvent(withAttendees);
    } catch (error) {
      log.error("event created but sending invitations failed", error, {
        eventId: created.id,
        userId,
        attendeeCount: attendees.length,
      });
      throw new Error(
        `The event was created, but invitations could not be sent to ${attendees.join(
          ", "
        )}. Open the event and re-save it to retry the invites.`
      );
    }
  });
}

export async function updateEvent(
  userId: string,
  eventId: string,
  input: EventInput
) {
  const attendees = validateAttendees(input.attendees);
  const api = await calendarApi(userId);
  return withAuthRetry(userId, async () => {
    try {
      return normalizeEvent(
        await api.events.update({
          calendarId: "primary",
          id: eventId,
          event: {
            ...toGoogleEvent(input),
            attendees: attendees.length
              ? attendees.map((email) => ({ email }))
              : undefined,
          },
          // Forwarded by Corsair as a query param on update: attendees are
          // emailed about the change (and newly added ones get invites).
          sendUpdates: "all",
        })
      );
    } catch (error) {
      log.error("event update failed", error, {
        eventId,
        userId,
        attendeeCount: attendees.length,
      });
      throw error;
    }
  });
}

export async function deleteEvent(userId: string, eventId: string) {
  const api = await calendarApi(userId);
  return withAuthRetry(userId, () =>
    // sendUpdates is forwarded on delete, so attendees get cancellations.
    api.events.delete({ calendarId: "primary", id: eventId, sendUpdates: "all" })
  );
}

/** Updates only the signed-in user's RSVP on an event they were invited to. */
export async function respondToEvent(
  userId: string,
  eventId: string,
  response: "accepted" | "declined" | "tentative"
) {
  const api = await calendarApi(userId);
  return withAuthRetry(userId, async () => {
    const event = await api.events.get({ calendarId: "primary", id: eventId });
    const attendees = (event.attendees ?? [])
      .filter((a) => a.email)
      .map((a) => ({
        email: a.email!,
        displayName: a.displayName,
        optional: a.optional,
        responseStatus: a.self ? response : a.responseStatus,
      }));
    return normalizeEvent(
      await api.events.update({
        calendarId: "primary",
        id: eventId,
        // events.update is a full replace: carry every field over.
        event: {
          summary: event.summary,
          description: event.description,
          location: event.location,
          start: event.start,
          end: event.end,
          attendees,
        },
        // Notifies the organizer of the RSVP change.
        sendUpdates: "all",
      })
    );
  });
}
