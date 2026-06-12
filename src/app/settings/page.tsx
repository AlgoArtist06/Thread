import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { googleEnabled } from "~/server/better-auth/config";
import { getSession } from "~/server/better-auth/server";
import { getIntegrationStatus, GOOGLE_SCOPES } from "~/server/integrations";
import { SettingsWorkspace } from "./settings-workspace";

export const metadata: Metadata = {
  title: "Settings · Thread",
};

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const integrations = await getIntegrationStatus(session.user.id);

  return (
    <SettingsWorkspace
      user={{ name: session.user.name, email: session.user.email }}
      integrations={integrations}
      googleEnabled={googleEnabled}
      googleScopes={GOOGLE_SCOPES}
    />
  );
}
