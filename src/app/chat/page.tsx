import { randomUUID } from "crypto";
import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { ChatWorkspace } from "~/app/_components/chat/workspace";
import { assistantEnabled } from "~/server/ai/provider";
import { googleEnabled } from "~/server/better-auth/config";
import { getSession } from "~/server/better-auth/server";
import { getIntegrationStatus, GOOGLE_SCOPES } from "~/server/integrations";

export const metadata: Metadata = {
  title: "Assistant · Thread",
};

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/signin");

  const [integrations, { error: oauthError }] = await Promise.all([
    getIntegrationStatus(session.user.id),
    searchParams,
  ]);

  return (
    <ChatWorkspace
      conversationId={randomUUID()}
      initialMessages={[]}
      isNew
      assistantEnabled={assistantEnabled}
      integrations={integrations}
      googleEnabled={googleEnabled}
      googleScopes={GOOGLE_SCOPES}
      oauthError={oauthError}
      user={{ name: session.user.name, email: session.user.email }}
    />
  );
}
