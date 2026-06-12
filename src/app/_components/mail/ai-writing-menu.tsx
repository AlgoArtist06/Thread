"use client";

import { useEffect, useRef, useState } from "react";

import type { WritingAction } from "~/server/api/routers/ai";
import { api } from "~/trpc/react";
import { useMail } from "./store";
import { useToast } from "./toast";

const actions: Array<{ id: WritingAction; label: string }> = [
  { id: "improve", label: "Improve writing" },
  { id: "professional", label: "Make professional" },
  { id: "friendly", label: "Make friendly" },
  { id: "concise", label: "Make concise" },
  { id: "expand", label: "Expand" },
  { id: "grammar", label: "Fix grammar" },
];

/** "✦ AI" dropdown that rewrites the draft text in place. */
export function AiWritingMenu({
  text,
  subject,
  onResult,
}: {
  text: string;
  subject?: string;
  onResult: (text: string) => void;
}) {
  const { assistantEnabled } = useMail();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState<WritingAction | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const transform = api.ai.transform.useMutation({
    onSuccess: (result) => onResult(result.text),
    onError: (error) => toast("AI edit failed", error.message),
    onSettled: () => setRunning(null),
  });

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  if (!assistantEnabled) return <span />;

  const disabled = !text.trim() || transform.isPending;

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-soft transition duration-150 hover:border-line-strong hover:text-ink disabled:opacity-40"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
        </svg>
        {running
          ? `${actions.find((a) => a.id === running)?.label}…`
          : "AI edit"}
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-30 mb-1 w-48 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-[0_4px_16px_rgba(33,30,25,0.12)]">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => {
                setOpen(false);
                setRunning(action.id);
                transform.mutate({ action: action.id, text, subject });
              }}
              className="block w-full px-3 py-1.5 text-left text-sm text-ink transition duration-100 hover:bg-hover"
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
