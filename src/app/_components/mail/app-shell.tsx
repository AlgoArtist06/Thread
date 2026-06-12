"use client";

import type { IntegrationStatus } from "~/server/integrations";
import type { Folder } from "~/server/mail/service";
import { CommandPalette } from "./command-palette";
import { ComposeModal } from "./composer";
import { NavSidebar } from "./nav-sidebar";
import { RealtimeUpdates } from "./realtime";
import { KeyboardShortcuts } from "./shortcuts";
import { MailProvider } from "./store";
import { ToastProvider } from "./toast";

/**
 * Chrome shared by /inbox, /calendar, and /focus: nav sidebar plus the
 * global singletons (command palette, compose window, keyboard shortcuts,
 * realtime SSE bridge, toasts) so they work on every page.
 */
export function AppShell({
  user,
  integrations,
  assistantEnabled,
  folder = "inbox",
  children,
}: {
  user: { name: string; email: string };
  integrations: IntegrationStatus;
  assistantEnabled: boolean;
  folder?: Folder;
  children: React.ReactNode;
}) {
  return (
    <MailProvider
      user={user}
      integrations={integrations}
      assistantEnabled={assistantEnabled}
      folder={folder}
    >
      <ToastProvider>
        <div className="flex h-screen bg-paper text-ink">
          <NavSidebar />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
        <RealtimeUpdates />
        <KeyboardShortcuts />
        <CommandPalette />
        <ComposeModal />
      </ToastProvider>
    </MailProvider>
  );
}
