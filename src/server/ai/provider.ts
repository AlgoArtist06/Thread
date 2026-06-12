import { google } from "@ai-sdk/google";

import { env } from "~/env";

/**
 * Whether the assistant can run: it needs the Gemini API key for the LLM and
 * the Corsair KEK for the integration credential store.
 */
export const assistantEnabled = Boolean(
  env.GOOGLE_GENERATIVE_AI_API_KEY && env.CORSAIR_KEK
);

/**
 * The single place the LLM provider is chosen. Gemini 2.5 Flash is used for
 * its generous free tier (API key from https://aistudio.google.com/apikey, no
 * card required) with native tool calling and streaming. To swap providers,
 * return a different model here (e.g. `anthropic("claude-sonnet-4-6")` from
 * @ai-sdk/anthropic) — the rest of the app only depends on the AI SDK's
 * LanguageModel interface.
 */
export function chatModel() {
  return google("gemini-2.5-flash");
}
