"use client";

import { useEffect, useState } from "react";

import { api } from "~/trpc/react";
import { Kbd } from "./email-viewer";
import { useMail } from "./store";
import { useThreadActions } from "./use-thread-actions";

/** Events the viewer listens for, so r/f work from the global handler. */
export const REPLY_EVENT = "thread:reply";
export const FORWARD_EVENT = "thread:forward";

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * Superhuman-style global shortcuts. Mounted once by the app shell;
 * single-key bindings are suppressed while typing or while a modal is open.
 *
 * j/k next/prev · r reply · f forward · a archive · s star · u unread ·
 * # delete · c compose · / search · ⌘k palette · ? help · esc close
 */
export function KeyboardShortcuts() {
  const {
    threadIds,
    selectedThreadId,
    selectThread,
    compose,
    openCompose,
    closeCompose,
    paletteOpen,
    setPaletteOpen,
    copilotOpen,
    setCopilotOpen,
    folder,
    search,
    searchInputRef,
  } = useMail();
  const { act } = useThreadActions();
  const utils = api.useUtils();
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // The palette shortcut works everywhere, even while typing.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "Escape") {
        if (helpOpen) setHelpOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        else if (compose) closeCompose();
        else if (copilotOpen) setCopilotOpen(false);
        else if (selectedThreadId) selectThread(null);
        return;
      }

      if (isTyping(e.target) || paletteOpen || compose || helpOpen) return;

      const move = (delta: number) => {
        if (threadIds.length === 0) return;
        const index = selectedThreadId
          ? threadIds.indexOf(selectedThreadId)
          : -1;
        const next =
          index === -1
            ? delta > 0
              ? 0
              : threadIds.length - 1
            : Math.min(Math.max(index + delta, 0), threadIds.length - 1);
        selectThread(threadIds[next] ?? null);
      };

      const starred = () => {
        const data = utils.mail.list.getInfiniteData({
          folder,
          search: search || undefined,
        });
        return data?.pages
          .flatMap((page) => page.items)
          .find((item) => item.threadId === selectedThreadId)?.starred;
      };

      switch (e.key) {
        case "j":
          e.preventDefault();
          move(1);
          break;
        case "k":
          e.preventDefault();
          move(-1);
          break;
        case "c":
          e.preventDefault();
          openCompose();
          break;
        case "/":
          e.preventDefault();
          searchInputRef.current?.focus();
          break;
        case "?":
          e.preventDefault();
          setHelpOpen(true);
          break;
        case "r":
          if (selectedThreadId) {
            e.preventDefault();
            window.dispatchEvent(new CustomEvent(REPLY_EVENT));
          }
          break;
        case "f":
          if (selectedThreadId) {
            e.preventDefault();
            window.dispatchEvent(new CustomEvent(FORWARD_EVENT));
          }
          break;
        case "a":
        case "e":
          if (selectedThreadId) {
            e.preventDefault();
            act(selectedThreadId, "archive");
          }
          break;
        case "s":
          if (selectedThreadId) {
            e.preventDefault();
            act(selectedThreadId, starred() ? "unstar" : "star");
          }
          break;
        case "u":
          if (selectedThreadId) {
            e.preventDefault();
            act(selectedThreadId, "unread");
          }
          break;
        case "#":
          if (selectedThreadId) {
            e.preventDefault();
            act(selectedThreadId, "trash");
          }
          break;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    threadIds,
    selectedThreadId,
    selectThread,
    compose,
    openCompose,
    closeCompose,
    paletteOpen,
    setPaletteOpen,
    copilotOpen,
    setCopilotOpen,
    helpOpen,
    act,
    folder,
    search,
    searchInputRef,
    utils,
  ]);

  if (!helpOpen) return null;

  const groups: Array<{ title: string; rows: Array<[string, string]> }> = [
    {
      title: "Navigate",
      rows: [
        ["j / k", "Next / previous email"],
        ["esc", "Close / deselect"],
        ["/", "Search"],
        ["⌘K", "Command palette"],
      ],
    },
    {
      title: "Act",
      rows: [
        ["c", "Compose"],
        ["r", "Reply"],
        ["f", "Forward"],
        ["a", "Archive"],
        ["s", "Star / unstar"],
        ["u", "Mark unread"],
        ["#", "Delete"],
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close shortcuts help"
        onClick={() => setHelpOpen(false)}
        className="absolute inset-0 cursor-default bg-black/30"
      />
      <div
        role="dialog"
        aria-label="Keyboard shortcuts"
        className="relative w-full max-w-md rounded-2xl border border-line-strong bg-surface p-6 shadow-[0_16px_64px_rgba(33,30,25,0.24)]"
      >
        <h2 className="font-serif text-lg text-ink">Keyboard shortcuts</h2>
        <div className="mt-4 grid grid-cols-2 gap-6">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 text-[10px] font-semibold tracking-wider text-ink-faint uppercase">
                {group.title}
              </p>
              <div className="space-y-1.5">
                {group.rows.map(([key, label]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-sm text-ink-soft">{label}</span>
                    <Kbd>{key}</Kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
