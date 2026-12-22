import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  ChevronRight,
  Megaphone,
  ShieldCheck,
  Swords,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import {
  useAnnouncements,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type AppNotification,
  type NotificationCategory,
} from "@courtflex/api";
import { cn, ErrorState, Sheet, Skeleton, useToast } from "@courtflex/ui";

const SEEN_KEY = "courtflex-dismissed-announcements";
const MAX_SEEN = 100;

type FeedCategory = NotificationCategory | "announcements";
type FeedFilter = "all" | "play" | "bookings" | "community" | "updates";

interface FeedItem {
  id: string;
  kind: "notification" | "announcement";
  category: FeedCategory;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
  tone?: "info" | "warning";
}

const filters: Array<{ key: FeedFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "play", label: "Play" },
  { key: "bookings", label: "Bookings" },
  { key: "community", label: "Community" },
  { key: "updates", label: "Updates" },
];

const categoryMeta: Record<FeedCategory, { label: string; icon: typeof Bell; tone: string }> = {
  announcements: {
    label: "CourtFlex update",
    icon: Megaphone,
    tone: "border-field/25 bg-field/10 text-success",
  },
  bookings: {
    label: "Booking",
    icon: CalendarCheck,
    tone: "border-ball/25 bg-ball/10 text-accent",
  },
  matches: {
    label: "Match",
    icon: Swords,
    tone: "border-field/25 bg-field/10 text-success",
  },
  tournaments: {
    label: "Tournament",
    icon: Trophy,
    tone: "border-ball/25 bg-ball/10 text-accent",
  },
  clubs: {
    label: "Club",
    icon: Users,
    tone: "border-line/20 bg-court-raised/70 text-line",
  },
  friends: {
    label: "Social",
    icon: UserRound,
    tone: "border-field/25 bg-field/10 text-success",
  },
  platform: {
    label: "CourtFlex",
    icon: ShieldCheck,
    tone: "border-field/25 bg-field/10 text-success",
  },
};

function readSeen(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as unknown;
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function persistSeen(ids: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-MAX_SEEN)));
  } catch {
    // Storage can be unavailable in private windows; the in-memory state still works.
  }
}

function timeAgo(iso: string) {
  const diff = Math.max(Date.now() - new Date(iso).getTime(), 0);
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

function matchesFilter(item: FeedItem, filter: FeedFilter) {
  if (filter === "all") return true;
  if (filter === "play") return item.category === "matches" || item.category === "tournaments";
  if (filter === "community") return item.category === "clubs" || item.category === "friends";
  if (filter === "updates") return item.category === "announcements" || item.category === "platform";
  return item.category === "bookings";
}

function PartialError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="status"
      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-signal-amber/25 bg-signal-amber/8 px-3.5 py-2.5 text-xs text-signal-amber"
    >
      <span>Some updates couldn't load.</span>
      <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-4">
        Try again
      </button>
    </div>
  );
}

function notificationItem(notification: AppNotification): FeedItem {
  return {
    id: `notification:${notification.id}`,
    kind: "notification",
    category: notification.category,
    title: notification.title,
    body: notification.body,
    link: notification.link,
    read: !!notification.read_at,
    createdAt: notification.created_at,
  };
}

interface NotificationCenterValue {
  openCenter: () => void;
  unread: number;
}

const NotificationCenterContext = createContext<NotificationCenterValue | null>(null);

function useNotificationCenter() {
  const value = useContext(NotificationCenterContext);
  if (!value) throw new Error("NotificationCenter must be used inside NotificationCenterProvider.");
  return value;
}

/** One inbox for personal notifications and platform announcements. */
export function NotificationCenterProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const inbox = useNotifications();
  const announcements = useAnnouncements("players");
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [seen, setSeen] = useState<string[]>(readSeen);

  const markAnnouncementSeen = useCallback((id: string) => {
    setSeen((current) => {
      if (current.includes(id)) return current;
      const next = [...current, id].slice(-MAX_SEEN);
      persistSeen(next);
      return next;
    });
  }, []);

  const items = useMemo(() => {
    const notifications = (inbox.data?.items ?? []).map(notificationItem);
    const updates: FeedItem[] = (announcements.data ?? []).map((announcement) => ({
      id: `announcement:${announcement.id}`,
      kind: "announcement",
      category: "announcements",
      title: announcement.title,
      body: announcement.message,
      link: null,
      read: seen.includes(announcement.id),
      createdAt: announcement.starts_at,
      tone: announcement.tone,
    }));
    return [...notifications, ...updates].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [inbox.data, announcements.data, seen]);

  const unreadAnnouncements = (announcements.data ?? []).filter(
    (announcement) => !seen.includes(announcement.id),
  ).length;
  const unread = (inbox.data?.unread ?? 0) + unreadAnnouncements;
  const loading = items.length === 0 && (inbox.isPending || announcements.isPending);
  const visible = items.filter((item) => matchesFilter(item, filter));

  const openCenter = () => {
    setFilter("all");
    setOpen(true);
  };

  const openItem = (item: FeedItem) => {
    if (item.kind === "announcement") {
      markAnnouncementSeen(item.id.replace(/^announcement:/, ""));
      return;
    }
    if (!item.read) {
      markRead.mutate(item.id.replace(/^notification:/, ""), {
        onError: (error) => toast({ tone: "error", message: error.message }),
      });
    }
    if (item.link) {
      setOpen(false);
      // Bare `/open-play/:id` alerts target the session detail screen in the player app,
      // while `/open-play/:id/courts/:cid/score` and `/open-play/:id/matches/:mid` route directly.
      navigate(item.link.replace(/^\/open-play\/(\d+)$/, "/sessions/$1"));
    }
  };

  const markEverythingRead = () => {
    const announcementIds = (announcements.data ?? []).map((announcement) => announcement.id);
    if (announcementIds.length > 0) {
      setSeen((current) => {
        const next = [...new Set([...current, ...announcementIds])].slice(-MAX_SEEN);
        persistSeen(next);
        return next;
      });
    }
    if ((inbox.data?.unread ?? 0) > 0) {
      markAllRead.mutate(undefined, {
        onError: (error) => toast({ tone: "error", message: error.message }),
      });
    }
  };

  const retry = () => {
    void inbox.refetch();
    void announcements.refetch();
  };

  return (
    <NotificationCenterContext.Provider value={{ openCenter, unread }}>
      {children}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        description="Booking changes, match results, club news and CourtFlex updates."
        footer={
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-medium text-line-dim">
              {unread > 0 ? `${unread} unread` : "You're all caught up"}
            </p>
            <button
              type="button"
              onClick={markEverythingRead}
              disabled={unread === 0 || markAllRead.isPending}
              className={cn(
                "inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition sm:h-10",
                unread === 0
                  ? "cursor-default border border-line/12 bg-court-deep/20 text-line-dim"
                  : "bg-ball text-ball-ink hover:bg-ball-bright disabled:cursor-wait disabled:opacity-70",
              )}
            >
              <CheckCheck className="size-4" aria-hidden />
              {unread === 0 ? "All read" : "Mark all read"}
            </button>
          </div>
        }
      >
        <div className="flex min-h-full flex-col">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter notifications">
            {filters.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={filter === option.key}
                onClick={() => setFilter(option.key)}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center rounded-full border px-3 text-[0.68rem] font-semibold transition",
                  filter === option.key
                    ? "border-ball/40 bg-ball/12 text-accent"
                    : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/25 hover:text-line",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-5 min-h-0 flex-1">
            {loading ? (
              <div className="flex flex-col gap-2.5" aria-label="Loading notifications">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 rounded-2xl border border-line/8 bg-court-deep/20 p-3.5">
                    <Skeleton className="size-10 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <Skeleton className="h-3 w-24 rounded-full" />
                      <Skeleton className="mt-2 h-4 w-3/4 rounded-full" />
                      <Skeleton className="mt-2 h-3 w-full rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : inbox.error && announcements.error ? (
              <ErrorState message="We couldn't load your notifications." onRetry={retry} />
            ) : visible.length === 0 ? (
              <>
                {(inbox.error || announcements.error) && <PartialError onRetry={retry} />}
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <span className="grid size-12 place-items-center rounded-full border border-field/20 bg-field/10 text-success">
                    <Bell className="size-5" aria-hidden />
                  </span>
                  <p className="mt-4 font-semibold">
                    {items.length === 0 ? "You're all caught up." : "Nothing in this filter."}
                  </p>
                  <p className="mt-1 max-w-xs text-sm leading-relaxed text-line-dim">
                    {items.length === 0
                      ? "Bookings, match results, club activity and CourtFlex updates will land here."
                      : "Try another filter to see the rest of your notifications."}
                  </p>
                </div>
              </>
            ) : (
              <>
                {(inbox.error || announcements.error) && <PartialError onRetry={retry} />}
                <ul className="flex flex-col gap-2">
                  {visible.map((item) => {
                    const meta = categoryMeta[item.category];
                    const Icon = meta.icon;
                    const warning = item.tone === "warning";
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => openItem(item)}
                          className={cn(
                            "group flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition",
                            item.read
                              ? "border-line/8 bg-court-deep/15 hover:border-line/18 hover:bg-court-raised/25"
                              : "border-line/15 bg-court-deep/35 shadow-[0_14px_36px_-30px_rgb(0_0_0/0.9)] hover:border-line/25 hover:bg-court-raised/30",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-10 shrink-0 place-items-center rounded-xl border",
                              warning
                                ? "border-signal-amber/25 bg-signal-amber/10 text-signal-amber"
                                : meta.tone,
                            )}
                          >
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span
                                className={cn(
                                  "text-[0.6rem] font-bold tracking-[0.1em] uppercase",
                                  warning ? "text-signal-amber" : "text-line-dim",
                                )}
                              >
                                {warning ? "Important" : meta.label}
                              </span>
                              <span className="size-0.5 rounded-full bg-line-dim/60" aria-hidden />
                              <time className="text-[0.68rem] text-line-dim" dateTime={item.createdAt}>
                                {timeAgo(item.createdAt)}
                              </time>
                              {!item.read && <span className="sr-only">Unread.</span>}
                            </span>
                            <span
                              className={cn(
                                "mt-1 block text-sm leading-snug font-semibold tracking-[-0.01em]",
                                !item.read && "text-line",
                              )}
                            >
                              {item.title}
                            </span>
                            <span
                              className={cn(
                                "mt-1 block text-xs leading-relaxed",
                                item.kind === "announcement" ? "text-line/70" : "line-clamp-2 text-line-dim",
                              )}
                            >
                              {item.body}
                            </span>
                          </span>
                          <span className="mt-1 flex shrink-0 items-center gap-1.5">
                            {!item.read && <span className="size-2 rounded-full bg-ball" aria-hidden />}
                            {item.link && (
                              <ChevronRight
                                className="size-4 text-line-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                                aria-hidden
                              />
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      </Sheet>
    </NotificationCenterContext.Provider>
  );
}

export function NotificationBell({ className }: { className?: string }) {
  const { openCenter, unread } = useNotificationCenter();
  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
  return (
    <button
      type="button"
      onClick={openCenter}
      aria-label={label}
      title="Notifications"
      aria-haspopup="dialog"
      className={cn(
        "relative grid size-11 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/50 text-line-dim transition hover:border-ball/35 hover:bg-ball/10 hover:text-accent",
        className,
      )}
    >
      <Bell className="size-[1.15rem]" aria-hidden />
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-ball px-1 text-[0.62rem] font-extrabold text-ball-ink ring-2 ring-court-surface">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
