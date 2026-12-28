import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  Wallet,
} from "lucide-react";
import {
  formatMoney,
  useAdminInvoices,
  useAnnouncements,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type AppNotification,
  type NotificationCategory,
} from "@courtflex/api";
import { cn, ErrorState, Sheet, Skeleton, useToast } from "@courtflex/ui";

/**
 * The notification bell for the staff-side apps: one bell, two audiences.
 * `venue` is the staff and owner portal (their venue's alerts plus CourtFlex
 * news); `platform` is the Super Admin portal (signups, disputes, platform
 * alerts). The player app keeps its own version.
 */

export type InboxScope = "venue" | "platform";

type FeedCategory = NotificationCategory | "announcements" | "payments";

interface FeedItem {
  id: string;
  kind: "notification" | "announcement" | "payment";
  category: FeedCategory;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
  tone?: "info" | "warning";
}

interface FilterOption {
  key: string;
  label: string;
  matches: (item: FeedItem) => boolean;
}

const filters: Record<InboxScope, FilterOption[]> = {
  venue: [
    { key: "all", label: "All", matches: () => true },
    { key: "bookings", label: "Bookings", matches: (item) => item.category === "bookings" },
    {
      key: "updates",
      label: "Updates",
      matches: (item) => item.category === "announcements" || item.category === "platform",
    },
  ],
  platform: [
    { key: "all", label: "All", matches: () => true },
    {
      key: "competition",
      label: "Competition",
      matches: (item) => item.category === "matches" || item.category === "tournaments",
    },
    { key: "venues", label: "Venues", matches: (item) => item.category === "clubs" },
    { key: "payments", label: "Payments", matches: (item) => item.category === "payments" },
    { key: "platform", label: "Platform", matches: (item) => item.category === "platform" },
  ],
};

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
    label: "Venue",
    icon: Users,
    tone: "border-line/20 bg-court-raised/70 text-line",
  },
  friends: {
    label: "Social",
    icon: UserRound,
    tone: "border-field/25 bg-field/10 text-success",
  },
  platform: {
    label: "Platform",
    icon: ShieldCheck,
    tone: "border-field/25 bg-field/10 text-success",
  },
  payments: {
    label: "Payment",
    icon: Wallet,
    tone: "border-signal-amber/25 bg-signal-amber/10 text-signal-amber",
  },
};

const defaults: Record<InboxScope, { description: string; empty: string; emptyBody: string }> = {
  venue: {
    description: "New bookings, cancellations, receipts to review and CourtFlex news.",
    empty: "You're all caught up.",
    emptyBody: "New bookings, cancelled courts and receipts waiting for review land here.",
  },
  platform: {
    description: "Owner payments to check, new venues, disputed results and platform alerts.",
    empty: "Nothing needs you.",
    emptyBody: "Owner payments waiting to be checked, new venue sign-ups and disputes land here.",
  },
};

const paymentMethodLabels: Record<string, string> = {
  gcash: "GCash",
  maya: "Maya",
  cash: "Cash",
  bank_transfer: "Bank transfer",
};

const MAX_SEEN = 100;

function readSeen(key: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function persistSeen(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids.slice(-MAX_SEEN)));
  } catch {
    // Storage can be unavailable in private windows; in-memory state still works.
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

/**
 * A quiet two-note chime for a booking landing, built in the browser so there's
 * no sound file to ship. Browsers hold audio until the page is interacted with,
 * so nothing plays on a background tab until then.
 */
let audioContext: AudioContext | null = null;

function unlockChime() {
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === "suspended") void audioContext.resume();
  } catch {
    // No audio on this device or blocked; the toast still tells them.
  }
}

function playChime() {
  try {
    unlockChime();
    const audio = audioContext;
    if (!audio || audio.state !== "running") return;

    const start = audio.currentTime + 0.02;

    // A soft E6 then A6, low gain and a short tail so it doesn't startle.
    [1318.51, 1760].forEach((frequency, index) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + index * 0.11;

      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.045, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);

      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.32);
    });
  } catch {
    // Playback is a nicety; never let it break the inbox.
  }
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

export interface NotificationInboxConfig {
  scope: InboxScope;
  /** Prefixed to a notification's link, e.g. `/v/my-venue` in the portal. */
  pathPrefix?: string;
  /** Show Super Admin announcements in the feed too, for this audience. */
  audience?: "players" | "owners";
  /**
   * Rewrites a stored link into one this shell can open, e.g. the organizer
   * area's `/organizer/sessions/2/run` for a `/open-play/2` alert.
   */
  resolveLink?: (link: string) => string;
  /** Read the person's own inbox in the platform shell, for a System Admin without the Admin role. */
  personalInbox?: boolean;
}

function useNotificationInbox() {
  const value = useContext(InboxContext);
  if (!value) throw new Error("NotificationBell must be used inside NotificationInboxProvider.");
  return value;
}

interface InboxValue {
  openCenter: () => void;
  unread: number;
}

const InboxContext = createContext<InboxValue | null>(null);

export function NotificationInboxProvider({
  config,
  children,
}: {
  config: NotificationInboxConfig;
  children: ReactNode;
}) {
  const { scope, pathPrefix = "", audience, resolveLink, personalInbox = false } = config;
  const navigate = useNavigate();
  const toast = useToast();
  const admin = scope === "platform" && !personalInbox;
  const inbox = useNotifications({ admin });
  const invoices = useAdminInvoices({ q: "", status: "" }, { enabled: admin, refetchInterval: 30_000 });
  const announcements = useAnnouncements(audience ?? "players", !!audience);
  const markRead = useMarkNotificationRead({ admin });
  const markAllRead = useMarkAllNotificationsRead({ admin });
  const seenKey = `courtflex-seen-announcements-${audience ?? scope}`;
  const paymentSeenKey = "courtflex-seen-payments-platform";
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [seen, setSeen] = useState<string[]>(() => readSeen(seenKey));
  const [paymentSeen, setPaymentSeen] = useState<string[]>(() => readSeen(paymentSeenKey));
  // The bell already ticks every 30 seconds; these make the new arrivals heard.
  const knownIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (scope !== "venue") return;
    const unlock = () => unlockChime();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [scope]);

  useEffect(() => {
    if (!inbox.data) return;

    const rows = inbox.data.items;
    const previous = knownIds.current;
    knownIds.current = new Set(rows.map((row) => row.id));

    // The first load is the backlog, not news: no chime for it.
    if (previous === null || scope !== "venue") return;

    const arrivals = rows.filter(
      (row) => !previous.has(row.id) && row.read_at === null && row.category === "bookings",
    );

    if (arrivals.length === 0) return;

    toast({
      tone: "info",
      message:
        arrivals.length === 1
          ? arrivals[0]!.body
          : `${arrivals.length} new bookings \u2014 ${arrivals[0]!.body}`,
    });
    playChime();
  }, [inbox.data, scope, toast]);

  const markAnnouncementSeen = useCallback(
    (id: string) => {
      setSeen((current) => {
        if (current.includes(id)) return current;
        const next = [...current, id].slice(-MAX_SEEN);
        persistSeen(seenKey, next);
        return next;
      });
    },
    [seenKey],
  );

  const paymentAlerts = useMemo<FeedItem[]>(() => {
    if (!admin) return [];
    return (invoices.data ?? [])
      .filter(
        (invoice) => (invoice.status === "issued" || invoice.status === "overdue") && invoice.payment_method,
      )
      .map((invoice) => {
        const method = invoice.payment_method
          ? (paymentMethodLabels[invoice.payment_method] ?? "Payment")
          : "Payment";
        const reference = invoice.payment_reference?.trim();
        return {
          id: `payment:${invoice.id}`,
          kind: "payment",
          category: "payments",
          title: `${invoice.club_name} says they paid ${formatMoney(invoice.amount)}`,
          body: `${method}${reference ? ` · ref ${reference}` : " · no reference given"}. Check it, then record the payment.`,
          link: "/subscription-payments",
          read: paymentSeen.includes(invoice.id),
          createdAt: invoice.issued_at,
        };
      });
  }, [admin, invoices.data, paymentSeen]);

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
    return [...notifications, ...updates, ...paymentAlerts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [inbox.data, announcements.data, seen, paymentAlerts]);

  const unreadAnnouncements = (announcements.data ?? []).filter(
    (announcement) => !seen.includes(announcement.id),
  ).length;
  const unreadPayments = paymentAlerts.filter((item) => !item.read).length;
  const unread = (inbox.data?.unread ?? 0) + unreadAnnouncements + unreadPayments;
  const loading =
    items.length === 0 &&
    (inbox.isPending || (!!audience && announcements.isPending) || (admin && invoices.isPending));
  const active = filters[scope].find((option) => option.key === filter) ?? filters[scope][0]!;
  const visible = items.filter((item) => active.matches(item));
  const copy = defaults[scope];

  const openCenter = () => {
    setFilter("all");
    setOpen(true);
  };

  const openItem = (item: FeedItem) => {
    if (item.kind === "announcement") {
      markAnnouncementSeen(item.id.replace(/^announcement:/, ""));
      return;
    }

    if (item.kind === "payment") {
      const id = item.id.replace(/^payment:/, "");
      setPaymentSeen((current) => {
        if (current.includes(id)) return current;
        const next = [...current, id].slice(-MAX_SEEN);
        persistSeen(paymentSeenKey, next);
        return next;
      });
      setOpen(false);
      navigate(item.link ?? "/subscription-payments");
      return;
    }

    if (!item.read) {
      markRead.mutate(item.id.replace(/^notification:/, ""), {
        onError: (error) => toast({ tone: "error", message: error.message }),
      });
    }

    if (item.link) {
      setOpen(false);
      // Platform admin app does not mount player live-scoring routes; open them in the main app.
      if (scope === "platform" && /^\/(matches|open-play|sessions|feed)\/|^\/umpire$/.test(item.link)) {
        window.location.assign(item.link);
        return;
      }
      navigate(
        resolveLink
          ? resolveLink(item.link)
          : item.link.startsWith("/")
            ? `${pathPrefix}${item.link}`
            : item.link,
      );
    }
  };

  const markEverythingRead = () => {
    const ids = (announcements.data ?? []).map((announcement) => announcement.id);
    if (ids.length > 0) {
      setSeen((current) => {
        const next = [...new Set([...current, ...ids])].slice(-MAX_SEEN);
        persistSeen(seenKey, next);
        return next;
      });
    }
    const paymentIds = paymentAlerts.map((alert) => alert.id.replace(/^payment:/, ""));
    if (paymentIds.length > 0) {
      setPaymentSeen((current) => {
        const next = [...new Set([...current, ...paymentIds])].slice(-MAX_SEEN);
        persistSeen(paymentSeenKey, next);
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
    if (admin) void invoices.refetch();
    if (audience) void announcements.refetch();
  };

  return (
    <InboxContext.Provider value={{ openCenter, unread }}>
      {children}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        description={copy.description}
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
            {filters[scope].map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={filter === option.key}
                onClick={() => setFilter(option.key)}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center rounded-full border px-3 text-2xs font-semibold transition",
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
            ) : inbox.error && items.length === 0 ? (
              <ErrorState message="We couldn't load your notifications." onRetry={retry} />
            ) : visible.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="grid size-12 place-items-center rounded-full border border-field/20 bg-field/10 text-success">
                  <Bell className="size-5" aria-hidden />
                </span>
                <p className="mt-4 font-semibold">
                  {items.length === 0 ? copy.empty : "Nothing in this filter."}
                </p>
                <p className="mt-1 max-w-xs text-sm leading-relaxed text-line-dim">
                  {items.length === 0 ? copy.emptyBody : "Try another filter to see the rest."}
                </p>
              </div>
            ) : (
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
                                "text-2xs font-bold tracking-[0.1em] uppercase",
                                warning ? "text-signal-amber" : "text-line-dim",
                              )}
                            >
                              {warning ? "Important" : meta.label}
                            </span>
                            <span className="size-0.5 rounded-full bg-line-dim/60" aria-hidden />
                            <time className="text-2xs text-line-dim" dateTime={item.createdAt}>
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
            )}
          </div>
        </div>
      </Sheet>
    </InboxContext.Provider>
  );
}

export function NotificationBell({ className }: { className?: string }) {
  const { openCenter, unread } = useNotificationInbox();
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
        <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-ball px-1 text-2xs font-extrabold text-ball-ink ring-2 ring-court-surface">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
