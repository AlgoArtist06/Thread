import { and, eq } from "drizzle-orm";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  clearCorsairCredentials,
  deleteCorsairTenant,
} from "~/server/corsair/credentials";
import {
  account,
  emailClassification,
  posts,
  user,
  webhookChannel,
} from "~/server/db/schema";
import {
  getIntegrationStatus,
  revokeGoogleAccess,
} from "~/server/integrations";
import { createLogger } from "~/server/logger";

const log = createLogger("account");

/**
 * Account & data management: the flows Google's verification reviewers look
 * for. Users must be able to disconnect the Google integration (revoking
 * Thread's access, not just hiding it) and delete their account and data.
 */
export const accountRouter = createTRPCRouter({
  integrations: protectedProcedure.query(({ ctx }) =>
    getIntegrationStatus(ctx.session.user.id)
  ),

  /**
   * Disconnects Google entirely: revokes the grant at Google, then deletes
   * every stored artifact of it — OAuth tokens (better-auth account row),
   * Corsair's encrypted token copies, push-notification channels, and AI
   * triage labels. The user keeps their Thread account and can reconnect
   * (or sign in with Google again) later.
   */
  disconnectGoogle: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    await revokeGoogleAccess(userId);
    await clearCorsairCredentials(userId);

    await ctx.db
      .delete(webhookChannel)
      .where(eq(webhookChannel.userId, userId));
    await ctx.db
      .delete(emailClassification)
      .where(eq(emailClassification.userId, userId));
    await ctx.db
      .delete(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "google")));

    log.info("google disconnected", { userId });
    return { success: true };
  }),

  /**
   * Permanently deletes the account and all associated data. Sessions,
   * accounts (tokens), conversations, messages, notifications, watch
   * channels, and classifications are removed by FK cascade from the user
   * row; Corsair tenant rows have no FK and are purged explicitly.
   */
  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    await revokeGoogleAccess(userId);
    await clearCorsairCredentials(userId);
    await deleteCorsairTenant(userId);

    // Template table without ON DELETE CASCADE on its user FK.
    await ctx.db.delete(posts).where(eq(posts.createdById, userId));
    await ctx.db.delete(user).where(eq(user.id, userId));

    log.info("account deleted", { userId });
    return { success: true };
  }),
});
