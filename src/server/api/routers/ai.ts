import { TRPCError } from "@trpc/server";
import { generateText } from "ai";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { assistantEnabled, chatModel } from "~/server/ai/provider";

export const WRITING_ACTIONS = [
  "improve",
  "professional",
  "friendly",
  "concise",
  "expand",
  "grammar",
] as const;
export type WritingAction = (typeof WRITING_ACTIONS)[number];

const instructions: Record<WritingAction, string> = {
  improve:
    "Improve the writing: clearer structure, stronger word choice, better flow. Keep the meaning and rough length.",
  professional:
    "Rewrite in a polished, professional tone suitable for business email. No stiffness or corporate filler.",
  friendly:
    "Rewrite in a warm, friendly tone while staying appropriate for email.",
  concise:
    "Make it significantly more concise. Cut filler and redundancy; keep every essential point.",
  expand:
    "Expand with helpful detail and context so it reads as a complete, considerate email. Don't pad.",
  grammar:
    "Fix grammar, spelling, and punctuation only. Change nothing else about wording or tone.",
};

export const aiRouter = createTRPCRouter({
  /**
   * Rewrites email body text for the compose window. Plain generateText with
   * no tools — the agent (with Corsair tools) stays in /api/chat.
   */
  transform: protectedProcedure
    .input(
      z.object({
        action: z.enum(WRITING_ACTIONS),
        text: z.string().min(1).max(20_000),
        subject: z.string().max(998).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!assistantEnabled) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "The assistant is not configured. Add GOOGLE_GENERATIVE_AI_API_KEY to .env.",
        });
      }
      const { text } = await generateText({
        model: chatModel(),
        system: [
          `You edit email drafts for ${ctx.session.user.name}.`,
          instructions[input.action],
          "Return ONLY the rewritten email body as plain text. No subject line, no commentary, no markdown fences, no surrounding quotes.",
        ].join("\n"),
        prompt: input.subject
          ? `Subject: ${input.subject}\n\nDraft:\n${input.text}`
          : `Draft:\n${input.text}`,
      });
      return { text: text.trim() };
    }),
});
