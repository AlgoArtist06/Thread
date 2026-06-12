"use client";

import type { UIMessage } from "ai";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const toolLabels: Record<string, string> = {
  list_operations: "Looking up available actions",
  get_schema: "Checking how to do that",
  run_script: "Working in Gmail & Calendar",
};

type ToolPart = {
  type: string;
  state?: string;
  errorText?: string;
};

function ToolChip({ part }: { part: ToolPart }) {
  const name = part.type.replace(/^tool-/, "");
  const label = toolLabels[name] ?? name;
  const running =
    part.state === "input-streaming" || part.state === "input-available";
  const failed = part.state === "output-error";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
        failed
          ? "border-error/25 bg-error-tint text-error"
          : "border-line bg-paper-deep text-ink-soft"
      }`}
    >
      {running ? (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
      ) : failed ? (
        <span className="h-1.5 w-1.5 rounded-full bg-error" />
      ) : (
        <svg viewBox="0 0 16 16" className="h-3 w-3 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      )}
      {running ? `${label}…` : failed ? `${label} failed` : label}
    </span>
  );
}

export function ChatMessage({ message }: { message: UIMessage }) {
  if (message.role === "user") {
    const text = message.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("");
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-sm whitespace-pre-wrap text-paper">
          {text}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-xs text-paper italic">
        t
      </div>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        {message.parts.map((part, i) => {
          if (part.type === "text") {
            return (
              <div
                key={i}
                className="prose prose-sm max-w-none prose-headings:font-serif prose-headings:font-medium prose-headings:text-ink prose-p:leading-relaxed prose-p:text-ink prose-a:text-accent prose-a:decoration-accent/40 prose-strong:text-ink prose-code:rounded prose-code:bg-paper-deep prose-code:px-1 prose-code:py-0.5 prose-code:text-ink prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-line prose-pre:bg-paper-deep prose-pre:text-ink prose-li:text-ink prose-table:text-ink prose-th:text-ink-soft prose-hr:border-line prose-blockquote:border-l-accent/40 prose-blockquote:text-ink-soft"
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {part.text}
                </ReactMarkdown>
              </div>
            );
          }
          if (part.type.startsWith("tool-") || part.type === "dynamic-tool") {
            return <ToolChip key={i} part={part} />;
          }
          return null;
        })}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-xs text-paper italic">
        t
      </div>
      <div className="flex items-center gap-1 pt-2">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-faint"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
