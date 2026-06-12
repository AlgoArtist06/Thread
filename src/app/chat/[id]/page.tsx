import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { ChatWorkspace } from "~/app/_components/chat/workspace";
import { findConversation, loadMessages } from "~/server/ai/chat-store";
import { assistantEnabled } from "~/server/ai/provider";
import { googleEnabled } from "~/server/better-auth/config";
import { getSession } from "~/server/better-auth/server";
import { getIntegrationStatus, GOOGLE_SCOPES } from "~/server/integrations";

export const metadata: Metadata = {
  title: "Assistant · Thread",
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/signin");

  const { id } = await params;
  const conversation = await findConversation(id);
  if (conversation?.userId !== session.user.id) {
    redirect("/chat");
  }

  const [integrations, initialMessages] = await Promise.all([
    getIntegrationStatus(session.user.id),
    loadMessages(id),
  ]);

  return (
    <ChatWorkspace
      conversationId={id}
      initialMessages={initialMessages}
      isNew={false}
      assistantEnabled={assistantEnabled}
      integrations={integrations}
      googleEnabled={googleEnabled}
      googleScopes={GOOGLE_SCOPES}
      user={{ name: session.user.name, email: session.user.email }}
    />
  );
}
