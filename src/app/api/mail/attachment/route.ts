import { getSession } from "~/server/better-auth/server";
import { getGoogleAccessToken } from "~/server/integrations";

/**
 * Streams a Gmail attachment to the browser. Corsair's Gmail plugin doesn't
 * expose attachments.get, so this calls the REST API directly with the
 * user's better-auth access token (the same pattern as corsair/watch.ts).
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const messageId = url.searchParams.get("messageId");
  const attachmentId = url.searchParams.get("attachmentId");
  const filename = url.searchParams.get("filename") ?? "attachment";
  const mimeType =
    url.searchParams.get("mimeType") ?? "application/octet-stream";
  if (!messageId || !attachmentId) {
    return new Response("Missing messageId or attachmentId", { status: 400 });
  }

  const accessToken = await getGoogleAccessToken(session.user.id);
  if (!accessToken) {
    return new Response("Gmail is not connected", { status: 403 });
  }

  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}/attachments/${encodeURIComponent(attachmentId)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    return new Response("Failed to fetch attachment from Gmail", {
      status: res.status,
    });
  }

  const { data } = (await res.json()) as { data?: string };
  if (!data) return new Response("Attachment is empty", { status: 404 });

  // The filename and MIME type are caller-supplied: strip anything that
  // could smuggle additional headers, and force download semantics (the
  // global X-Content-Type-Options: nosniff covers MIME confusion).
  const safeFilename = filename.replace(/[\r\n";]/g, "").slice(0, 200);
  return new Response(new Uint8Array(Buffer.from(data, "base64url")), {
    headers: {
      "Content-Type": mimeType.replace(/[\r\n]/g, ""),
      "Content-Disposition": `attachment; filename="${safeFilename}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
