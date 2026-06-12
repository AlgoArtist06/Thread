"use client";

import { useCallback } from "react";

import type { ThreadAction } from "~/server/mail/service";
import { api } from "~/trpc/react";
import { useMail } from "./store";
import { useToast } from "./toast";

/**
 * Thread mutations with optimistic cache updates so archive/star/read feel
 * instant. Removal-type actions drop the row from the current folder's list
 * immediately; the server result reconciles via invalidation on settle.
 */
export function useThreadActions() {
  const utils = api.useUtils();
  const { folder, search, selectedThreadId, selectThread, threadIds } =
    useMail();
  const { toast } = useToast();

  const listKey = { folder, search: search || undefined };

  const modify = api.mail.modify.useMutation({
    onMutate: async ({ threadId, action }) => {
      await utils.mail.list.cancel(listKey);
      const previous = utils.mail.list.getInfiniteData(listKey);

      const removes =
        action === "trash" ||
        (action === "archive" &&
          ["inbox", "priority", "unread"].includes(folder)) ||
        (action === "unstar" && folder === "starred") ||
        (action === "read" && folder === "unread");

      utils.mail.list.setInfiniteData(listKey, (data) => {
        if (!data) return data;
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: removes
              ? page.items.filter((item) => item.threadId !== threadId)
              : page.items.map((item) =>
                  item.threadId === threadId
                    ? {
                        ...item,
                        unread:
                          action === "unread"
                            ? true
                            : action === "read"
                              ? false
                              : item.unread,
                        starred:
                          action === "star"
                            ? true
                            : action === "unstar"
                              ? false
                              : item.starred,
                      }
                    : item
                ),
          })),
        };
      });

      // Move selection off a row that is about to disappear.
      if (removes && selectedThreadId === threadId) {
        const index = threadIds.indexOf(threadId);
        selectThread(
          threadIds[index + 1] ?? threadIds[index - 1] ?? null
        );
      }

      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous) {
        utils.mail.list.setInfiniteData(listKey, context.previous);
      }
      toast("Action failed", error.message);
    },
    onSettled: () => {
      void utils.mail.list.invalidate();
      void utils.mail.counts.invalidate();
    },
  });

  const act = useCallback(
    (threadId: string, action: ThreadAction) =>
      modify.mutate({ threadId, action }),
    [modify]
  );

  return { act, isPending: modify.isPending };
}
