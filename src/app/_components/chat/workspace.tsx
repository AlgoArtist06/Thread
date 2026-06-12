"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";

import { IntegrationConnect } from "~/app/_components/auth/integration-connect";
import { ThemeToggle } from "~/app/_components/theme-toggle";
import type { Integration, IntegrationStatus } from "~/server/integrations";
import { api } from "~/trpc/react";
import { HomeOverview } from "./home-overview";
import { ChatMessage, TypingIndicator } from "./message-parts";
import { NotificationsBell } from "./notifications-bell";
import { ChatSidebar } from "./sidebar";

export function ChatWorkspace({
  conversationId,
  initialMessages,
  isNew,
  assistantEnabled,
  integrations,
  googleEnabled,
  googleScopes,
  oauthError,
  user,
}: {
  conversationId: string;
  initialMessages: UIMessage[];
  isNew: boolean;
  assistantEnabled: boolean;
  integrations: IntegrationStatus;
  googleEnabled: boolean;
  googleScopes: Record<Integration, readonly string[]>;
  oauthError?: string;
  user: { name: string; email: string };
}) {
  const utils = api.useUtils();
  const announcedRef = useRef(!isNew);

  const { messages, sendMessage, status, error, regenerate, stop } = useChat({
    id: conversationId,
    messages: initialMessages,
    transport: new DefaultChatTransport({ api: "/api/chat" }),
    onFinish: () => {
      void utils.chat.list.invalidate();
      if (!announcedRef.current) {
        window.history.replaceState({}, "", `/chat/${conversationId}`);
        announcedRef.current = true;
      }
    },
  });

  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy || !assistantEnabled) return;
    void sendMessage({ text: trimmed });
    setInput("");
  }

  return (
    <div className="flex h-screen bg-paper text-ink">
      <ChatSidebar user={user} />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 border-b border-line bg-surface px-5 py-2">
          <IntegrationConnect
            googleEnabled={googleEnabled}
            status={integrations}
            scopes={googleScopes}
          />
          <ThemeToggle />
          <NotificationsBell />
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full max-w-3xl flex-col px-5 py-5">
            {oauthError && (
              <div className="mb-4 rounded-lg border border-error/25 bg-error-tint px-3 py-2 text-sm text-error">
                Google connection failed ({oauthError.replaceAll("_", " ")}).
                Please try again.
              </div>
            )}
            {!assistantEnabled && (
              <div className="mb-4 rounded-lg border border-clay/25 bg-clay-tint px-3 py-2 text-sm text-clay">
                The assistant isn&apos;t configured yet. Add{" "}
                <code className="font-medium">
                  GOOGLE_GENERATIVE_AI_API_KEY
                </code>{" "}
                (free key from aistudio.google.com/apikey) to .env and restart
                the server.
              </div>
            )}

            {messages.length === 0 ? (
              <HomeOverview
                user={user}
                integrations={integrations}
                assistantEnabled={assistantEnabled}
                onAsk={submit}
              />
            ) : (
              <div className="space-y-4">
                {messages.map((m) => (
                  <ChatMessage key={m.id} message={m} />
                ))}
                {status === "submitted" && <TypingIndicator />}
                {error && (
                  <div className="flex items-center justify-between rounded-lg border border-error/25 bg-error-tint px-3 py-2 text-sm text-error">
                    <span>
                      Something went wrong: {error.message || "request failed"}
                    </span>
                    <button
                      type="button"
                      onClick={() => regenerate()}
                      className="ml-4 shrink-0 rounded-lg border border-error/30 px-3 py-1 text-xs font-medium transition duration-150 hover:bg-error hover:text-paper"
                    >
                      Try again
                    </button>
                  </div>
                )}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Command bar: one flat bordered row, no nesting, no caption. */}
        <div className="border-t border-line bg-surface px-5 py-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(input);
            }}
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-lg border border-line bg-paper px-2.5 transition duration-150 focus-within:border-accent"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m9 18 6-6-6-6" />
            </svg>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(input);
                }
              }}
              rows={Math.min(4, Math.max(1, input.split("\n").length))}
              placeholder={
                assistantEnabled
                  ? "Ask about your email or calendar…"
                  : "Assistant not configured"
              }
              disabled={!assistantEnabled}
              className="max-h-32 flex-1 resize-none bg-transparent py-2 text-sm text-ink placeholder-ink-faint outline-none disabled:opacity-50"
            />
            {busy ? (
              <button
                type="button"
                onClick={() => stop()}
                aria-label="Stop"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-ink text-paper transition duration-150 hover:bg-ink-soft"
              >
                <span className="h-2 w-2 rounded-[1px] bg-paper" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() || !assistantEnabled}
                aria-label="Send"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent text-paper transition duration-150 hover:bg-accent-deep disabled:opacity-40"
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M8 13V3M4 7l4-4 4 4" />
                </svg>
              </button>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
