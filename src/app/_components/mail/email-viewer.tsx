"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { EmailAddress, ThreadMessage } from "~/server/mail/service";
import { api } from "~/trpc/react";
import { formatFileSize, formatFullDate } from "./format";
import { FORWARD_EVENT, REPLY_EVENT } from "./shortcuts";
import { useMail } from "./store";
import { useToast } from "./toast";
import { useThreadActions } from "./use-thread-actions";
import { AiWritingMenu } from "./ai-writing-menu";

export function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function textToHtml(text: string) {
  return `<div style="font-family:-apple-system,Segoe UI,sans-serif;font-size:14px;line-height:1.6;color:#211e19">${escapeHtml(
    text
  ).replace(/\n/g, "<br>")}</div>`;
}

function buildQuote(message: ThreadMessage) {
  const attribution = `On ${formatFullDate(message.date)}, ${escapeHtml(
    message.from.name
  )} &lt;${escapeHtml(message.from.email)}&gt; wrote:`;
  const original = message.html ?? textToHtml(message.text ?? message.snippet);
  return `<br><div style="color:#57524a;font-size:13px">${attribution}</div><blockquote style="margin:8px 0 0 0;padding-left:12px;border-left:2px solid #cfc9ba">${original}</blockquote>`;
}

function buildForwardDraft(last: ThreadMessage) {
  const meta = [
    "---------- Forwarded message ----------",
    `From: ${last.from.name} <${last.from.email}>`,
    `Date: ${formatFullDate(last.date)}`,
    `Subject: ${last.subject}`,
    `To: ${last.to.map((t) => t.email).join(", ")}`,
  ].join("\n");
  return {
    subject: last.subject.startsWith("Fwd:")
      ? last.subject
      : `Fwd: ${last.subject}`,
    body: `\n\n${meta}\n\n${last.text ?? last.snippet}`,
  };
}

export function EmailViewer() {
  const { selectedThreadId, selectThread, integrations, user, openCompose } =
    useMail();
  const { act } = useThreadActions();
  const utils = api.useUtils();
  const [replyMode, setReplyMode] = useState<"reply" | "replyAll" | null>(null);
  const markedRef = useRef<string | null>(null);

  const query = api.mail.thread.useQuery(
    { threadId: selectedThreadId ?? "" },
    { enabled: Boolean(selectedThreadId), staleTime: 60_000 }
  );

  // Opening a thread marks it read, like every fast email client.
  useEffect(() => {
    if (!query.data || !selectedThreadId || !integrations.gmailModify) return;
    if (markedRef.current === selectedThreadId) return;
    if (query.data.messages.some((m) => m.unread)) {
      markedRef.current = selectedThreadId;
      act(selectedThreadId, "read");
    }
  }, [query.data, selectedThreadId, integrations.gmailModify, act]);

  useEffect(() => setReplyMode(null), [selectedThreadId]);

  // r / f from the global keyboard handler.
  const dataRef = useRef(query.data);
  dataRef.current = query.data;
  useEffect(() => {
    const onReply = () => setReplyMode("reply");
    const onForward = () => {
      const messages = dataRef.current?.messages;
      const lastMessage = messages?.[messages.length - 1];
      if (lastMessage) openCompose(buildForwardDraft(lastMessage));
    };
    window.addEventListener(REPLY_EVENT, onReply);
    window.addEventListener(FORWARD_EVENT, onForward);
    return () => {
      window.removeEventListener(REPLY_EVENT, onReply);
      window.removeEventListener(FORWARD_EVENT, onForward);
    };
  }, [openCompose]);

  if (!selectedThreadId) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
        <svg viewBox="0 0 24 24" className="h-8 w-8 text-line-strong" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2Z" />
          <path d="m22 6-10 7L2 6" />
        </svg>
        <p className="text-sm text-ink-faint">Select a conversation</p>
        <p className="text-xs text-ink-faint">
          <Kbd>j</Kbd> / <Kbd>k</Kbd> to navigate · <Kbd>⌘K</Kbd> for commands
        </p>
      </div>
    );
  }

  if (query.isPending) return <ViewerSkeleton />;

  if (query.isError) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-error">Couldn&apos;t open this conversation.</p>
        <p className="mt-1 text-xs text-ink-faint">{query.error.message}</p>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="mt-3 rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium transition duration-150 hover:border-line-strong"
        >
          Try again
        </button>
      </div>
    );
  }

  const thread = query.data;
  const last = thread.messages[thread.messages.length - 1];
  const starred = thread.messages.some((m) => m.starred);
  const unread = thread.messages.some((m) => m.unread);

  function forward() {
    if (last) openCompose(buildForwardDraft(last));
  }

  return (
    <div className="flex h-full min-w-0 flex-col">
      {/* Action bar */}
      <div className="flex shrink-0 items-center gap-1 border-b border-line bg-surface px-4 py-2">
        <ViewerAction label="Close (esc)" onClick={() => selectThread(null)}>
          <path d="M18 6 6 18M6 6l12 12" />
        </ViewerAction>
        <div className="mx-1 h-4 w-px bg-line" />
        <ViewerAction label="Reply (r)" onClick={() => setReplyMode("reply")}>
          <path d="M9 17l-5-5 5-5M4 12h12a4 4 0 0 1 4 4v3" />
        </ViewerAction>
        <ViewerAction label="Reply all" onClick={() => setReplyMode("replyAll")}>
          <path d="M7 17l-5-5 5-5M12 17l-5-5 5-5M7 12h9a4 4 0 0 1 4 4v3" />
        </ViewerAction>
        <ViewerAction label="Forward (f)" onClick={forward}>
          <path d="m15 7 5 5-5 5M20 12H8a4 4 0 0 0-4 4v3" />
        </ViewerAction>
        <div className="mx-1 h-4 w-px bg-line" />
        <ViewerAction
          label="Archive (a)"
          onClick={() => act(selectedThreadId, "archive")}
        >
          <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" />
        </ViewerAction>
        <ViewerAction
          label={starred ? "Unstar (s)" : "Star (s)"}
          active={starred}
          onClick={() => act(selectedThreadId, starred ? "unstar" : "star")}
        >
          <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />
        </ViewerAction>
        <ViewerAction
          label={unread ? "Mark read (u)" : "Mark unread (u)"}
          onClick={() => {
            markedRef.current = selectedThreadId;
            act(selectedThreadId, unread ? "read" : "unread");
          }}
        >
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2Z" />
          <path d="m22 6-10 7L2 6" />
        </ViewerAction>
        <ViewerAction
          label="Delete (#)"
          danger
          onClick={() => act(selectedThreadId, "trash")}
        >
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
        </ViewerAction>
      </div>

      {/* Thread */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-5">
          <h1 className="font-serif text-xl leading-snug tracking-tight text-ink">
            {thread.subject}
          </h1>
          <div className="mt-4 space-y-3">
            {thread.messages.map((message, i) => (
              <MessageCard
                key={message.id}
                message={message}
                defaultOpen={i === thread.messages.length - 1}
              />
            ))}
          </div>

          {replyMode && last && (
            <ReplyBox
              mode={replyMode}
              thread={thread}
              last={last}
              me={user}
              onClose={() => setReplyMode(null)}
              onSent={() => {
                setReplyMode(null);
                void utils.mail.thread.invalidate({ threadId: thread.id });
                void utils.mail.list.invalidate();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ViewerAction({
  label,
  onClick,
  children,
  active,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`rounded-md p-1.5 transition duration-100 ${
        danger
          ? "text-ink-faint hover:bg-error-tint hover:text-error"
          : active
            ? "text-clay hover:bg-hover"
            : "text-ink-faint hover:bg-hover hover:text-ink"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {children}
      </svg>
    </button>
  );
}

function MessageCard({
  message,
  defaultOpen,
}: {
  message: ThreadMessage;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => setOpen(defaultOpen), [defaultOpen, message.id]);

  return (
    <div className="rounded-xl border border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-sm text-paper italic">
          {(message.from.name || message.from.email).charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-sm font-medium text-ink">
              {message.from.name || message.from.email}
            </span>
            <span className="hidden truncate text-xs text-ink-faint sm:inline">
              {message.from.email}
            </span>
          </span>
          {open ? (
            <span className="block truncate text-xs text-ink-faint">
              to {message.to.map((t) => t.name || t.email).join(", ")}
              {message.cc.length > 0 &&
                ` · cc ${message.cc.map((c) => c.name || c.email).join(", ")}`}
            </span>
          ) : (
            <span className="block truncate text-xs text-ink-faint">
              {message.snippet}
            </span>
          )}
        </span>
        <span className="shrink-0 text-xs tabular-nums text-ink-faint">
          {formatFullDate(message.date)}
        </span>
      </button>

      {open && (
        <div className="border-t border-line px-4 py-4">
          {message.html ? (
            <HtmlBody html={message.html} />
          ) : (
            <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">
              {message.text ?? message.snippet}
            </pre>
          )}

          {message.attachments.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
              {message.attachments.map((a) => (
                <a
                  key={a.attachmentId}
                  href={`/api/mail/attachment?messageId=${encodeURIComponent(a.messageId)}&attachmentId=${encodeURIComponent(a.attachmentId)}&filename=${encodeURIComponent(a.filename)}&mimeType=${encodeURIComponent(a.mimeType)}`}
                  download={a.filename}
                  className="flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink transition duration-150 hover:border-line-strong"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                  </svg>
                  <span className="max-w-40 truncate font-medium">
                    {a.filename}
                  </span>
                  <span className="text-ink-faint">{formatFileSize(a.size)}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Email HTML rendered in a sandboxed iframe: no scripts can run
 * (sandbox omits allow-scripts) and styles can't leak into the app.
 * allow-same-origin is required only so the height can be measured.
 *
 * The document keeps an explicit white background in BOTH themes: email
 * HTML is authored against light backgrounds (text colors are often set
 * without a background), so in dark mode it renders as a white content
 * sheet — the same honest treatment mature clients use — instead of
 * risking dark-on-dark text.
 */
function HtmlBody({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(120);

  const doc = useMemo(
    () =>
      `<!doctype html><html><head><base target="_blank"><style>
        :root{color-scheme:light}
        body{margin:0;padding:2px;background:#ffffff;font-family:-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.6;color:#211e19;word-break:break-word}
        img{max-width:100%;height:auto}
        a{color:#1f4d3a}
        blockquote{margin:8px 0;padding-left:12px;border-left:2px solid #cfc9ba;color:#57524a}
      </style></head><body>${html}</body></html>`,
    [html]
  );

  function measure() {
    const body = ref.current?.contentDocument?.body;
    if (body) setHeight(Math.min(Math.max(body.scrollHeight + 8, 40), 10_000));
  }

  useEffect(() => {
    // Images load after the document does; re-measure as they settle.
    const timers = [250, 1000, 2500].map((ms) => setTimeout(measure, ms));
    return () => timers.forEach(clearTimeout);
  }, [doc]);

  return (
    <iframe
      ref={ref}
      title="Email content"
      sandbox="allow-same-origin allow-popups"
      srcDoc={doc}
      onLoad={measure}
      style={{ height }}
      className="w-full rounded-md border-0 bg-white"
    />
  );
}

function ReplyBox({
  mode,
  thread,
  last,
  me,
  onClose,
  onSent,
}: {
  mode: "reply" | "replyAll";
  thread: { id: string; subject: string };
  last: ThreadMessage;
  me: { name: string; email: string };
  onClose: () => void;
  onSent: () => void;
}) {
  const [body, setBody] = useState("");
  const { toast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => textareaRef.current?.focus(), []);

  const recipients = useMemo(() => {
    const to: EmailAddress[] = [last.from];
    const cc: EmailAddress[] = [];
    if (mode === "replyAll") {
      const seen = new Set([last.from.email, me.email]);
      for (const addr of [...last.to, ...last.cc]) {
        if (!seen.has(addr.email)) {
          seen.add(addr.email);
          cc.push(addr);
        }
      }
    }
    return { to, cc };
  }, [mode, last, me.email]);

  const send = api.mail.send.useMutation({
    onSuccess: () => {
      toast("Reply sent", `To ${recipients.to.map((t) => t.email).join(", ")}`);
      onSent();
    },
    onError: (error) => toast("Couldn't send reply", error.message),
  });

  function submit() {
    if (!body.trim() || send.isPending) return;
    const subject = thread.subject.startsWith("Re:")
      ? thread.subject
      : `Re: ${thread.subject}`;
    send.mutate({
      to: recipients.to,
      cc: recipients.cc,
      bcc: [],
      subject,
      text: body,
      html: textToHtml(body) + buildQuote(last),
      threadId: thread.id,
      inReplyTo: last.rfcMessageId ?? undefined,
      references: last.rfcMessageId ?? undefined,
    });
  }

  return (
    <div className="mt-3 rounded-xl border border-line-strong bg-surface shadow-[0_2px_8px_rgba(33,30,25,0.06)]">
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <p className="truncate text-xs text-ink-soft">
          {mode === "replyAll" ? "Reply all" : "Reply"} to{" "}
          <span className="font-medium text-ink">
            {[...recipients.to, ...recipients.cc]
              .map((r) => r.name || r.email)
              .join(", ")}
          </span>
        </p>
        <button
          type="button"
          aria-label="Discard reply"
          onClick={onClose}
          className="rounded p-1 text-ink-faint hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <textarea
        ref={textareaRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          e.stopPropagation();
        }}
        rows={6}
        placeholder={`Reply to ${last.from.name || last.from.email}…`}
        className="w-full resize-y bg-transparent px-4 py-3 text-sm text-ink placeholder-ink-faint outline-none"
      />
      <div className="flex items-center justify-between border-t border-line px-3 py-2">
        <AiWritingMenu
          text={body}
          subject={thread.subject}
          onResult={setBody}
        />
        <button
          type="button"
          onClick={submit}
          disabled={!body.trim() || send.isPending}
          className="rounded-lg bg-accent px-4 py-1.5 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep disabled:opacity-50"
        >
          {send.isPending ? "Sending…" : "Send"}
          <span className="ml-2 text-xs text-paper/60">⌘↵</span>
        </button>
      </div>
    </div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-line bg-paper-deep px-1 py-px font-sans text-[10px] text-ink-soft">
      {children}
    </kbd>
  );
}

function ViewerSkeleton() {
  return (
    <div aria-hidden className="animate-pulse px-6 py-6">
      <div className="h-6 w-2/3 rounded bg-paper-deep" />
      <div className="mt-6 rounded-xl border border-line p-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-paper-deep" />
          <div className="h-3 w-40 rounded bg-paper-deep" />
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-3 w-full rounded bg-paper-deep" />
          <div className="h-3 w-5/6 rounded bg-paper-deep" />
          <div className="h-3 w-2/3 rounded bg-paper-deep" />
        </div>
      </div>
    </div>
  );
}
