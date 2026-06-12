"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SignOutButton } from "~/app/_components/auth/sign-out-button";
import { api } from "~/trpc/react";
import { Kbd } from "./email-viewer";
import { MAIL_SECTIONS, sectionHref, VIEW_SECTIONS } from "./folders";
import { useMail } from "./store";

const sectionIcons: Record<string, React.ReactNode> = {
  inbox: <path d="M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z" />,
  priority: <path d="m13 2-2 9h4l-4 11 1-8H8l5-12Z" />,
  unread: (
    <>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2Z" />
      <path d="m22 6-10 7L2 6" />
    </>
  ),
  starred: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />,
  sent: <path d="m22 2-7 20-4-9-9-4Z M22 2 11 13" />,
  drafts: (
    <>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </>
  ),
  archive: <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" />,
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  focus: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
};

export function NavSidebar() {
  const pathname = usePathname();
  const { user, openCompose } = useMail();
  const { data: counts } = api.mail.counts.useQuery(undefined, {
    staleTime: 60_000,
  });

  return (
    <aside className="hidden w-52 shrink-0 flex-col border-r border-line bg-paper-deep md:flex">
      <div className="flex items-center justify-between px-4 py-4">
        <Link href="/inbox" className="font-serif text-lg text-ink italic">
          thread
        </Link>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => openCompose()}
          className="flex w-full items-center justify-between rounded-lg bg-accent px-3 py-2 text-sm font-medium text-paper shadow-[0_1px_2px_rgba(33,30,25,0.1)] transition duration-150 hover:bg-accent-deep"
        >
          Compose
          <Kbd>c</Kbd>
        </button>
      </div>

      <nav className="flex-1 space-y-px overflow-y-auto px-2">
        {MAIL_SECTIONS.map((section) => {
          const href = sectionHref(section.id);
          const active = pathname === href;
          return (
            <NavLink key={section.id} href={href} active={active}>
              <NavIcon>{sectionIcons[section.id]}</NavIcon>
              <span className="flex-1">{section.label}</span>
              {section.id === "inbox" &&
                counts?.connected &&
                counts.inboxUnread > 0 && (
                  <span className="rounded-full bg-accent px-1.5 py-px text-[10px] font-semibold text-paper">
                    {counts.inboxUnread > 99 ? "99+" : counts.inboxUnread}
                  </span>
                )}
              {section.id === "priority" && (
                <span className="rounded border border-line bg-surface px-1 text-[9px] font-semibold tracking-wide text-ink-faint uppercase">
                  AI
                </span>
              )}
            </NavLink>
          );
        })}

        <div className="my-2 border-t border-line" />

        {VIEW_SECTIONS.map((view) => (
          <NavLink key={view.id} href={view.href} active={pathname === view.href}>
            <NavIcon>{sectionIcons[view.id]}</NavIcon>
            <span className="flex-1">{view.label}</span>
          </NavLink>
        ))}
        <NavLink href="/chat" active={pathname.startsWith("/chat")}>
          <NavIcon>
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </NavIcon>
          <span className="flex-1">Assistant</span>
        </NavLink>
        <NavLink href="/settings" active={pathname === "/settings"}>
          <NavIcon>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.12-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 8.85a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08A1.7 1.7 0 0 0 10.12 3V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08c.21.63.81 1.05 1.47 1.06H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.85Z" />
          </NavIcon>
          <span className="flex-1">Settings</span>
        </NavLink>
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-2.5 px-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-xs text-paper italic">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink">{user.name}</p>
            <p className="truncate text-[10px] text-ink-faint">{user.email}</p>
          </div>
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition duration-100 ${
        active
          ? "bg-surface font-medium text-ink shadow-[0_1px_2px_rgba(33,30,25,0.06)]"
          : "text-ink-soft hover:bg-hover hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function NavIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}
