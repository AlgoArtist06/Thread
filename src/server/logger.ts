import { isProduction } from "~/server/config";

/**
 * Structured logging for all server code. In production every line is a
 * single JSON object (machine-parseable by Vercel log drains / Datadog /
 * Axiom); in development it stays human-readable.
 *
 * Rules:
 * - Never log tokens, message bodies, or email content. Log ids and counts.
 * - Pass context as a flat object, not interpolated into the message.
 */

type Level = "debug" | "info" | "warn" | "error";

export type LogContext = Record<string, unknown>;

/**
 * Hook for an error-monitoring service (Sentry, etc.). Wire it once at
 * startup via `setErrorReporter`; every `log.error` flows through it.
 */
type ErrorReporter = (
  message: string,
  error: unknown,
  context: LogContext
) => void;

let errorReporter: ErrorReporter | null = null;

export function setErrorReporter(reporter: ErrorReporter) {
  errorReporter = reporter;
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      // Stacks are only useful (and only safe to emit verbosely) outside prod
      // log volume constraints; keep the top frames.
      stack: error.stack?.split("\n").slice(0, 6).join("\n"),
    };
  }
  return { message: String(error) };
}

function emit(level: Level, scope: string, message: string, context: LogContext) {
  if (level === "debug" && isProduction) return;

  if (isProduction) {
    const line = JSON.stringify({
      level,
      scope,
      message,
      time: new Date().toISOString(),
      ...context,
    });
    // console is the transport on serverless platforms; stderr for errors so
    // platform log filters classify them correctly.
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
    return;
  }

  const suffix = Object.keys(context).length
    ? ` ${JSON.stringify(context)}`
    : "";
  const text = `[${scope}] ${message}${suffix}`;
  if (level === "error") console.error(text);
  else if (level === "warn") console.warn(text);
  else console.log(text);
}

export function createLogger(scope: string) {
  return {
    debug: (message: string, context: LogContext = {}) =>
      emit("debug", scope, message, context),
    info: (message: string, context: LogContext = {}) =>
      emit("info", scope, message, context),
    warn: (message: string, context: LogContext = {}) =>
      emit("warn", scope, message, context),
    error: (message: string, error?: unknown, context: LogContext = {}) => {
      emit("error", scope, message, {
        ...context,
        ...(error !== undefined ? { error: serializeError(error) } : {}),
      });
      if (error !== undefined) errorReporter?.(message, error, context);
    },
  };
}

export type Logger = ReturnType<typeof createLogger>;
