import {
  gmailApi,
  invalidateTenantSync,
  type GmailHeader,
  type GmailMessage,
  type GmailMessagePart,
} from "~/server/corsair/tenant";

/** Mailbox sections shown in the inbox sidebar. `priority` is filtered at the
 * router level from `inbox` results joined with AI classifications. */
export const FOLDERS = [
  "inbox",
  "priority",
  "unread",
  "starred",
  "sent",
  "drafts",
  "archive",
] as const;
export type Folder = (typeof FOLDERS)[number];

export type EmailAddress = { name: string; email: string };

export type EmailListItem = {
  id: string;
  threadId: string;
  from: EmailAddress;
  subject: string;
  snippet: string;
  date: string; // ISO
  unread: boolean;
  starred: boolean;
  draft: boolean;
  labelIds: string[];
};

export type EmailAttachment = {
  messageId: string;
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
};

export type ThreadMessage = {
  id: string;
  threadId: string;
  from: EmailAddress;
  to: EmailAddress[];
  cc: EmailAddress[];
  subject: string;
  date: string; // ISO
  snippet: string;
  unread: boolean;
  starred: boolean;
  html: string | null;
  text: string | null;
  attachments: EmailAttachment[];
  /** RFC 2822 Message-ID header, needed to thread replies correctly. */
  rfcMessageId: string | null;
  labelIds: string[];
};

function header(headers: GmailHeader[] | undefined, name: string) {
  return (
    headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ??
    null
  );
}

/** Parses "Display Name <user@host>" (and bare addresses) into parts. */
export function parseAddress(value: string | null): EmailAddress {
  if (!value) return { name: "", email: "" };
  const match = /^\s*(?:"?([^"<]*)"?\s*)?<([^>]+)>\s*$/.exec(value);
  if (match) {
    const email = match[2]!.trim();
    return { name: (match[1] ?? "").trim() || email.split("@")[0]!, email };
  }
  const email = value.trim();
  return { name: email.split("@")[0] ?? email, email };
}

function parseAddressList(value: string | null): EmailAddress[] {
  if (!value) return [];
  // Split on commas that are not inside quoted display names.
  return (value.match(/(?:[^,"]|"[^"]*")+/g) ?? [])
    .map((part) => parseAddress(part.trim()))
    .filter((a) => a.email.length > 0);
}

function decodeBody(data: string | undefined): string | null {
  if (!data) return null;
  return Buffer.from(data, "base64url").toString("utf8");
}

/**
 * Walks a Gmail MIME tree collecting the preferred renderable bodies and
 * attachment metadata. multipart/alternative prefers HTML; anything with a
 * filename + attachmentId is an attachment.
 */
function walkParts(
  messageId: string,
  part: GmailMessagePart | undefined,
  out: { html: string | null; text: string | null; attachments: EmailAttachment[] }
) {
  if (!part) return;
  const mime = part.mimeType ?? "";

  if (part.filename && part.body?.attachmentId) {
    out.attachments.push({
      messageId,
      attachmentId: part.body.attachmentId,
      filename: part.filename,
      mimeType: mime || "application/octet-stream",
      size: part.body.size ?? 0,
    });
    return;
  }

  if (mime === "text/html" && out.html === null) {
    out.html = decodeBody(part.body?.data);
  } else if (mime === "text/plain" && out.text === null) {
    out.text = decodeBody(part.body?.data);
  }

  for (const child of part.parts ?? []) walkParts(messageId, child, out);
}

function messageDate(message: GmailMessage): string {
  const internal = message.internalDate;
  if (internal instanceof Date) return internal.toISOString();
  if (typeof internal === "number") return new Date(internal).toISOString();
  if (typeof internal === "string" && internal) {
    const ms = Number(internal);
    return new Date(Number.isNaN(ms) ? internal : ms).toISOString();
  }
  const dateHeader = header(message.payload?.headers, "Date");
  const parsed = dateHeader ? new Date(dateHeader) : new Date();
  return (Number.isNaN(parsed.getTime()) ? new Date() : parsed).toISOString();
}

function toListItem(message: GmailMessage): EmailListItem {
  const headers = message.payload?.headers;
  const labels = message.labelIds ?? [];
  const draft = labels.includes("DRAFT");
  return {
    id: message.id ?? "",
    threadId: message.threadId ?? message.id ?? "",
    from: parseAddress(header(headers, draft ? "To" : "From")),
    subject: header(headers, "Subject") ?? "(no subject)",
    snippet: message.snippet ?? "",
    date: messageDate(message),
    unread: labels.includes("UNREAD"),
    starred: labels.includes("STARRED"),
    draft,
    labelIds: labels,
  };
}

/**
 * The Gmail query for each sidebar folder. Spam and trash are always
 * excluded; "archive" is mail that has left the inbox but wasn't sent,
 * drafted, or deleted by the user.
 */
function folderQuery(folder: Folder, search?: string) {
  const queries: Record<Folder, { q?: string; labelIds?: string[] }> = {
    inbox: { labelIds: ["INBOX"] },
    priority: { labelIds: ["INBOX"] },
    unread: { q: "is:unread -in:trash -in:spam" },
    starred: { q: "is:starred -in:trash -in:spam" },
    sent: { labelIds: ["SENT"] },
    drafts: { labelIds: ["DRAFT"] },
    archive: { q: "-in:inbox -in:sent -in:drafts -in:trash -in:spam" },
  };
  const base = queries[folder];
  if (!search) return base;
  return { ...base, q: [base.q, search].filter(Boolean).join(" ") };
}

/** Re-syncs credentials once and retries when Google rejects the token. */
async function withAuthRetry<T>(userId: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    invalidateTenantSync(userId);
    throw error;
  }
}

export async function listEmails(
  userId: string,
  options: {
    folder: Folder;
    search?: string;
    pageToken?: string;
    maxResults?: number;
  }
): Promise<{ items: EmailListItem[]; nextPageToken?: string }> {
  const api = await gmailApi(userId);
  const { q, labelIds } = folderQuery(options.folder, options.search);

  return withAuthRetry(userId, async () => {
    const list = await api.messages.list({
      q,
      labelIds,
      maxResults: options.maxResults ?? 50,
      pageToken: options.pageToken,
    });

    const ids = (list.messages ?? [])
      .map((m) => m.id)
      .filter((id): id is string => Boolean(id));

    // ROOT CAUSE of "(no subject)" on every row: Corsair forwards
    // metadataHeaders to Google comma-joined into ONE query param
    // ("metadataHeaders=From,To,Subject,Date"), but the Gmail API expects a
    // repeated parameter — Google then matches no header at all and returns
    // an empty payload.headers. FIX: omit metadataHeaders; format "metadata"
    // alone returns every header (still no body), so From/Subject/Date are
    // always present.
    const messages = await Promise.all(
      ids.map((id) => api.messages.get({ id, format: "metadata" }))
    );

    // Gmail lists messages newest-first; collapse to one row per thread so
    // the list reads like a thread list (drafts keep one row per draft).
    const seenThreads = new Set<string>();
    const items: EmailListItem[] = [];
    for (const message of messages) {
      const item = toListItem(message);
      if (!item.id) continue;
      const key = item.draft ? item.id : item.threadId;
      if (seenThreads.has(key)) {
        // Merge thread-level flags from older messages into the visible row.
        const row = items.find((r) => r.threadId === item.threadId);
        if (row) {
          row.unread = row.unread || item.unread;
          row.starred = row.starred || item.starred;
        }
        continue;
      }
      seenThreads.add(key);
      items.push(item);
    }

    return { items, nextPageToken: list.nextPageToken };
  });
}

export async function getThread(
  userId: string,
  threadId: string
): Promise<{ id: string; subject: string; messages: ThreadMessage[] }> {
  const api = await gmailApi(userId);

  return withAuthRetry(userId, async () => {
    const thread = await api.threads.get({ id: threadId, format: "full" });
    const messages = (thread.messages ?? []).map((message): ThreadMessage => {
      const id = message.id ?? "";
      const headers = message.payload?.headers;
      const bodies = {
        html: null as string | null,
        text: null as string | null,
        attachments: [] as EmailAttachment[],
      };
      walkParts(id, message.payload, bodies);
      const labels = message.labelIds ?? [];
      return {
        id,
        threadId: message.threadId ?? threadId,
        from: parseAddress(header(headers, "From")),
        to: parseAddressList(header(headers, "To")),
        cc: parseAddressList(header(headers, "Cc")),
        subject: header(headers, "Subject") ?? "(no subject)",
        date: messageDate(message),
        snippet: message.snippet ?? "",
        unread: labels.includes("UNREAD"),
        starred: labels.includes("STARRED"),
        html: bodies.html,
        text: bodies.text,
        attachments: bodies.attachments,
        rfcMessageId: header(headers, "Message-ID"),
        labelIds: labels,
      };
    });

    return {
      id: thread.id ?? threadId,
      subject: messages[0]?.subject ?? "(no subject)",
      messages,
    };
  });
}

export type ThreadAction =
  | "archive"
  | "unarchive"
  | "star"
  | "unstar"
  | "read"
  | "unread"
  | "trash";

export async function modifyThread(
  userId: string,
  threadId: string,
  action: ThreadAction
) {
  const api = await gmailApi(userId);
  return withAuthRetry(userId, async () => {
    if (action === "trash") return api.threads.trash({ id: threadId });
    const changes: Record<
      Exclude<ThreadAction, "trash">,
      { addLabelIds?: string[]; removeLabelIds?: string[] }
    > = {
      archive: { removeLabelIds: ["INBOX"] },
      unarchive: { addLabelIds: ["INBOX"] },
      star: { addLabelIds: ["STARRED"] },
      unstar: { removeLabelIds: ["STARRED"] },
      read: { removeLabelIds: ["UNREAD"] },
      unread: { addLabelIds: ["UNREAD"] },
    };
    return api.threads.modify({ id: threadId, ...changes[action] });
  });
}

export async function getInboxCounts(userId: string) {
  const api = await gmailApi(userId);
  return withAuthRetry(userId, async () => {
    const inbox = await api.labels.get({ id: "INBOX" });
    return { inboxUnread: inbox.threadsUnread ?? 0 };
  });
}

/** Encodes a header value as an RFC 2047 word when it isn't plain ASCII. */
function encodeHeader(value: string) {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function formatRecipient(address: EmailAddress) {
  if (!address.name || address.name === address.email) return address.email;
  return `${encodeHeader(address.name)} <${address.email}>`;
}

export type OutgoingEmail = {
  from: EmailAddress;
  to: EmailAddress[];
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
  subject: string;
  /** Sanitized HTML body; a text/plain alternative is derived from it. */
  html: string;
  text: string;
  /** Set for replies so Gmail threads the message correctly. */
  threadId?: string;
  inReplyTo?: string;
  references?: string;
};

/**
 * Builds an RFC 822 multipart/alternative message and sends it through the
 * user's Corsair Gmail credentials. Mirrors the raw-message approach the
 * agent already uses (see buildSystemPrompt), centralized for the UI.
 */
export async function sendEmail(userId: string, email: OutgoingEmail) {
  const boundary = `thread-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const headers = [
    `From: ${formatRecipient(email.from)}`,
    `To: ${email.to.map(formatRecipient).join(", ")}`,
    email.cc?.length ? `Cc: ${email.cc.map(formatRecipient).join(", ")}` : null,
    email.bcc?.length
      ? `Bcc: ${email.bcc.map(formatRecipient).join(", ")}`
      : null,
    `Subject: ${encodeHeader(email.subject)}`,
    email.inReplyTo ? `In-Reply-To: ${email.inReplyTo}` : null,
    email.references ? `References: ${email.references}` : null,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].filter(Boolean);

  const body = [
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(email.text, "utf8").toString("base64"),
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(email.html, "utf8").toString("base64"),
    `--${boundary}--`,
  ];

  const raw = Buffer.from(
    headers.join("\r\n") + "\r\n\r\n" + body.join("\r\n"),
    "utf8"
  ).toString("base64url");

  const api = await gmailApi(userId);
  return withAuthRetry(userId, () =>
    api.messages.send({ raw, threadId: email.threadId })
  );
}
