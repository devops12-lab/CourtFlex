import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Building2,
  ChevronLeft,
  ClipboardCheck,
  ChevronRight,
  CreditCard,
  Megaphone,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AuditEntry } from "@courtflex/api";
import { useAuditLog } from "@courtflex/api";
import { Button, cn, EmptyState, ErrorState, Field, Input, Select, Skeleton } from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { TZ } from "../../shared/time";

const types: Array<{ value: string; label: string }> = [
  { value: "", label: "Everything" },
  { value: "access", label: "Sign-ins" },
  { value: "venue", label: "Venues" },
  { value: "club", label: "Clubs" },
  { value: "user", label: "Users" },
  { value: "billing", label: "Billing" },
  { value: "competition", label: "Competition" },
  { value: "plan", label: "Plans" },
  { value: "announcement", label: "Announcements" },
  { value: "advertisement", label: "Advertisements" },
  { value: "settings", label: "Settings" },
];

/** What each kind of subject looks like, and where it lives in the admin portal. */
const subjects: Record<
  AuditEntry["target"]["type"],
  { label: string; icon: LucideIcon; to?: (id: string) => string }
> = {
  venue: { label: "Venue", icon: Building2, to: (id) => `/venues/${id}` },
  club: { label: "Club", icon: Users, to: (id) => `/clubs/${id}` },
  user: { label: "Account", icon: UserRound, to: (id) => `/users/${id}` },
  plan: { label: "Plan", icon: CreditCard, to: () => "/billing?tab=plans" },
  subscription: { label: "Subscription", icon: Receipt, to: () => "/billing?tab=subscriptions" },
  announcement: { label: "Announcement", icon: Megaphone, to: () => "/announcements" },
  advertisement: { label: "Advertisement", icon: Sparkles, to: () => "/advertisements" },
  settings: { label: "Settings", icon: Settings, to: () => "/settings" },
  match: { label: "Match", icon: Trophy },
  organizer: { label: "Organizer", icon: ClipboardCheck, to: () => "/organizer-requests" },
  access: { label: "Access", icon: ShieldCheck },
};

/**
 * How an entry's monogram reads: green for decisions that open things up, red for ones that
 * close them, amber for changes in place, and grey for the rest.
 */
function auditTone(action: string) {
  const verb = action.slice(action.lastIndexOf(".") + 1);
  if (/(suspend|delet|void|revers|fail|denied|reject|end)/.test(verb))
    return "border-signal-red/25 bg-signal-red/8 text-signal-red";
  if (/(creat|post|paid|approv|reactivat|success)/.test(verb))
    return "border-field/25 bg-field/10 text-success";
  if (/(updat|edit|adjust|extend|chang|kept)/.test(verb))
    return "border-signal-amber/30 bg-signal-amber/10 text-signal-amber";
  return "border-line/15 bg-court-raised/40 text-line-dim";
}

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dayLong = new Intl.DateTimeFormat("en-PH", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
});
const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });
const clock = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: TZ });

/** "Today", "Yesterday", then the long date, all in Manila time. */
function dayLabel(date: Date) {
  const now = new Date();
  if (dayKey.format(date) === dayKey.format(now)) return "Today";
  if (dayKey.format(date) === dayKey.format(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  return dayLong.format(date);
}

/** Entries arrive newest first; keep them in one block per Manila day. */
function groupByDay(entries: AuditEntry[]) {
  const days: Array<{ key: string; label: string; entries: AuditEntry[] }> = [];
  for (const entry of entries) {
    const at = new Date(entry.at);
    const key = dayKey.format(at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.entries.push(entry);
    else days.push({ key, label: dayLabel(at), entries: [entry] });
  }
  return days;
}

function ClearFilters({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
    >
      <X className="size-3.5" aria-hidden />
      Clear filters
    </button>
  );
}

function Entry({ entry }: { entry: AuditEntry }) {
  const subject = subjects[entry.target.type];
  const Icon = subject.icon;
  const to = subject.to?.(entry.target.id) ?? null;
  return (
    <li className="flex gap-3.5 px-4 py-4 sm:px-5">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border",
          auditTone(entry.action),
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-relaxed font-semibold break-words">
          {to ? (
            <Link to={to} className="transition-colors hover:text-accent">
              {entry.summary}
            </Link>
          ) : (
            entry.summary
          )}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-line-dim">
          <span className="font-medium text-line/80">{entry.actor.name}</span>
          {entry.actor.role && (
            <span className="rounded-full border border-line/15 bg-court-raised/40 px-1.5 py-0.5 text-[0.63rem] font-semibold text-line-dim">
              {entry.actor.role}
            </span>
          )}
          <span aria-hidden>·</span>
          <time dateTime={entry.at} title={when.format(new Date(entry.at))}>
            {clock.format(new Date(entry.at))}
          </time>
          <span aria-hidden>·</span>
          <span>{subject.label}</span>
        </p>
        {entry.reason && (
          <p className="mt-2 border-l-2 border-signal-amber/50 pl-2.5 text-xs leading-relaxed text-line-dim">
            <span className="font-semibold text-signal-amber">Why: </span>
            {entry.reason}
          </p>
        )}
      </div>
    </li>
  );
}

function FeedSkeleton() {
  return (
    <div className="app-card divide-y divide-line/10 overflow-hidden" aria-busy="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-3.5 px-4 py-4 sm:px-5">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
            <Skeleton className="mt-2.5 h-2.5 w-48 max-w-full rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AuditLogPage() {
  const [params, setParams] = useSearchParams();
  const type = params.get("type") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const [q, setQ] = useState(params.get("q") ?? "");
  const [search, setSearch] = useState(q.trim());
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const current = params.get("q") ?? "";
  useEffect(() => {
    if (search === current) return;
    setParams(
      () => {
        // From the address as it is now, so quick changes in a row don't undo each other.
        const p = new URLSearchParams(window.location.search);
        if (search) p.set("q", search);
        else p.delete("q");
        p.delete("page");
        return p;
      },
      { replace: true },
    );
  }, [search, current, setParams]);
  const set = (key: string, value: string) =>
    setParams(() => {
      // From the address as it is now, so quick changes in a row don't undo each other.
      const p = new URLSearchParams(window.location.search);
      if (value) p.set(key, value);
      else p.delete(key);
      if (key !== "page") p.delete("page");
      return p;
    });
  const clear = () => {
    setQ("");
    setSearch("");
    setParams(() => new URLSearchParams(), { replace: true });
  };

  const log = useAuditLog({ q: search, type, page });
  const data = log.data;
  const days = useMemo(() => groupByDay(data?.entries ?? []), [data]);
  const shown = data?.entries.length ?? 0;
  const filtered = Boolean(type || search);
  const typeLabel = types.find((t) => t.value === type)?.label;

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <ScrollText className="size-3.5" aria-hidden />
                Accountability
              </p>
              <h1 className="app-page-title mt-2">Audit log</h1>
              <p className="mt-1.5 max-w-prose text-sm text-line-dim">
                Every action across CourtFlex, by every role, newest first. Entries can't be edited or
                removed.
              </p>
            </div>
            <span className="app-kicker">
              <ShieldCheck className="size-3.5" aria-hidden />
              Read-only
            </span>
          </div>
          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Entries" value={data ? data.total : "—"} />
            <HeroStat label="On this page" value={data ? shown : "—"} />
            <HeroStat label="Page" value={data ? `${data.page} of ${data.pages}` : "—"} />
          </dl>
        </div>
      </section>

      <div className="app-card flex flex-col gap-4 p-4 sm:flex-row sm:items-end">
        <div className="relative sm:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Search the audit log"
            className="pl-9"
            placeholder="What, who or why"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Field label="Show" className="sm:w-56">
          {(p) => (
            <Select {...p} value={type} onChange={(e) => set("type", e.target.value)}>
              {types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {log.error
            ? ""
            : log.isPending
              ? "Loading entries…"
              : shown === 0
                ? "No entries match"
                : `Showing ${shown} of ${data?.total ?? shown} entries${
                    typeLabel ? ` · ${typeLabel.toLowerCase()}` : ""
                  }`}
        </p>
        {filtered && <ClearFilters onClick={clear} />}
      </div>

      {log.error ? (
        <ErrorState message={log.error.message} onRetry={() => log.refetch()} />
      ) : log.isPending ? (
        <FeedSkeleton />
      ) : shown === 0 ? (
        <EmptyState
          title={filtered ? "Nothing matches that search" : "The log is empty"}
          body={
            filtered
              ? "Try other words, show everything, or clear the filters to see the whole log."
              : "Nothing has been changed from the admin portal yet. Every action taken here lands in this log."
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ol className="flex flex-col gap-6">
          {days.map((day) => (
            <li key={day.key}>
              <h2 className="mb-2 flex items-center gap-2 px-1 text-[0.62rem] font-semibold tracking-[0.1em] text-line-dim uppercase">
                {day.label}
                <span aria-hidden className="h-px flex-1 bg-line/10" />
                <span className="text-[0.62rem] font-medium tracking-normal normal-case">
                  {day.entries.length} {day.entries.length === 1 ? "entry" : "entries"}
                </span>
              </h2>
              <ol className="app-card divide-y divide-line/10 overflow-hidden">
                {day.entries.map((entry) => (
                  <Entry key={entry.id} entry={entry} />
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}

      {data && data.pages > 1 && (
        <nav aria-label="Audit log pages" className="flex items-center justify-between gap-3">
          <Button
            size="sm"
            disabled={data.page <= 1 || log.isFetching}
            onClick={() => set("page", String(data.page - 1))}
          >
            <ChevronLeft className="size-4" aria-hidden />
            Newer
          </Button>
          <span className="text-xs text-line-dim">
            Page <span className="font-semibold text-line">{data.page}</span> of {data.pages}
          </span>
          <Button
            size="sm"
            disabled={data.page >= data.pages || log.isFetching}
            onClick={() => set("page", String(data.page + 1))}
          >
            Older
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      )}
    </div>
  );
}
