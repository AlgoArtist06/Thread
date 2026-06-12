import { syncCorsairCredentials } from "./credentials";
import { getCorsair } from "./index";

/**
 * Structural views of the Corsair tenant client surface used by the mail and
 * calendar services. Mirrored here (like the tool input schemas in tools.ts)
 * instead of importing the plugin generics, so changes in Corsair's zod
 * typings can't ripple into our code. Args are passed through unchanged.
 */
export type GmailHeader = { name?: string; value?: string };

export type GmailMessagePart = {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: { attachmentId?: string; size?: number; data?: string };
  parts?: GmailMessagePart[];
};

export type GmailMessage = {
  id?: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: Date | string | number | null;
  payload?: GmailMessagePart;
};

export type GmailApi = {
  messages: {
    list(input: {
      q?: string;
      labelIds?: string[];
      maxResults?: number;
      pageToken?: string;
    }): Promise<{
      messages?: Array<{ id?: string; threadId?: string }>;
      nextPageToken?: string;
      resultSizeEstimate?: number;
    }>;
    // NOTE: never pass metadataHeaders — Corsair comma-joins it into one
    // query param, which Gmail treats as a single (nonexistent) header name
    // and returns empty headers. format "metadata" returns all headers.
    get(input: {
      id: string;
      format?: "minimal" | "full" | "raw" | "metadata";
    }): Promise<GmailMessage>;
    send(input: {
      raw: string;
      threadId?: string;
    }): Promise<{ id?: string; threadId?: string }>;
  };
  threads: {
    get(input: {
      id: string;
      format?: "minimal" | "full" | "metadata";
    }): Promise<{ id?: string; messages?: GmailMessage[] }>;
    modify(input: {
      id: string;
      addLabelIds?: string[];
      removeLabelIds?: string[];
    }): Promise<unknown>;
    trash(input: { id: string }): Promise<unknown>;
  };
  labels: {
    get(input: { id: string }): Promise<{
      messagesTotal?: number;
      messagesUnread?: number;
      threadsTotal?: number;
      threadsUnread?: number;
    }>;
  };
  drafts: {
    create(input: {
      message: { raw: string; threadId?: string };
    }): Promise<{ id?: string }>;
  };
};

export type CalendarAttendee = {
  email?: string;
  displayName?: string;
  organizer?: boolean;
  self?: boolean;
  optional?: boolean;
  responseStatus?: string;
};

export type CalendarEvent = {
  id?: string;
  status?: string;
  htmlLink?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
  attendees?: CalendarAttendee[];
  organizer?: { email?: string; displayName?: string; self?: boolean };
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
  };
};

/**
 * Google event resource as Corsair's `events.create`/`events.update` expect
 * it: nested under an `event` key, with `id` (not `eventId`) addressing the
 * event. Matches the plugin's published zod input schemas exactly — Corsair
 * validates input and rejects flat payloads with "event: expected object".
 */
export type CalendarEventBody = {
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
  attendees?: Array<{
    email: string;
    displayName?: string;
    optional?: boolean;
    responseStatus?: string;
  }>;
};

export type CalendarApi = {
  events: {
    getMany(input: {
      calendarId?: string;
      timeMin?: string;
      timeMax?: string;
      singleEvents?: boolean;
      orderBy?: string;
      maxResults?: number;
    }): Promise<{ items?: CalendarEvent[] }>;
    get(input: { id: string; calendarId?: string }): Promise<CalendarEvent>;
    /**
     * NOTE: Corsair's create implementation forwards only `body: event` to
     * Google — `sendUpdates` is accepted by the schema but NOT sent as a
     * query param, so Google never emails invitations on create. Invitations
     * must go through `update` (which does forward `sendUpdates`); see
     * createEvent in calendar/service.ts.
     */
    create(input: {
      calendarId?: string;
      event: CalendarEventBody;
    }): Promise<CalendarEvent>;
    update(input: {
      calendarId?: string;
      id: string;
      event: CalendarEventBody;
      sendUpdates?: "all" | "externalOnly" | "none";
    }): Promise<CalendarEvent>;
    delete(input: {
      calendarId?: string;
      id: string;
      sendUpdates?: "all" | "externalOnly" | "none";
    }): Promise<unknown>;
  };
};

/**
 * Credentials are bridged from better-auth into Corsair at most once per
 * SYNC_INTERVAL_MS per user per process. Corsair refreshes its own access
 * token from the stored refresh token in between, so a stale sync is safe;
 * a failed call clears the throttle so the next request re-syncs.
 */
const SYNC_INTERVAL_MS = 10 * 60 * 1000;
const lastSynced = new Map<string, number>();

async function tenantClient(userId: string) {
  const last = lastSynced.get(userId) ?? 0;
  if (Date.now() - last >= SYNC_INTERVAL_MS) {
    await syncCorsairCredentials(userId);
    lastSynced.set(userId, Date.now());
  }
  return getCorsair().withTenant(userId) as unknown as {
    gmail: { api: GmailApi };
    googlecalendar: { api: CalendarApi };
  };
}

/** Forces the next call to re-sync credentials (used after auth failures). */
export function invalidateTenantSync(userId: string) {
  lastSynced.delete(userId);
}

export async function gmailApi(userId: string): Promise<GmailApi> {
  return (await tenantClient(userId)).gmail.api;
}

export async function calendarApi(userId: string): Promise<CalendarApi> {
  return (await tenantClient(userId)).googlecalendar.api;
}
