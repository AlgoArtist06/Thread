"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import type { IntegrationStatus } from "~/server/integrations";
import type { Folder } from "~/server/mail/service";

export type ComposeDraft = {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  /** Threading fields, set when replying. */
  threadId?: string;
  inReplyTo?: string;
  references?: string;
  /** Quoted original rendered under the editor for replies/forwards. */
  quoteHtml?: string;
};

type MailState = {
  user: { name: string; email: string };
  integrations: IntegrationStatus;
  assistantEnabled: boolean;
  folder: Folder;
  search: string;
  setSearch: (value: string) => void;
  selectedThreadId: string | null;
  selectThread: (threadId: string | null) => void;
  /** Thread ids currently rendered in the list, used by j/k navigation. */
  threadIds: string[];
  setThreadIds: (ids: string[]) => void;
  compose: ComposeDraft | null;
  openCompose: (draft?: Partial<ComposeDraft>) => void;
  closeCompose: () => void;
  paletteOpen: boolean;
  setPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copilotOpen: boolean;
  setCopilotOpen: React.Dispatch<React.SetStateAction<boolean>>;
  /** Set by the command palette to pre-fill the copilot with a question. */
  copilotPrompt: string | null;
  askCopilot: (prompt: string) => void;
  consumeCopilotPrompt: () => string | null;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
};

const MailContext = createContext<MailState | null>(null);

export function useMail() {
  const ctx = useContext(MailContext);
  if (!ctx) throw new Error("useMail must be used inside MailProvider");
  return ctx;
}

const EMPTY_DRAFT: ComposeDraft = {
  to: "",
  cc: "",
  bcc: "",
  subject: "",
  body: "",
};

export function MailProvider({
  user,
  integrations,
  assistantEnabled,
  folder,
  children,
}: {
  user: { name: string; email: string };
  integrations: IntegrationStatus;
  assistantEnabled: boolean;
  folder: Folder;
  children: React.ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [threadIds, setThreadIds] = useState<string[]>([]);
  const [compose, setCompose] = useState<ComposeDraft | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotPrompt, setCopilotPrompt] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectThread = useCallback((threadId: string | null) => {
    setSelectedThreadId(threadId);
  }, []);

  const openCompose = useCallback((draft?: Partial<ComposeDraft>) => {
    setCompose({ ...EMPTY_DRAFT, ...draft });
  }, []);

  const askCopilot = useCallback((prompt: string) => {
    setCopilotPrompt(prompt);
    setCopilotOpen(true);
  }, []);

  const consumeCopilotPrompt = useCallback(() => {
    const prompt = copilotPrompt;
    setCopilotPrompt(null);
    return prompt;
  }, [copilotPrompt]);

  const value = useMemo<MailState>(
    () => ({
      user,
      integrations,
      assistantEnabled,
      folder,
      search,
      setSearch,
      selectedThreadId,
      selectThread,
      threadIds,
      setThreadIds,
      compose,
      openCompose,
      closeCompose: () => setCompose(null),
      paletteOpen,
      setPaletteOpen,
      copilotOpen,
      setCopilotOpen,
      copilotPrompt,
      askCopilot,
      consumeCopilotPrompt,
      searchInputRef,
    }),
    [
      user,
      integrations,
      assistantEnabled,
      folder,
      search,
      selectedThreadId,
      selectThread,
      threadIds,
      compose,
      openCompose,
      paletteOpen,
      copilotOpen,
      copilotPrompt,
      askCopilot,
      consumeCopilotPrompt,
    ]
  );

  return <MailContext.Provider value={value}>{children}</MailContext.Provider>;
}
