import type { UIMessage } from "ai";
import { and, desc, eq } from "drizzle-orm";

import { db } from "~/server/db";
import { conversation, message } from "~/server/db/schema";

export async function findConversation(conversationId: string) {
  const [conv] = await db
    .select()
    .from(conversation)
    .where(eq(conversation.id, conversationId));
  return conv ?? null;
}

export async function listConversations(userId: string) {
  return db
    .select({
      id: conversation.id,
      title: conversation.title,
      updatedAt: conversation.updatedAt,
    })
    .from(conversation)
    .where(eq(conversation.userId, userId))
    .orderBy(desc(conversation.updatedAt));
}

export async function loadMessages(
  conversationId: string
): Promise<UIMessage[]> {
  const rows = await db
    .select()
    .from(message)
    .where(eq(message.conversationId, conversationId))
    .orderBy(message.position);
  return rows.map((row) => ({
    id: row.id,
    role: row.role as UIMessage["role"],
    parts: row.parts as UIMessage["parts"],
  }));
}

export async function deleteConversation(
  userId: string,
  conversationId: string
) {
  await db
    .delete(conversation)
    .where(
      and(eq(conversation.id, conversationId), eq(conversation.userId, userId))
    );
}

function deriveTitle(messages: UIMessage[]): string {
  const firstUserMessage = messages.find((m) => m.role === "user");
  const text =
    firstUserMessage?.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join(" ")
      .trim() ?? "";
  return (text || "New chat").slice(0, 80);
}

export async function saveChat(
  userId: string,
  conversationId: string,
  messages: UIMessage[]
) {
  await db
    .insert(conversation)
    .values({ id: conversationId, userId, title: deriveTitle(messages) })
    .onConflictDoUpdate({
      target: conversation.id,
      set: { updatedAt: new Date() },
    });

  for (const [position, m] of messages.entries()) {
    await db
      .insert(message)
      .values({
        id: m.id,
        conversationId,
        role: m.role,
        parts: m.parts,
        position,
      })
      .onConflictDoUpdate({
        target: message.id,
        set: { parts: m.parts, position },
      });
  }
}
