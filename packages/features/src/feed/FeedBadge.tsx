import { useMemo } from "react";
import { feedUnreadLabel, useFeedUnreadCount, useMe } from "@courtflex/api";

/**
 * How many posts and ads are new since this person last opened the feed, for
 * the Feed link in every menu. Nothing for visitors, or when there's nothing new.
 */
export function useFeedBadge(): { text?: string; label?: string } {
  const me = useMe();
  const unread = useFeedUnreadCount(!!me.data);
  const text = feedUnreadLabel(unread.data);
  return useMemo(
    () =>
      text
        ? { text, label: `${text} new ${text === "1" ? "advertisement" : "advertisements"} in the community feed` }
        : {},
    [text],
  );
}

/** The count over a phone tab's icon. */
export function TabCountBadge({ text, label }: { text?: string; label?: string }) {
  if (!text) return null;
  return (
    <span
      role="status"
      aria-label={label}
      className="absolute -top-1 -right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-ball px-1 text-[0.625rem] leading-none font-extrabold text-ball-ink tabular-nums ring-2 ring-court-surface"
    >
      {text}
    </span>
  );
}
