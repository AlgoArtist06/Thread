import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import {
  createEvent,
  deleteEvent,
  listEvents,
  respondToEvent,
  updateEvent,
} from "~/server/calendar/service";
import { getIntegrationStatus } from "~/server/integrations";

const eventInputSchema = z.object({
  title: z.string().min(1).max(300),
  description: z.string().max(5000).optional(),
  location: z.string().max(500).optional(),
  start: z.string().datetime({ offset: true }).or(z.string().datetime()),
  end: z.string().datetime({ offset: true }).or(z.string().datetime()),
  allDay: z.boolean().optional(),
  attendees: z.array(z.string().email()).max(50).optional(),
});

async function requireCalendar(userId: string) {
  const status = await getIntegrationStatus(userId);
  if (!status.calendar) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Google Calendar is not connected. Use the Connect Calendar button at the top of the assistant page (/chat).",
    });
  }
}

export const calendarRouter = createTRPCRouter({
  events: protectedProcedure
    .input(
      z.object({
        from: z.string().datetime({ offset: true }).or(z.string().datetime()),
        to: z.string().datetime({ offset: true }).or(z.string().datetime()),
      })
    )
    .query(async ({ ctx, input }) => {
      await requireCalendar(ctx.session.user.id);
      return listEvents(ctx.session.user.id, input);
    }),

  create: protectedProcedure
    .input(eventInputSchema)
    .mutation(async ({ ctx, input }) => {
      await requireCalendar(ctx.session.user.id);
      return createEvent(ctx.session.user.id, input);
    }),

  update: protectedProcedure
    .input(eventInputSchema.extend({ eventId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await requireCalendar(ctx.session.user.id);
      const { eventId, ...event } = input;
      return updateEvent(ctx.session.user.id, eventId, event);
    }),

  delete: protectedProcedure
    .input(z.object({ eventId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await requireCalendar(ctx.session.user.id);
      await deleteEvent(ctx.session.user.id, input.eventId);
      return { ok: true };
    }),

  respond: protectedProcedure
    .input(
      z.object({
        eventId: z.string().min(1),
        response: z.enum(["accepted", "declined", "tentative"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await requireCalendar(ctx.session.user.id);
      return respondToEvent(ctx.session.user.id, input.eventId, input.response);
    }),
});
