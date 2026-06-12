"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";

import {
  ChatMessage,
  TypingIndicator,
} from "~/app/_components/chat/message-parts";
import { useMail } from "./store";

const quickActions = [
  "Summarize this email",
  "Draft a reply",
  "Extract action items",
  "Schedule a meeting about this",
  "Find related emails",
];

/**
 * Contextual AI side panel. Talks to the existing /api/chat agent — the
 * selected thread id rides along in the request body, so "summarize this"
 * works without the agent searching Gmail. Conversations persist into the
 * regular chat history.
 */
export function CopilotPanel() {
  const {
    selectedThreadId,
    setCopilotOpen,
    assistantEnabled,
    consumeCopilotPrompt,
    copilotPrompt,
  } = useMail();
  const [conversationId, setConversationId] = useState(() =>
    crypto.randomUUID()
  );
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  // Capture the context at send time, not render time.
  const threadRef = useRef(selectedThreadId);
  threadRef.current = selectedThreadId;

  const { messages, sendMessage, status, setMessages, stop } = useChat({
    id: conversationId,
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const busy = status === "submitted" || status === "streaming";

  function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy || !assistantEnabled) return;
    void sendMessage(
      { text: trimmed },
      {
        body: threadRef.current
          ? { context: { type: "email", threadId: threadRef.current } }
          : {},
      }
    );
    setInput("");
  }

  // Command palette "Ask Thread" lands here.
  useEffect(() => {
    if (copilotPrompt) {
      const prompt = consumeCopilotPrompt();
      if (prompt) ask(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copilotPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  return (
    <aside className="flex h-full w-full flex-col bg-surface">
      <header className="flex shrink-0 items-center justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent font-serif text-[10px] text-paper italic">
            t
          </span>
          <span className="text-sm font-medium text-ink">Copilot</span>
          {selectedThreadId && (
            <span className="rounded-full border border-line bg-paper-deep px-2 py-0.5 text-[10px] font-medium text-ink-soft">
              sees this email
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="New conversation"
            aria-label="New conversation"
            onClick={() => {
              void stop();
              setMessages([]);
              setConversationId(crypto.randomUUID());
            }}
            className="rounded p-1 text-ink-faint transition duration-100 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Close copilot"
            onClick={() => setCopilotOpen(false)}
            className="rounded p-1 text-ink-faint transition duration-100 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center gap-2">
            <p className="text-sm text-ink-soft">
              {selectedThreadId
                ? "Ask anything about the open email."
                : "Select an email, or ask about your inbox and calendar."}
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              {quickActions.map((action) => (
                <button
                  key={action}
                  type="button"
                  disabled={!assistantEnabled || busy}
                  onClick={() => ask(action)}
                  className="rounded-lg border border-line bg-paper px-3 py-2 text-left text-xs text-ink-soft transition duration-150 hover:border-line-strong hover:text-ink disabled:opacity-50"
                >
                  {action}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => (
              <ChatMessage key={m.id} message={m} />
            ))}
            {status === "submitted" && <TypingIndicator />}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="shrink-0 border-t border-line px-2.5 py-2"
      >
        <div className="flex items-center gap-2 rounded-lg border border-line bg-paper px-2 transition duration-150 focus-within:border-accent">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(input);
              }
              e.stopPropagation();
            }}
            rows={1}
            placeholder={
              assistantEnabled ? "Ask the copilot…" : "Assistant not configured"
            }
            disabled={!assistantEnabled}
            className="max-h-28 flex-1 resize-none bg-transparent px-1 py-1.5 text-sm text-ink placeholder-ink-faint outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || busy || !assistantEnabled}
            aria-label="Send"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent text-paper transition duration-150 hover:bg-accent-deep disabled:opacity-40"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M8 13V3M4 7l4-4 4 4" />
            </svg>
          </button>
        </div>
      </form>
    </aside>
  );
}
