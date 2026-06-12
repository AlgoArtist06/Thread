import { and, desc, eq, isNull } from "drizzle-orm";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { db } from "~/server/db";
import { notification } from "~/server/db/schema";

export const notificationsRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) =>
    db
      .select({
        id: notification.id,
        plugin: notification.plugin,
        type: notification.type,
        title: notification.title,
        body: notification.body,
        readAt: notification.readAt,
        createdAt: notification.createdAt,
      })
      .from(notification)
      .where(eq(notification.userId, ctx.session.user.id))
      .orderBy(desc(notification.createdAt))
      .limit(30)
  ),

  markAllRead: protectedProcedure.mutation(({ ctx }) =>
    db
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.userId, ctx.session.user.id),
          isNull(notification.readAt)
        )
      )
  ),
});
