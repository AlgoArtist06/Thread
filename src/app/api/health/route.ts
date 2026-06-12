import { sql } from "drizzle-orm";

import { db } from "~/server/db";

export const dynamic = "force-dynamic";

/**
 * Liveness/readiness probe for uptime monitors and the deployment platform.
 * Returns 200 with component status when healthy, 503 when the database is
 * unreachable. Deliberately exposes no configuration, versions, or secrets.
 */
export async function GET() {
  let database = false;
  try {
    await db.execute(sql`select 1`);
    database = true;
  } catch {
    database = false;
  }

  return Response.json(
    {
      status: database ? "ok" : "degraded",
      checks: { database: database ? "ok" : "unreachable" },
      time: new Date().toISOString(),
    },
    { status: database ? 200 : 503 }
  );
}
