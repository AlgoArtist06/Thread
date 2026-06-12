import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";

import { findConversation, saveChat } from "~/server/ai/chat-store";
import { buildSystemPrompt, renderThreadContext } from "~/server/ai/prompt";
import { assistantEnabled, chatModel } from "~/server/ai/provider";
import { getSession } from "~/server/better-auth/server";
import { syncCorsairCredentials } from "~/server/corsair/credentials";
import { corsairTools } from "~/server/corsair/tools";
import { ensureWatchesInBackground } from "~/server/corsair/watch";
import { getThread } from "~/server/mail/service";

export const maxDuration = 120;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  if (!assistantEnabled) {
    return new Response(
      "The assistant is not configured. Add GOOGLE_GENERATIVE_AI_API_KEY (free key from aistudio.google.com/apikey) and CORSAIR_KEK to .env, then restart the server.",
      { status: 503 }
    );
  }

  const { id, messages, context } = (await req.json()) as {
    id?: string;
    messages?: UIMessage[];
    // Set by the inbox copilot so the agent sees the open thread.
    context?: { type: "email"; threadId: string };
  };
  if (!id || !Array.isArray(messages) || messages.length === 0) {
    return new Response("Invalid request", { status: 400 });
  }

  const existing = await findConversation(id);
  if (existing && existing.userId !== session.user.id) {
    return new Response("Forbidden", { status: 403 });
  }

  const status = await syncCorsairCredentials(session.user.id);
  const userId = session.user.id;
  // Keep Google push subscriptions alive so new mail / invites stream in.
  ensureWatchesInBackground(userId, status);

  let threadContext: string | undefined;
  if (context?.type === "email" && context.threadId && status.gmail) {
    // The copilot must keep working even if the thread fetch fails.
    threadContext = await getThread(userId, context.threadId)
      .then(renderThreadContext)
      .catch(() => undefined);
  }

  const result = streamText({
    model: chatModel(),
    system: buildSystemPrompt(session.user, status, threadContext),
    messages: await convertToModelMessages(messages),
    tools: corsairTools(userId),
    stopWhen: stepCountIs(10),
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    onFinish: async ({ messages: finalMessages }) => {
      await saveChat(userId, id, finalMessages);
    },
  });
}
