import { z } from "zod";

import {
  deleteConversation,
  listConversations,
} from "~/server/ai/chat-store";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";

export const chatRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) =>
    listConversations(ctx.session.user.id)
  ),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) =>
      deleteConversation(ctx.session.user.id, input.id)
    ),
});
