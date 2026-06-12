"use client";

import { useEffect } from "react";

import { NotificationsBell } from "~/app/_components/chat/notifications-bell";
import { OPEN_THREAD_KEY } from "~/app/_components/focus/focus-timeline";
import { ThemeToggle } from "~/app/_components/theme-toggle";
import { CopilotPanel } from "./copilot";
import { EmailList } from "./email-list";
import { EmailViewer } from "./email-viewer";
import { MAIL_SECTIONS } from "./folders";
import { SearchBar } from "./search-bar";
import { useMail } from "./store";

/**
 * The three-pane inbox: list | viewer | copilot. Below lg the viewer
 * replaces the list when a thread is open (esc goes back); the copilot
 * overlays from the right edge.
 */
export function InboxWorkspace() {
  const { folder, selectedThreadId, selectThread, copilotOpen, setCopilotOpen } =
    useMail();
  const title = MAIL_SECTIONS.find((s) => s.id === folder)?.label ?? "Inbox";

  // The focus timeline hands off a thread to open via sessionStorage.
  useEffect(() => {
    const threadId = sessionStorage.getItem(OPEN_THREAD_KEY);
    if (threadId) {
      sessionStorage.removeItem(OPEN_THREAD_KEY);
      selectThread(threadId);
    }
  }, [selectThread]);

  return (
    <>
      <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-4 py-2.5">
        <h1 className="hidden w-24 shrink-0 font-serif text-base text-ink sm:block">
          {title}
        </h1>
        <SearchBar />
        <ThemeToggle />
        <NotificationsBell subscribe={false} />
        <button
          type="button"
          aria-label={copilotOpen ? "Close AI copilot" : "Open AI copilot"}
          aria-pressed={copilotOpen}
          onClick={() => setCopilotOpen((open) => !open)}
          className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition duration-150 ${
            copilotOpen
              ? "border-accent/40 bg-accent-tint text-accent"
              : "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink"
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
          </svg>
          Copilot
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Email list */}
        <section
          aria-label="Conversations"
          className={`w-full border-r border-line bg-surface lg:block lg:w-[26rem] lg:shrink-0 ${
            selectedThreadId ? "hidden" : "block"
          }`}
        >
          <EmailList />
        </section>

        {/* Viewer */}
        <section
          aria-label="Conversation"
          className={`min-w-0 flex-1 bg-paper lg:block ${
            selectedThreadId ? "block" : "hidden"
          }`}
        >
          <EmailViewer />
        </section>

        {/* Copilot */}
        {copilotOpen && (
          <section
            aria-label="AI copilot"
            className="fixed inset-y-0 right-0 z-30 w-full max-w-sm border-l border-line shadow-[-8px_0_24px_rgba(33,30,25,0.08)] xl:static xl:z-auto xl:w-96 xl:shrink-0 xl:shadow-none"
          >
            <CopilotPanel />
          </section>
        )}
      </div>
    </>
  );
}
