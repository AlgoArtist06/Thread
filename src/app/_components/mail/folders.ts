import type { Folder } from "~/server/mail/service";

export type Section = Folder | "calendar" | "focus";

export const MAIL_SECTIONS: Array<{
  id: Folder;
  label: string;
  shortcut?: string;
}> = [
  { id: "inbox", label: "Inbox" },
  { id: "priority", label: "Priority" },
  { id: "unread", label: "Unread" },
  { id: "starred", label: "Starred" },
  { id: "sent", label: "Sent" },
  { id: "drafts", label: "Drafts" },
  { id: "archive", label: "Archive" },
];

export const VIEW_SECTIONS: Array<{ id: "calendar" | "focus"; label: string; href: string }> = [
  { id: "calendar", label: "Calendar", href: "/calendar" },
  { id: "focus", label: "Focus", href: "/focus" },
];

export function sectionHref(section: Section) {
  if (section === "calendar") return "/calendar";
  if (section === "focus") return "/focus";
  if (section === "inbox") return "/inbox";
  return `/inbox/${section}`;
}

export function isFolder(value: string): value is Folder {
  return MAIL_SECTIONS.some((s) => s.id === value);
}
