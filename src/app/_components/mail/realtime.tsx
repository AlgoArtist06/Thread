"use client";

import { useEffect } from "react";

import type { RealtimeNotification } from "~/server/realtime";
import { api } from "~/trpc/react";
import { useToast } from "./toast";

/**
 * The mail app's single SSE subscription. Corsair webhook events stream in
 * over /api/notifications/stream (which also keeps the Google watch
 * subscriptions alive); each event invalidates exactly the queries it
 * affects, so the inbox, calendar, and focus views update without polling.
 */
export function RealtimeUpdates() {
  const utils = api.useUtils();
  const { toast } = useToast();

  useEffect(() => {
    const source = new EventSource("/api/notifications/stream");
    source.onmessage = (event: MessageEvent<string>) => {
      let notification: RealtimeNotification;
      try {
        notification = JSON.parse(event.data) as RealtimeNotification;
      } catch {
        return;
      }

      void utils.notifications.list.invalidate();

      if (notification.plugin === "gmail") {
        void utils.mail.list.invalidate();
        void utils.mail.counts.invalidate();
        toast(notification.title, notification.body ?? undefined);
      } else if (notification.plugin === "googlecalendar") {
        void utils.calendar.events.invalidate();
        toast(notification.title, notification.body ?? undefined);
      }
    };
    return () => source.close();
  }, [utils, toast]);

  return null;
}
