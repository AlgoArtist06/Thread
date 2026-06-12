"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Kbd } from "./email-viewer";
import { MAIL_SECTIONS, sectionHref, VIEW_SECTIONS } from "./folders";
import { useMail } from "./store";
import { useThreadActions } from "./use-thread-actions";

type Command = {
  id: string;
  label: string;
  hint?: string;
  section: "Actions" | "Go to" | "Search" | "Ask AI";
  keywords?: string;
  run: () => void;
};

/**
 * Global ⌘K palette: deterministic commands (navigation, mail actions,
 * search) with an "ask the agent" fallback, so natural language like
 * "create meeting Friday 3pm" lands in the existing AI infrastructure.
 */
export function CommandPalette() {
  const router = useRouter();
  const {
    paletteOpen,
    setPaletteOpen,
    openCompose,
    selectedThreadId,
    setSearch,
    setCopilotOpen,
    askCopilot,
    assistantEnabled,
    searchInputRef,
  } = useMail();
  const { act } = useThreadActions();

  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (paletteOpen) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [paletteOpen]);

  const commands = useMemo<Command[]>(() => {
    const close = (fn: () => void) => () => {
      setPaletteOpen(false);
      fn();
    };

    const list: Command[] = [
      {
        id: "compose",
        label: "Compose new email",
        hint: "c",
        section: "Actions",
        keywords: "write email new message send",
        run: close(() => openCompose()),
      },
      {
        id: "copilot",
        label: "Toggle AI copilot",
        section: "Actions",
        keywords: "assistant ai panel chat",
        run: close(() => setCopilotOpen((v: boolean) => !v)),
      },
    ];

    if (selectedThreadId) {
      list.push(
        {
          id: "archive",
          label: "Archive conversation",
          hint: "a",
          section: "Actions",
          run: close(() => act(selectedThreadId, "archive")),
        },
        {
          id: "star",
          label: "Star conversation",
          hint: "s",
          section: "Actions",
          run: close(() => act(selectedThreadId, "star")),
        },
        {
          id: "unread",
          label: "Mark unread",
          hint: "u",
          section: "Actions",
          run: close(() => act(selectedThreadId, "unread")),
        },
        {
          id: "trash",
          label: "Delete conversation",
          section: "Actions",
          run: close(() => act(selectedThreadId, "trash")),
        }
      );
    }

    for (const section of MAIL_SECTIONS) {
      list.push({
        id: `go-${section.id}`,
        label: `Go to ${section.label}`,
        section: "Go to",
        keywords: `show open ${section.id} emails`,
        run: close(() => router.push(sectionHref(section.id))),
      });
    }
    for (const view of VIEW_SECTIONS) {
      list.push({
        id: `go-${view.id}`,
        label: `Go to ${view.label}`,
        section: "Go to",
        keywords: `show open ${view.id}`,
        run: close(() => router.push(view.href)),
      });
    }
    list.push({
      id: "go-chat",
      label: "Go to Assistant",
      section: "Go to",
      // Integrations now live in the assistant header, so route those
      // searches here too.
      keywords: "chat ai thread agent integrations connect settings",
      run: close(() => router.push("/chat")),
    });
    return list;
  }, [
    selectedThreadId,
    act,
    openCompose,
    router,
    setCopilotOpen,
    setPaletteOpen,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? commands.filter((c) =>
          `${c.label} ${c.keywords ?? ""}`.toLowerCase().includes(q)
        )
      : commands;

    const dynamic: Command[] = [];
    if (q) {
      dynamic.push({
        id: "search",
        label: `Search mail for "${query.trim()}"`,
        hint: "/",
        section: "Search",
        run: () => {
          setPaletteOpen(false);
          router.push("/inbox");
          setSearch(query.trim());
          setTimeout(() => searchInputRef.current?.focus(), 100);
        },
      });
      if (assistantEnabled) {
        dynamic.push({
          id: "ask",
          label: `Ask Thread: "${query.trim()}"`,
          section: "Ask AI",
          run: () => {
            setPaletteOpen(false);
            router.push("/inbox");
            askCopilot(query.trim());
          },
        });
      }
    }
    return [...matches, ...dynamic];
  }, [
    query,
    commands,
    assistantEnabled,
    askCopilot,
    router,
    setPaletteOpen,
    setSearch,
    searchInputRef,
  ]);

  useEffect(() => setIndex(0), [query]);

  if (!paletteOpen) return null;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      filtered[index]?.run();
    } else if (e.key === "Escape") {
      setPaletteOpen(false);
    }
    e.stopPropagation();
  }

  let lastSection: string | null = null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[18vh]">
      <button
        type="button"
        aria-label="Close command palette"
        onClick={() => setPaletteOpen(false)}
        className="absolute inset-0 cursor-default bg-black/30"
      />
      <div
        role="dialog"
        aria-label="Command palette"
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_16px_64px_rgba(33,30,25,0.24)]"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, search, or ask anything…"
            className="flex-1 bg-transparent py-3.5 text-sm text-ink placeholder-ink-faint outline-none"
          />
          <Kbd>esc</Kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {filtered.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-ink-faint">
              No matching commands.
            </p>
          )}
          {filtered.map((command, i) => {
            const showHeader = command.section !== lastSection;
            lastSection = command.section;
            return (
              <div key={command.id}>
                {showHeader && (
                  <p className="px-4 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-ink-faint uppercase">
                    {command.section}
                  </p>
                )}
                <button
                  type="button"
                  onClick={command.run}
                  onMouseEnter={() => setIndex(i)}
                  className={`flex w-full items-center justify-between px-4 py-2 text-left text-sm transition-colors duration-75 ${
                    i === index ? "bg-accent-tint text-ink" : "text-ink-soft"
                  }`}
                >
                  <span className="truncate">{command.label}</span>
                  {command.hint && <Kbd>{command.hint}</Kbd>}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3 border-t border-line bg-paper-deep px-4 py-2 text-[11px] text-ink-faint">
          <span>
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> navigate
          </span>
          <span>
            <Kbd>↵</Kbd> select
          </span>
        </div>
      </div>
    </div>
  );
}
