"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ClassifiedEmail } from "~/server/api/routers/mail";
import { api } from "~/trpc/react";
import { formatListDate } from "./format";
import { useMail } from "./store";
import { useThreadActions } from "./use-thread-actions";

const ROW_HEIGHT = 84;
const OVERSCAN = 6;

const emptyCopy: Record<string, string> = {
  inbox: "Your inbox is clear.",
  priority: "Nothing needs your attention right now.",
  unread: "You're all caught up.",
  starred: "No starred conversations.",
  sent: "Nothing sent yet.",
  drafts: "No drafts.",
  archive: "Nothing archived yet.",
};

export function EmailList() {
  const {
    folder,
    search,
    selectedThreadId,
    selectThread,
    setThreadIds,
    integrations,
  } = useMail();

  const query = api.mail.list.useInfiniteQuery(
    { folder, search: search || undefined },
    {
      getNextPageParam: (last) => last.nextPageToken,
      enabled: integrations.gmail,
      staleTime: 30_000,
    }
  );

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data]
  );

  useEffect(() => {
    setThreadIds(items.map((item) => item.threadId));
  }, [items, setThreadIds]);

  // --- virtualization ----------------------------------------------------
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(800);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setViewport(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
    if (
      el.scrollTop + el.clientHeight >= el.scrollHeight - ROW_HEIGHT * 4 &&
      query.hasNextPage &&
      !query.isFetchingNextPage
    ) {
      void query.fetchNextPage();
    }
  }, [query]);

  // Keep the keyboard-selected row visible.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !selectedThreadId) return;
    const index = items.findIndex((i) => i.threadId === selectedThreadId);
    if (index < 0) return;
    const top = index * ROW_HEIGHT;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_HEIGHT > el.scrollTop + el.clientHeight)
      el.scrollTop = top + ROW_HEIGHT - el.clientHeight;
  }, [selectedThreadId, items]);

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(
    items.length,
    Math.ceil((scrollTop + viewport) / ROW_HEIGHT) + OVERSCAN
  );

  // --- states ------------------------------------------------------------
  if (!integrations.gmail) {
    return (
      <CenterState>
        <p className="text-sm text-ink-soft">Gmail isn&apos;t connected.</p>
        <Link
          href="/chat"
          className="mt-3 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep"
        >
          Connect Gmail
        </Link>
      </CenterState>
    );
  }

  if (query.isPending) return <ListSkeleton />;

  if (query.isError) {
    return (
      <CenterState>
        <p className="text-sm text-error">Couldn&apos;t load your email.</p>
        <p className="mt-1 max-w-60 text-xs text-ink-faint">
          {query.error.message}
        </p>
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="mt-3 rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition duration-150 hover:border-line-strong"
        >
          Try again
        </button>
      </CenterState>
    );
  }

  if (items.length === 0) {
    return (
      <CenterState>
        <svg viewBox="0 0 24 24" className="h-8 w-8 text-line-strong" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M22 12h-6l-2 3h-4l-2-3H2" />
          <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z" />
        </svg>
        <p className="mt-3 text-sm text-ink-soft">
          {search ? "No results for this search." : (emptyCopy[folder] ?? "Nothing here.")}
        </p>
      </CenterState>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className="h-full overflow-y-auto"
      role="listbox"
      aria-label="Email list"
    >
      <div style={{ height: items.length * ROW_HEIGHT, position: "relative" }}>
        {items.slice(start, end).map((item, i) => (
          <EmailRow
            key={item.id}
            item={item}
            top={(start + i) * ROW_HEIGHT}
            selected={item.threadId === selectedThreadId}
            onSelect={() => selectThread(item.threadId)}
          />
        ))}
      </div>
      {query.isFetchingNextPage && (
        <p className="py-3 text-center text-xs text-ink-faint">Loading more…</p>
      )}
    </div>
  );
}

function EmailRow({
  item,
  top,
  selected,
  onSelect,
}: {
  item: ClassifiedEmail;
  top: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const { act } = useThreadActions();
  const { folder } = useMail();

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      onClick={onSelect}
      onKeyDown={(e) => e.key === "Enter" && onSelect()}
      style={{ position: "absolute", top, height: ROW_HEIGHT, left: 0, right: 0 }}
      className={`group cursor-pointer border-b border-line px-4 py-2 transition-colors duration-100 ${
        selected ? "bg-accent-tint" : "hover:bg-hover"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.unread ? "bg-accent" : "bg-transparent"}`}
          aria-hidden
        />
        <span
          className={`min-w-0 flex-1 truncate text-sm ${
            item.unread ? "font-semibold text-ink" : "text-ink-soft"
          }`}
        >
          {item.draft && <span className="mr-1 text-clay">[Draft]</span>}
          {item.from.name || item.from.email}
        </span>
        {item.starred && (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-clay text-clay" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />
          </svg>
        )}
        <span className="shrink-0 text-xs tabular-nums text-ink-faint">
          {formatListDate(item.date)}
        </span>
      </div>

      <div className="mt-0.5 flex items-center gap-2 pl-3.5">
        <span
          className={`min-w-0 flex-1 truncate text-sm ${
            item.unread ? "font-medium text-ink" : "text-ink-soft"
          }`}
        >
          {item.subject}
        </span>
        {item.priority === "high" && (
          <span className="shrink-0 rounded border border-clay/30 bg-clay-tint px-1 text-[10px] font-semibold tracking-wide text-clay uppercase">
            High
          </span>
        )}
        {item.category === "meeting" && (
          <span className="shrink-0 rounded border border-line bg-paper-deep px-1 text-[10px] font-semibold tracking-wide text-ink-soft uppercase">
            Meeting
          </span>
        )}
      </div>

      <div className="mt-0.5 flex items-center pl-3.5">
        <p className="min-w-0 flex-1 truncate text-xs text-ink-faint">
          {item.snippet}
        </p>
        {/* Hover quick actions */}
        <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
          {folder !== "sent" && folder !== "drafts" && (
            <RowAction
              label="Archive (a)"
              onClick={(e) => {
                e.stopPropagation();
                act(item.threadId, "archive");
              }}
            >
              <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" />
            </RowAction>
          )}
          <RowAction
            label={item.starred ? "Unstar (s)" : "Star (s)"}
            onClick={(e) => {
              e.stopPropagation();
              act(item.threadId, item.starred ? "unstar" : "star");
            }}
          >
            <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />
          </RowAction>
          <RowAction
            label={item.unread ? "Mark read (u)" : "Mark unread (u)"}
            onClick={(e) => {
              e.stopPropagation();
              act(item.threadId, item.unread ? "read" : "unread");
            }}
          >
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2Z" />
            <path d="m22 6-10 7L2 6" />
          </RowAction>
        </div>
      </div>
    </div>
  );
}

function RowAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: (e: React.MouseEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="rounded-md p-1 text-ink-faint transition duration-100 hover:bg-hover hover:text-ink"
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function CenterState({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      {children}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden className="h-full overflow-hidden">
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          style={{ height: ROW_HEIGHT }}
          className="animate-pulse border-b border-line px-4 py-3"
        >
          <div className="flex items-center gap-2 pl-3.5">
            <div className="h-3 w-32 rounded bg-paper-deep" />
            <div className="ml-auto h-2.5 w-10 rounded bg-paper-deep" />
          </div>
          <div className="mt-2.5 h-3 w-3/4 rounded bg-paper-deep pl-3.5" />
          <div className="mt-2.5 h-2.5 w-1/2 rounded bg-paper-deep pl-3.5" />
        </div>
      ))}
    </div>
  );
}
