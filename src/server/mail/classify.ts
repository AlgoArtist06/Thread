import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { env } from "~/env";
import { db } from "~/server/db";
import { emailClassification } from "~/server/db/schema";
import { createLogger } from "~/server/logger";

const log = createLogger("classify");

export const PRIORITIES = ["high", "medium", "low"] as const;
export const CATEGORIES = [
  "meeting",
  "work",
  "personal",
  "newsletter",
  "finance",
  "promotion",
  "other",
] as const;

export type Priority = (typeof PRIORITIES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Classification = { priority: Priority; category: Category };

const resultSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      priority: z.enum(PRIORITIES),
      category: z.enum(CATEGORIES),
    })
  ),
});

export type ClassifiableEmail = {
  id: string;
  threadId?: string;
  from: string;
  subject: string;
  snippet: string;
};

/**
 * The cheapest Gemini tier: triage runs on every inbox page, so cost and
 * latency matter far more than nuance here. The chat agent keeps using the
 * stronger model from provider.ts.
 */
function triageModel() {
  return google("gemini-2.5-flash-lite");
}

async function loadStored(userId: string, messageIds: string[]) {
  if (messageIds.length === 0)
    return new Map<string, Classification>();
  const rows = await db
    .select({
      messageId: emailClassification.messageId,
      priority: emailClassification.priority,
      category: emailClassification.category,
    })
    .from(emailClassification)
    .where(
      and(
        eq(emailClassification.userId, userId),
        inArray(emailClassification.messageId, messageIds)
      )
    );
  return new Map(
    rows.map((row) => [
      row.messageId,
      {
        priority: row.priority as Priority,
        category: row.category as Category,
      },
    ])
  );
}

/**
 * Returns classifications for the given emails, classifying any that have
 * not been triaged before in a single batched Gemini call. Failures are
 * swallowed: the inbox must render even when the classifier is down, rows
 * just appear without a priority badge until a later pass succeeds.
 */
export async function classifyEmails(
  userId: string,
  emails: ClassifiableEmail[]
): Promise<Map<string, Classification>> {
  const stored = await loadStored(
    userId,
    emails.map((e) => e.id)
  );
  const missing = emails.filter((e) => e.id && !stored.has(e.id));
  if (missing.length === 0 || !env.GOOGLE_GENERATIVE_AI_API_KEY) return stored;

  try {
    const { object } = await generateObject({
      model: triageModel(),
      schema: resultSchema,
      prompt: [
        "You triage a busy professional's inbox. For each email below, return its id with:",
        "- priority: high (needs attention or reply soon: real people writing directly, meeting requests, deadlines, urgent finance), medium (relevant but not urgent), low (bulk mail, receipts, FYI).",
        "- category: meeting | work | personal | newsletter | finance | promotion | other.",
        "Automated marketing is always low/promotion; newsletters are low/newsletter unless clearly critical.",
        "",
        "Emails:",
        JSON.stringify(
          missing.map((e) => ({
            id: e.id,
            from: e.from,
            subject: e.subject,
            preview: e.snippet.slice(0, 300),
          }))
        ),
      ].join("\n"),
    });

    const byId = new Map(missing.map((e) => [e.id, e]));
    const rows = object.results.filter((r) => byId.has(r.id));
    if (rows.length > 0) {
      await db
        .insert(emailClassification)
        .values(
          rows.map((r) => ({
            id: `${userId}:${r.id}`,
            userId,
            messageId: r.id,
            threadId: byId.get(r.id)?.threadId ?? null,
            priority: r.priority,
            category: r.category,
          }))
        )
        .onConflictDoNothing();
    }
    for (const r of rows)
      stored.set(r.id, { priority: r.priority, category: r.category });
  } catch (error) {
    log.warn("email classification failed", { userId, error: String(error) });
  }

  return stored;
}

/**
 * Fire-and-forget triage used by the Gmail webhook hook so freshly arrived
 * mail already has a priority by the time the inbox refetches.
 */
export function classifyInBackground(
  userId: string,
  email: ClassifiableEmail
) {
  void classifyEmails(userId, [email]).catch(() => undefined);
}
