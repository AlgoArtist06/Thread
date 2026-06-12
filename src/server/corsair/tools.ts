import { buildCorsairToolDefs } from "@corsair-dev/mcp";
import { tool, type ToolSet } from "ai";
import { z } from "zod";

import { getCorsair } from "./index";

/**
 * Corsair's tool shapes are built with its own zod v4 instance, which can't be
 * composed with this project's zod. The three tool inputs are small and
 * stable, so they are mirrored here verbatim and the args passed through to
 * Corsair's handlers unchanged.
 */
const inputSchemas = {
  list_operations: z.object({
    plugin: z
      .string()
      .optional()
      .describe("Plugin ID to filter by: 'gmail' or 'googlecalendar'"),
    type: z
      .string()
      .optional()
      .describe("Operation type: 'api' (default), 'webhooks', or 'db'"),
  }),
  get_schema: z.object({
    path: z
      .string()
      .describe(
        "Full dot-path from list_operations, e.g. 'gmail.api.messages.list'"
      ),
  }),
  run_script: z.object({
    code: z
      .string()
      .describe(
        "Async JS script with `corsair` in scope. Return the value you want. Example:\n" +
          "const result = await corsair.gmail.api.messages.list({ q: 'is:unread', maxResults: 10 });\n" +
          "return result.messages;"
      ),
  }),
};

type CorsairToolResult = {
  content?: Array<{ type: string; text?: string }>;
  isError?: boolean;
};

/**
 * Builds the AI SDK tool set backed by Corsair for one user. The Corsair
 * client handed to the handlers is tenant-scoped, so every operation a script
 * runs uses this user's credentials and nothing else — run_script executes
 * against exactly the client passed here.
 */
type CorsairHandler = (
  args: Record<string, unknown>
) => Promise<CorsairToolResult>;

async function runHandler(handler: CorsairHandler, args: Record<string, unknown>) {
  const result = await handler(args);
  const text = (result.content ?? [])
    .map((c) =>
      c.type === "text" && c.text != null ? c.text : JSON.stringify(c)
    )
    .join("\n");
  return result.isError ? `Tool error: ${text}` : text;
}

export function corsairTools(userId: string): ToolSet {
  const tenantClient = getCorsair().withTenant(userId);
  const defs = buildCorsairToolDefs({ corsair: tenantClient, setup: false });
  const byName = new Map(
    defs.map((def) => [
      def.name,
      { description: def.description, handler: def.handler },
    ])
  );

  const tools: ToolSet = {};
  for (const name of Object.keys(inputSchemas) as Array<
    keyof typeof inputSchemas
  >) {
    const def = byName.get(name);
    if (!def) continue;
    tools[name] = tool({
      description: def.description,
      inputSchema: inputSchemas[name],
      execute: (input: Record<string, unknown>) => runHandler(def.handler, input),
    });
  }
  return tools;
}
