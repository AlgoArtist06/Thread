import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  classifyEmails,
  type Category,
  type Classification,
  type Priority,
} from "~/server/mail/classify";
import {
  FOLDERS,
  getInboxCounts,
  getThread,
  listEmails,
  modifyThread,
  sendEmail,
  type EmailListItem,
} from "~/server/mail/service";
import { getIntegrationStatus } from "~/server/integrations";

export type ClassifiedEmail = EmailListItem & {
  priority: Priority | null;
  category: Category | null;
};

const addressSchema = z.object({
  name: z.string().default(""),
  email: z.string().email(),
});

async function requireGmail(userId: string) {
  const status = await getIntegrationStatus(userId);
  if (!status.gmail) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Gmail is not connected. Use the Connect Gmail button at the top of the assistant page (/chat).",
    });
  }
  return status;
}

export const mailRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      z.object({
        folder: z.enum(FOLDERS).default("inbox"),
        search: z.string().max(500).optional(),
        // Gmail page token; named `cursor` so useInfiniteQuery drives paging.
        cursor: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }): Promise<{
      items: ClassifiedEmail[];
      nextPageToken?: string;
    }> => {
      const userId = ctx.session.user.id;
      await requireGmail(userId);

      const { items, nextPageToken } = await listEmails(userId, {
        folder: input.folder,
        search: input.search,
        pageToken: input.cursor,
      });

      // Triage inbox-like folders; sent/drafts don't need priorities.
      const shouldClassify =
        input.folder === "inbox" ||
        input.folder === "priority" ||
        input.folder === "unread";
      const classifications = shouldClassify
        ? await classifyEmails(
            userId,
            items.map((item) => ({
              id: item.id,
              threadId: item.threadId,
              from: `${item.from.name} <${item.from.email}>`,
              subject: item.subject,
              snippet: item.snippet,
            }))
          )
        : new Map<string, Classification>();

      let classified: ClassifiedEmail[] = items.map((item) => ({
        ...item,
        priority: classifications.get(item.id)?.priority ?? null,
        category: classifications.get(item.id)?.category ?? null,
      }));

      if (input.folder === "priority") {
        classified = classified.filter(
          (item) => item.priority === "high" || item.category === "meeting"
        );
      }

      return { items: classified, nextPageToken };
    }),

  thread: protectedProcedure
    .input(z.object({ threadId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      await requireGmail(ctx.session.user.id);
      return getThread(ctx.session.user.id, input.threadId);
    }),

  modify: protectedProcedure
    .input(
      z.object({
        threadId: z.string().min(1),
        action: z.enum([
          "archive",
          "unarchive",
          "star",
          "unstar",
          "read",
          "unread",
          "trash",
        ]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const status = await requireGmail(ctx.session.user.id);
      if (!status.gmailModify) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "Gmail is connected read-only. Click Upgrade Gmail at the top of the assistant page (/chat) to organize email.",
        });
      }
      await modifyThread(ctx.session.user.id, input.threadId, input.action);
      return { ok: true };
    }),

  send: protectedProcedure
    .input(
      z.object({
        to: z.array(addressSchema).min(1),
        cc: z.array(addressSchema).default([]),
        bcc: z.array(addressSchema).default([]),
        subject: z.string().max(998),
        html: z.string().min(1),
        text: z.string().min(1),
        threadId: z.string().optional(),
        inReplyTo: z.string().optional(),
        references: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const status = await requireGmail(ctx.session.user.id);
      if (!status.gmailSend) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "Gmail is connected read-only. Click Upgrade Gmail at the top of the assistant page (/chat) to send email.",
        });
      }
      const { user } = ctx.session;
      return sendEmail(ctx.session.user.id, {
        from: { name: user.name, email: user.email },
        ...input,
      });
    }),

  counts: protectedProcedure.query(async ({ ctx }) => {
    const status = await getIntegrationStatus(ctx.session.user.id);
    if (!status.gmail) return { inboxUnread: 0, connected: false as const };
    const counts = await getInboxCounts(ctx.session.user.id);
    return { ...counts, connected: true as const };
  }),
});
