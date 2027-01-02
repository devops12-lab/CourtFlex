import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { CalendarClock, Info, Megaphone, TriangleAlert, UserRound, Users, X } from "lucide-react";
import type { Announcement, AnnouncementAudience, AnnouncementInput } from "@courtflex/api";
import { ApiError, useAdminAnnouncements, useEndAnnouncement, useSaveAnnouncement } from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Segmented,
  Select,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { Pager, paginate, usePageParam } from "../../shared/pagination";
import { TZ } from "../../shared/time";

const audienceLabels: Record<AnnouncementAudience, string> = {
  players: "Players",
  owners: "Venue owners and staff",
  everyone: "Everyone",
};
/** Where a banner actually lands, in the words on the app's own tabs. */
const audiencePlaces: Record<AnnouncementAudience, string> = {
  players: "Player app",
  owners: "Owner portal",
  everyone: "Everywhere",
};
const statusLabels: Record<Announcement["status"], string> = {
  live: "Showing now",
  scheduled: "Scheduled",
  ended: "Ended",
};
const statusFilters: Array<{ value: "" | Announcement["status"]; label: string }> = [
  { value: "", label: "All" },
  { value: "live", label: "Showing" },
  { value: "scheduled", label: "Scheduled" },
  { value: "ended", label: "Ended" },
];
const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });

/** "2026-11-06T09:30" in Manila time, for a datetime-local input. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
/** A datetime-local value, read as Manila time (UTC+8, no daylight saving). */
const fromLocalInput = (v: string) => (v ? new Date(`${v}:00+08:00`).toISOString() : null);

/** When a banner runs, short enough to sit on one line beside the rest of its details. */
function timing(a: Announcement) {
  const start = when.format(new Date(a.starts_at));
  if (a.status === "scheduled") return `Starts ${start}`;
  if (a.ends_at) return `${start} to ${when.format(new Date(a.ends_at))}`;
  return `From ${start}, until ended`;
}

function StatusBadge({ status }: { status: Announcement["status"] }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap",
        status === "live"
          ? "border-field/60 bg-field/10 text-success"
          : status === "scheduled"
            ? "border-signal-amber/50 text-signal-amber"
            : "border-line/20 text-line-dim",
      )}
    >
      {status === "live" && <span aria-hidden className="size-1.5 rounded-full bg-field" />}
      {statusLabels[status]}
    </span>
  );
}

function ClearFilters({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
    >
      <X className="size-3.5" aria-hidden />
      Clear filter
    </button>
  );
}

function CardsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="app-card overflow-hidden">
          <div className="border-b border-line/10 px-4 py-3.5 sm:px-5">
            <div className="flex gap-3">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3.5 w-48 max-w-full rounded-full" />
                <Skeleton className="mt-2.5 h-2.5 w-72 max-w-full rounded-full" />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <Skeleton className="h-2.5 w-56 max-w-full rounded-full" />
            <Skeleton className="h-2.5 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AnnouncementsPage() {
  const list = useAdminAnnouncements();
  const [params, setParams] = useSearchParams();
  // Only the states the filter offers; anything else in the address reads as "All".
  const asked = params.get("status") ?? "";
  const status = (statusFilters.find((o) => o.value === asked)?.value ?? "") as "" | Announcement["status"];
  const [editing, setEditing] = useState<Announcement | "new" | null>(null);

  const counts = useMemo(() => {
    if (!list.data) return null;
    const next: Record<"all" | Announcement["status"], number> = {
      all: list.data.length,
      live: 0,
      scheduled: 0,
      ended: 0,
    };
    for (const a of list.data) next[a.status] += 1;
    return next;
  }, [list.data]);

  const visible = list.data?.filter((a) => !status || a.status === status) ?? [];
  const { page, setPage } = usePageParam();
  // Banners are tall, so a page of them is shorter than a page of rows.
  const paged = paginate(visible, page, 10);
  const setStatus = (value: string) =>
    setParams(() => {
      const p = new URLSearchParams(window.location.search);
      if (value) p.set("status", value);
      else p.delete("status");
      p.delete("page");
      return p;
    });
  const statusOptions = statusFilters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${o.value ? counts[o.value] : counts.all})` : o.label,
  }));

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Megaphone className="size-3.5" aria-hidden />
                Say it once
              </p>
              <h1 className="app-page-title mt-2">Announcements</h1>
              <p className="mt-1.5 max-w-prose text-sm text-line-dim">
                A banner at the top of the player app, the owner portal, or both. People can dismiss it on
                their device.
              </p>
            </div>
            <div className="flex shrink-0 max-sm:w-full">
              <Button variant="primary" className="max-sm:w-full" onClick={() => setEditing("new")}>
                <Megaphone className="size-4" aria-hidden />
                New announcement
              </Button>
            </div>
          </div>
          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Showing now" value={counts ? counts.live : "—"} />
            <HeroStat label="Scheduled" value={counts ? counts.scheduled : "—"} />
            <HeroStat label="Ended" value={counts ? counts.ended : "—"} />
          </dl>
        </div>
      </section>

      <div className="app-card p-4">
        <Field label="Show" className="sm:w-56">
          {(p) => (
            <Select {...p} value={status} onChange={(e) => setStatus(e.target.value)}>
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.error
            ? ""
            : list.isPending
              ? "Loading announcements…"
              : `${visible.length} ${visible.length === 1 ? "announcement" : "announcements"}${
                  status ? ` · ${statusLabels[status].toLowerCase()}` : ""
                }`}
        </p>
        {status && (
          <ClearFilters
            onClick={() =>
              setParams(() => {
                const p = new URLSearchParams(window.location.search);
                p.delete("status");
                p.delete("page");
                return p;
              })
            }
          />
        )}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <CardsSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          title={status ? "Nothing here right now" : "Nothing announced yet"}
          body={
            status
              ? "No announcement is in that state. Clear the filter to see all of them, or post a new one."
              : "Post a banner when there's news to share: maintenance, a new feature, a price change."
          }
          action={
            status ? (
              <Button
                variant="secondary"
                onClick={() =>
                  setParams(() => {
                    const p = new URLSearchParams(window.location.search);
                    p.delete("status");
                    p.delete("page");
                    return p;
                  })
                }
              >
                Clear filter
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setEditing("new")}>
                <Megaphone className="size-4" aria-hidden />
                New announcement
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {paged.visible.map((a) => (
              <AnnouncementItem key={a.id} a={a} onEdit={() => setEditing(a)} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={visible.length}
            from={paged.from}
            to={paged.to}
            unit="announcements"
            onPage={setPage}
            label="Announcement pages"
          />
          <p className="text-xs text-line-dim">
            People see a change the next time their app or portal loads, unless they already dismissed the
            same banner.
          </p>
        </>
      )}

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New announcement" : editing ? `Edit "${editing.title}"` : ""}
        guide="Announcement"
      >
        {editing && (
          <AnnouncementForm
            key={editing === "new" ? "new" : editing.id}
            a={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  );
}

function AnnouncementItem({ a, onEdit }: { a: Announcement; onEdit: () => void }) {
  const end = useEndAnnouncement();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const warning = a.tone === "warning";
  const Icon = warning ? TriangleAlert : Info;
  const live = a.status === "live";
  return (
    <li className={cn("app-card overflow-hidden", a.status === "ended" && "opacity-70")}>
      {/* What people see at the top of their app. */}
      <div
        className={cn(
          "relative border-b border-line/10 px-4 py-3.5 sm:px-5",
          warning ? "bg-signal-amber/5" : "bg-field/5",
        )}
      >
        {live && (
          <span
            aria-hidden
            className={cn("absolute inset-y-0 left-0 w-[3px]", warning ? "bg-signal-amber" : "bg-field")}
          />
        )}
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className={cn(
              "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border",
              warning
                ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                : "border-field/30 bg-field/10 text-success",
            )}
          >
            <Icon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold break-words">{a.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed break-words text-line-dim">{a.message}</p>
          </div>
          <X className="mt-0.5 size-4 shrink-0 text-line-dim/60" aria-hidden />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-4 py-2.5 text-xs text-line-dim sm:px-5">
        <StatusBadge status={a.status} />
        <span className="inline-flex items-center gap-1" title={audienceLabels[a.audience]}>
          <Users className="size-3.5" aria-hidden />
          {audiencePlaces[a.audience]}
        </span>
        <span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="size-3.5" aria-hidden />
          {timing(a)}
        </span>
        <span className="inline-flex items-center gap-1 sm:ml-auto">
          <UserRound className="size-3.5" aria-hidden />
          {a.created_by.name}
        </span>
      </div>

      {a.status !== "ended" &&
        (confirming ? (
          <div className="flex flex-wrap items-center gap-3 border-t border-signal-red/20 bg-signal-red/5 px-4 py-3 sm:px-5">
            <p className="min-w-0 flex-1 text-sm">End “{a.title}” now? It disappears for everyone.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
              <Button
                size="sm"
                variant="danger"
                loading={end.isPending}
                onClick={() =>
                  end.mutate(a.id, {
                    onSuccess: () => {
                      setConfirming(false);
                      toast({ tone: "success", message: `Ended "${a.title}".` });
                    },
                  })
                }
              >
                End it
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 border-t border-line/10 px-4 py-3 sm:px-5">
            <Button size="sm" onClick={onEdit}>
              Edit
            </Button>
            <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
              End now
            </Button>
          </div>
        ))}
      {end.error && (
        <p className="border-t border-signal-red/20 px-4 py-2.5 text-sm text-signal-red sm:px-5">
          {end.error.message}
        </p>
      )}
    </li>
  );
}

function AnnouncementForm({ a, onDone }: { a?: Announcement; onDone: () => void }) {
  const save = useSaveAnnouncement(a?.id);
  const toast = useToast();
  const [v, setV] = useState({
    title: a?.title ?? "",
    message: a?.message ?? "",
    audience: a?.audience ?? ("everyone" as AnnouncementAudience),
    tone: a?.tone ?? ("info" as "info" | "warning"),
    starts: a ? toLocalInput(a.starts_at) : "",
    ends: a ? toLocalInput(a.ends_at) : "",
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const fieldErrors = ["title", "message", "audience", "tone", "starts_at", "ends_at"];
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const input: AnnouncementInput = {
          title: v.title.trim(),
          message: v.message.trim(),
          audience: v.audience,
          tone: v.tone,
          starts_at: fromLocalInput(v.starts),
          ends_at: fromLocalInput(v.ends),
        };
        save.mutate(input, {
          onSuccess: (r) => {
            toast({ tone: "success", message: a ? `Saved "${r.title}".` : `Posted "${r.title}".` });
            onDone();
          },
        });
      }}
    >
      <Field label="Title" hint="Up to 80 characters." error={err?.field("title")}>
        {(p) => (
          <Input
            {...p}
            maxLength={80}
            value={v.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
          />
        )}
      </Field>
      <Field
        label="Message"
        hint={`${v.message.trim().length} of 280 characters.`}
        error={err?.field("message")}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            maxLength={280}
            value={v.message}
            onChange={(e) => setV({ ...v, message: e.target.value })}
          />
        )}
      </Field>
      <Segmented<AnnouncementAudience>
        label="Who sees it"
        value={v.audience}
        onChange={(audience) => setV({ ...v, audience })}
        options={(Object.keys(audienceLabels) as AnnouncementAudience[]).map((x) => ({
          value: x,
          label: x === "owners" ? "Venues" : audienceLabels[x],
        }))}
      />
      <Segmented<"info" | "warning">
        label="Kind"
        value={v.tone}
        onChange={(tone) => setV({ ...v, tone })}
        options={[
          { value: "info", label: "Information" },
          { value: "warning", label: "Warning" },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" hint="Manila time. Empty: now." error={err?.field("starts_at")}>
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              value={v.starts}
              onChange={(e) => setV({ ...v, starts: e.target.value })}
            />
          )}
        </Field>
        <Field label="Ends" hint="Empty: until you end it." error={err?.field("ends_at")}>
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              value={v.ends}
              onChange={(e) => setV({ ...v, ends: e.target.value })}
            />
          )}
        </Field>
      </div>
      {err && !fieldErrors.some((k) => err.field(k)) && (
        <p role="alert" className="text-sm text-signal-red">
          {err.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" loading={save.isPending}>
          {a ? "Save" : "Post announcement"}
        </Button>
        <Button onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}
