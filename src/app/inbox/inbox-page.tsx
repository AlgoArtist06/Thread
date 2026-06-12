import { redirect } from "next/navigation";

import { AppShell } from "~/app/_components/mail/app-shell";
import { InboxWorkspace } from "~/app/_components/mail/inbox-workspace";
import { assistantEnabled } from "~/server/ai/provider";
import { getSession } from "~/server/better-auth/server";
import { getIntegrationStatus } from "~/server/integrations";
import type { Folder } from "~/server/mail/service";

/** Shared server component behind /inbox and /inbox/[section]. */
export async function InboxPage({ folder }: { folder: Folder }) {
  const session = await getSession();
  if (!session) redirect("/signin");

  const integrations = await getIntegrationStatus(session.user.id);

  return (
    <AppShell
      user={{ name: session.user.name, email: session.user.email }}
      integrations={integrations}
      assistantEnabled={assistantEnabled}
      folder={folder}
    >
      <InboxWorkspace />
    </AppShell>
  );
}
