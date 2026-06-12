"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { api } from "~/trpc/react";
import { AiWritingMenu } from "./ai-writing-menu";
import { textToHtml } from "./email-viewer";
import { useMail } from "./store";
import { useToast } from "./toast";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseRecipients(value: string) {
  return value
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((email) => ({ name: "", email }));
}

function invalidRecipients(value: string) {
  return parseRecipients(value).filter((r) => !EMAIL_RE.test(r.email));
}

/**
 * Docked compose card, mounted globally by the app shell so ⌘K / "c" can
 * open it from any page. Body is written as plain text (the Superhuman
 * model) and sent as multipart text+HTML.
 */
export function ComposeModal() {
  const { compose, closeCompose, integrations } = useMail();
  const { toast } = useToast();
  const utils = api.useUtils();

  const [draft, setDraft] = useState(compose);
  const [showCcBcc, setShowCcBcc] = useState(false);
  const toRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(compose);
    setShowCcBcc(Boolean(compose && (compose.cc || compose.bcc)));
    if (compose) setTimeout(() => toRef.current?.focus(), 50);
  }, [compose]);

  const send = api.mail.send.useMutation({
    onSuccess: () => {
      toast("Email sent", draft ? `To ${draft.to}` : undefined);
      closeCompose();
      void utils.mail.list.invalidate();
    },
    onError: (error) => toast("Couldn't send email", error.message),
  });

  const problems = useMemo(() => {
    if (!draft) return [];
    const list: string[] = [];
    if (parseRecipients(draft.to).length === 0)
      list.push("Add at least one recipient.");
    for (const field of ["to", "cc", "bcc"] as const) {
      const bad = invalidRecipients(draft[field]);
      if (bad.length > 0)
        list.push(`Invalid ${field}: ${bad.map((b) => b.email).join(", ")}`);
    }
    if (!draft.body.trim()) list.push("Write a message.");
    return list;
  }, [draft]);

  if (!draft) return null;

  const update = (patch: Partial<typeof draft>) =>
    setDraft((d) => (d ? { ...d, ...patch } : d));

  function submit() {
    if (!draft || problems.length > 0 || send.isPending) return;
    send.mutate({
      to: parseRecipients(draft.to),
      cc: parseRecipients(draft.cc),
      bcc: parseRecipients(draft.bcc),
      subject: draft.subject || "(no subject)",
      text: draft.body,
      html: textToHtml(draft.body) + (draft.quoteHtml ?? ""),
      threadId: draft.threadId,
      inReplyTo: draft.inReplyTo,
      references: draft.references,
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center p-4 sm:justify-end">
      <button
        type="button"
        aria-label="Close compose"
        onClick={closeCompose}
        className="absolute inset-0 cursor-default bg-black/30"
      />
      <div
        role="dialog"
        aria-label="Compose email"
        className="relative flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_12px_48px_rgba(33,30,25,0.18)]"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          if (e.key === "Escape") closeCompose();
          e.stopPropagation();
        }}
      >
        <div className="flex items-center justify-between border-b border-line bg-paper-deep px-4 py-2.5">
          <p className="text-sm font-medium text-ink">
            {draft.subject ? draft.subject : "New message"}
          </p>
          <button
            type="button"
            aria-label="Discard draft"
            onClick={closeCompose}
            className="rounded p-1 text-ink-faint transition duration-100 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Field label="To">
            <input
              ref={toRef}
              value={draft.to}
              onChange={(e) => update({ to: e.target.value })}
              placeholder="recipient@example.com"
              className="flex-1 bg-transparent text-sm text-ink placeholder-ink-faint outline-none"
            />
            {!showCcBcc && (
              <button
                type="button"
                onClick={() => setShowCcBcc(true)}
                className="text-xs text-ink-faint transition duration-100 hover:text-ink"
              >
                Cc/Bcc
              </button>
            )}
          </Field>
          {showCcBcc && (
            <>
              <Field label="Cc">
                <input
                  value={draft.cc}
                  onChange={(e) => update({ cc: e.target.value })}
                  className="flex-1 bg-transparent text-sm text-ink outline-none"
                />
              </Field>
              <Field label="Bcc">
                <input
                  value={draft.bcc}
                  onChange={(e) => update({ bcc: e.target.value })}
                  className="flex-1 bg-transparent text-sm text-ink outline-none"
                />
              </Field>
            </>
          )}
          <Field label="Subject">
            <input
              value={draft.subject}
              onChange={(e) => update({ subject: e.target.value })}
              placeholder="Subject"
              className="flex-1 bg-transparent text-sm font-medium text-ink placeholder-ink-faint outline-none"
            />
          </Field>

          <textarea
            value={draft.body}
            onChange={(e) => update({ body: e.target.value })}
            placeholder="Write your email…"
            rows={12}
            className="min-h-48 flex-1 resize-none bg-transparent px-4 py-3 text-sm leading-relaxed text-ink placeholder-ink-faint outline-none"
          />
          {draft.quoteHtml && (
            <p className="border-t border-line px-4 py-2 text-xs text-ink-faint">
              The original message will be quoted below your reply.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-2.5">
          <AiWritingMenu
            text={draft.body}
            subject={draft.subject}
            onResult={(body) => update({ body })}
          />
          <div className="flex items-center gap-3">
            {problems.length > 0 && draft.body.trim() && (
              <span className="hidden max-w-56 truncate text-xs text-clay sm:block">
                {problems[0]}
              </span>
            )}
            {!integrations.gmailSend && (
              <span className="text-xs text-clay">
                Sending requires the Gmail send permission.
              </span>
            )}
            <button
              type="button"
              onClick={submit}
              disabled={
                problems.length > 0 || send.isPending || !integrations.gmailSend
              }
              className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep disabled:opacity-50"
            >
              {send.isPending ? "Sending…" : "Send"}
              <span className="ml-2 text-xs text-paper/60">⌘↵</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-3 border-b border-line px-4 py-2">
      <span className="w-12 shrink-0 text-xs font-medium tracking-wide text-ink-faint uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}
