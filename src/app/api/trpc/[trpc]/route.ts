import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";

import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";
import { createLogger } from "~/server/logger";

const log = createLogger("trpc");

/**
 * This wraps the `createTRPCContext` helper and provides the required context for the tRPC API when
 * handling a HTTP request (e.g. when you make requests from Client Components).
 */
const createContext = async (req: NextRequest) => {
  return createTRPCContext({
    headers: req.headers,
  });
};

const handler = (req: NextRequest) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createContext(req),
    onError: ({ path, error }) => {
      // Expected client-side conditions aren't operational errors.
      if (error.code === "UNAUTHORIZED" || error.code === "FORBIDDEN") return;
      log.error("procedure failed", error, {
        path: path ?? "<no-path>",
        code: error.code,
      });
    },
  });

export { handler as GET, handler as POST };
