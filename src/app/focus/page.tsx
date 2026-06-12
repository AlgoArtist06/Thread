import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { FocusTimeline } from "~/app/_components/focus/focus-timeline";
import { AppShell } from "~/app/_components/mail/app-shell";
import { assistantEnabled } from "~/server/ai/provider";
import { getSession } from "~/server/better-auth/server";
import { getIntegrationStatus } from "~/server/integrations";

export const metadata: Metadata = {
  title: "Focus · Thread",
};

export default async function FocusPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const integrations = await getIntegrationStatus(session.user.id);

  return (
    <AppShell
      user={{ name: session.user.name, email: session.user.email }}
      integrations={integrations}
      assistantEnabled={assistantEnabled}
    >
      <FocusTimeline />
    </AppShell>
  );
}
