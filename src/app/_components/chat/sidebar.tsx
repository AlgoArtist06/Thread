"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo } from "react";

import { SignOutButton } from "~/app/_components/auth/sign-out-button";
import { api } from "~/trpc/react";

type Conversation = { id: string; title: string; updatedAt: Date };

/** Buckets conversations by recency so the list scans like a work log. */
function groupConversations(conversations: Conversation[]) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);

  const groups: Array<{ label: string; items: Conversation[] }> = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Earlier", items: [] },
  ];
  for (const conversation of conversations) {
    const at = new Date(conversation.updatedAt);
    if (at >= todayStart) groups[0]!.items.push(conversation);
    else if (at >= yesterdayStart) groups[1]!.items.push(conversation);
    else groups[2]!.items.push(conversation);
  }
  return groups.filter((group) => group.items.length > 0);
}

export function ChatSidebar({
  user,
}: {
  user: { name: string; email: string };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const utils = api.useUtils();

  const { data: conversations } = api.chat.list.useQuery();
  const deleteConversation = api.chat.delete.useMutation({
    onSuccess: async (_data, variables) => {
      await utils.chat.list.invalidate();
      if (pathname === `/chat/${variables.id}`) router.push("/chat");
    },
  });

  const groups = useMemo(
    () => groupConversations(conversations ?? []),
    [conversations]
  );

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-paper-deep">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="font-serif text-lg text-ink italic">thread</span>
        <Link
          href="/chat"
          className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink transition duration-150 hover:bg-hover"
        >
          + New chat
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {conversations?.length === 0 && (
          <p className="px-2 py-4 text-xs text-ink-faint">
            No conversations yet.
          </p>
        )}
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold tracking-wider text-ink-faint uppercase">
              {group.label}
            </p>
            <div className="space-y-px">
              {group.items.map((c) => {
                const active = pathname === `/chat/${c.id}`;
                return (
                  <div
                    key={c.id}
                    className={`group flex items-center rounded-md text-[13px] transition duration-150 ${
                      active
                        ? "bg-accent-tint font-medium text-ink"
                        : "text-ink-soft hover:bg-hover hover:text-ink"
                    }`}
                  >
                    <Link
                      href={`/chat/${c.id}`}
                      className="min-w-0 flex-1 truncate px-2.5 py-1.5"
                    >
                      {c.title}
                    </Link>
                    <button
                      type="button"
                      aria-label="Delete conversation"
                      onClick={() => deleteConversation.mutate({ id: c.id })}
                      className="hidden px-2 py-1.5 text-ink-faint group-hover:block hover:text-error"
                    >
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
                        <path d="M3 4.5h10M6.5 4V3a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1M5 4.5l.5 8a1 1 0 0 0 1 .95h3a1 1 0 0 0 1-.95l.5-8" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-2.5">
        <Link
          href="/inbox"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-ink-soft transition duration-150 hover:bg-hover hover:text-ink"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14.5 8h-4l-1.3 2h-2.4L5.5 8h-4M3.6 3.4 1.5 8v4a1.3 1.3 0 0 0 1.3 1.3h10.4A1.3 1.3 0 0 0 14.5 12V8l-2.1-4.6a1.3 1.3 0 0 0-1.2-.7H4.8a1.3 1.3 0 0 0-1.2.7Z" />
          </svg>
          Inbox
        </Link>
        <Link
          href="/settings"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-ink-soft transition duration-150 hover:bg-hover hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.12-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 8.85a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08A1.7 1.7 0 0 0 10.12 3V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08c.21.63.81 1.05 1.47 1.06H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.85Z" />
          </svg>
          Settings
        </Link>
        <div className="mt-1.5 flex items-center gap-2.5 px-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-xs text-paper italic">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">
              {user.name}
            </p>
            <p className="truncate text-[11px] text-ink-faint">{user.email}</p>
          </div>
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}
