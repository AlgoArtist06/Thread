import { getSession } from "~/server/better-auth/server";
import { ensureWatchesInBackground } from "~/server/corsair/watch";
import { getIntegrationStatus } from "~/server/integrations";
import { subscribeNotifications } from "~/server/realtime";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events stream of the signed-in user's notifications. Events
 * are produced by the Corsair webhook hooks; the connection also doubles as
 * the trigger that keeps the user's Google watch subscriptions alive (it
 * opens whenever the chat UI is on screen).
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  const userId = session.user.id;

  const status = await getIntegrationStatus(userId);
  ensureWatchesInBackground(userId, status);

  const encoder = new TextEncoder();
  let cleanup: (() => void) | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream already closed; the abort handler tears everything down.
        }
      };

      const unsubscribe = subscribeNotifications(userId, (notification) => {
        send(`data: ${JSON.stringify(notification)}\n\n`);
      });
      // Comment frames keep proxies from idle-closing the connection.
      const heartbeat = setInterval(() => send(": ping\n\n"), 25_000);

      cleanup = () => {
        unsubscribe();
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };
      req.signal.addEventListener("abort", () => cleanup?.());

      send(": connected\n\n");
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
