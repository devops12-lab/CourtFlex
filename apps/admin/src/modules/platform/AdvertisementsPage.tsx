import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import {
  ArrowUpRight,
  Check,
  Clock3,
  ExternalLink,
  ImageOff,
  ImagePlus,
  Images,
  Info,
  Link2,
  Pause,
  Play,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  Advertisement,
  AdvertisementInput,
  AdvertisementStatus,
  FeedTaggedPerson,
} from "@courtflex/api";
import {
  ApiError,
  useAdminAdvertisements,
  useDeleteAdvertisement,
  useSaveAdvertisement,
} from "@courtflex/api";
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
import { OfficialBadge, officialIcon, PlayerAvatar } from "@courtflex/features";
import { TagPicker } from "./FeedPostEditor";
import { HeroStat } from "../../shared/detail";
import { Pager, paginate, usePageParam } from "../../shared/pagination";
import { fromLocalInput, toLocalInput, TZ } from "../../shared/time";

const statusLabels: Record<AdvertisementStatus, string> = {
  live: "Showing now",
  scheduled: "Scheduled",
  paused: "Paused",
  ended: "Ended",
};

const statusTone: Record<AdvertisementStatus, string> = {
  live: "border-field/40 bg-field/10 text-success",
  scheduled: "border-ball/40 bg-ball/10 text-accent",
  paused: "border-line/20 bg-court-raised/40 text-line-dim",
  ended: "border-line/15 bg-court-deep/40 text-line-dim",
};

const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });

/** The player carousel frame is 16:9, so a banner photo should be too. */
const PHOTO = { width: 1280, height: 720, maxMb: 10 };

/** Ready-made 16:9 banner photos, for a slot that has to go live today. */
const SAMPLE_BANNERS = [
  { file: "sample-evening-doubles.jpg", label: "Evening doubles" },
  { file: "sample-courts.jpg", label: "New courts" },
  { file: "sample-courtside-play.jpg", label: "Courtside play" },
].map((sample) => ({ ...sample, src: `${import.meta.env.BASE_URL}samples/ads/${sample.file}` }));

function windowCopy(a: Advertisement) {
  const start = `From ${when.format(new Date(a.starts_at))}`;
  return a.ends_at ? `${start} until ${when.format(new Date(a.ends_at))}` : `${start}, until paused`;
}

const statusFilters: Array<{ value: "" | AdvertisementStatus; label: string }> = [
  { value: "", label: "All" },
  { value: "live", label: "Showing" },
  { value: "scheduled", label: "Scheduled" },
  { value: "paused", label: "Paused" },
  { value: "ended", label: "Ended" },
];

type AdCounts = Record<"all" | AdvertisementStatus, number>;

/** How many ads sit in each state, for the filter's own labels. */
function tally(ads: Advertisement[]): AdCounts {
  const counts: AdCounts = { all: ads.length, live: 0, scheduled: 0, paused: 0, ended: 0 };
  for (const a of ads) counts[a.status] += 1;
  return counts;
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
    <div className="grid gap-4 xl:grid-cols-2" aria-busy="true">
      {[0, 1].map((i) => (
        <div key={i} className="app-card overflow-hidden">
          <div className="grid sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <Skeleton className="aspect-[16/9] rounded-none sm:aspect-auto sm:min-h-48" />
            <div className="flex flex-col gap-2.5 p-4 sm:p-5">
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-3.5 w-40 max-w-full rounded-full" />
              <Skeleton className="h-2.5 w-56 max-w-full rounded-full" />
              <Skeleton className="mt-4 h-2.5 w-48 max-w-full rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The ad desk: the paid banners on the player home, what they say, where they
 * point and when they run. Only live ads reach the player app, in this order.
 */
export function AdvertisementsPage() {
  const list = useAdminAdvertisements();
  const [params, setParams] = useSearchParams();
  const asked = params.get("status") ?? "";
  const status = (statusFilters.find((o) => o.value === asked)?.value ?? "") as "" | AdvertisementStatus;
  const [editing, setEditing] = useState<Advertisement | "new" | null>(null);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [search, setSearch] = useState(q.trim());
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const currentQ = params.get("q") ?? "";
  useEffect(() => {
    if (search === currentQ) return;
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
  }, [search, currentQ, setParams]);

  const counts = useMemo(() => (list.data ? tally(list.data) : null), [list.data]);
  const term = search.toLowerCase();
  const filtered = (list.data ?? []).filter(
    (a) =>
      (!status || a.status === status) &&
      (!term || [a.title, a.advertiser, a.tagline, a.link_url].some((v) => v?.toLowerCase().includes(term))),
  );
  const { page, setPage } = usePageParam();
  // Each card is a wide photo, so ten fill a screen without a long scroll.
  const paged = paginate(filtered, page, 10);
  const statusOptions = statusFilters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${o.value ? counts[o.value] : counts.all})` : o.label,
  }));
  const setStatus = (value: string) =>
    setParams(() => {
      const p = new URLSearchParams(window.location.search);
      if (value) p.set("status", value);
      else p.delete("status");
      p.delete("page");
      return p;
    });
  const filteredNow = Boolean(status || search);
  const clear = () => {
    setQ("");
    setSearch("");
    setParams(() => new URLSearchParams(), { replace: true });
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Images className="size-3.5" aria-hidden />
                Paid placements
              </p>
              <h1 className="app-page-title mt-2">Advertisements</h1>
              <p className="mt-1.5 max-w-prose text-sm text-line-dim">
                The photo carousel at the top of the player home and the community feed, marked Sponsored. A
                venue can pay for a slot; you set the photo, the line of copy and the link it opens. Banners
                are 16:9, so a{" "}
                <span className="font-semibold text-line">
                  {PHOTO.width} × {PHOTO.height} px
                </span>{" "}
                photo fits exactly.
              </p>
            </div>
            <div className="flex shrink-0 max-sm:w-full">
              <Button variant="primary" className="max-sm:w-full" onClick={() => setEditing("new")}>
                <ImagePlus className="size-4" aria-hidden />
                New advertisement
              </Button>
            </div>
          </div>
          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Showing now" value={counts ? counts.live : "—"} />
            <HeroStat label="Scheduled" value={counts ? counts.scheduled : "—"} />
            <HeroStat label="Paused" value={counts ? counts.paused : "—"} />
          </dl>
        </div>
      </section>

      <div className="app-card flex flex-col gap-4 p-4 sm:flex-row sm:items-end">
        <label htmlFor="ad-search" className="relative block sm:w-80">
          <span className="sr-only">Search advertisements</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            id="ad-search"
            type="search"
            className="pl-9"
            placeholder="Headline, advertiser or link"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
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
              ? "Loading advertisements…"
              : `${filtered.length} ${filtered.length === 1 ? "advertisement" : "advertisements"}${
                  status ? ` · ${statusLabels[status].toLowerCase()}` : ""
                }`}
        </p>
        {filteredNow && <ClearFilters onClick={clear} />}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <CardsSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={filteredNow ? "No advertisements match" : "No advertisements yet"}
          body={
            filteredNow
              ? "Nothing matches this search and status. Clear the filters to see every ad, or add a new one."
              : `Add one banner and it shows on the player home straight away. Use a ${PHOTO.width} × ${PHOTO.height} px (16:9) landscape photo or a direct image link.`
          }
          action={
            filteredNow ? (
              <Button variant="secondary" onClick={clear}>
                Clear filter
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setEditing("new")}>
                <ImagePlus className="size-4" aria-hidden />
                Add the first one
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul className="grid gap-4 xl:grid-cols-2">
            {paged.visible.map((a) => (
              <AdvertisementItem key={a.id} a={a} onEdit={() => setEditing(a)} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={filtered.length}
            from={paged.from}
            to={paged.to}
            unit="advertisements"
            onPage={setPage}
            label="Advertisement pages"
          />
          <p className="text-xs text-line-dim">
            Only live ads reach the player carousel. Scheduled, paused and ended ads stay here.
          </p>
        </>
      )}

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New advertisement post" : editing ? `Edit "${editing.title}"` : ""}
        guide="Advertisement"
        description="Published as CourtFlex Official on the Community Feed and home carousel."
      >
        {editing && (
          <AdvertisementForm
            key={editing === "new" ? "new" : editing.id}
            a={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  );
}

function AdvertisementItem({ a, onEdit }: { a: Advertisement; onEdit: () => void }) {
  const save = useSaveAdvertisement(a.id);
  const remove = useDeleteAdvertisement();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageFailed = !!a.image_url && failedUrl === a.image_url;

  const toggle = () =>
    save.mutate(
      {
        title: a.title,
        tagline: a.tagline,
        body: a.body,
        advertiser: a.advertiser,
        link_url: a.link_url,
        cta_label: a.cta_label,
        is_active: !a.is_active,
        sort_order: a.sort_order,
        starts_at: new Date(a.starts_at).toISOString(),
        ends_at: a.ends_at ? new Date(a.ends_at).toISOString() : null,
      },
      {
        onSuccess: (r) =>
          toast({
            tone: "success",
            message: r.status === "live" ? `"${a.title}" is showing again.` : `"${a.title}" is paused.`,
          }),
      },
    );

  return (
    <li className={cn("app-card overflow-hidden", a.status === "ended" && "opacity-70")}>
      <div className="grid sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <div className="relative aspect-[16/9] overflow-hidden bg-court-deep sm:aspect-auto sm:min-h-48">
          {a.image_url && !imageFailed ? (
            <img
              src={a.image_url}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover"
              onError={() => setFailedUrl(a.image_url)}
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center gap-1 px-4 text-center text-line-dim">
              <ImageOff className="size-6" aria-hidden />
              {a.image_url && <span className="text-xs">Photo link didn't load</span>}
            </div>
          )}
          <div
            aria-hidden
            className="absolute inset-0 bg-linear-to-tr from-court-deep/85 via-court-deep/25 to-transparent"
          />
          <div className="absolute inset-x-3 bottom-3">
            <p className="text-2xs font-bold tracking-[0.18em] text-accent uppercase">Sponsored</p>
            <p className="mt-1 line-clamp-2 text-sm leading-tight font-bold tracking-[-0.01em]">{a.title}</p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-semibold",
                statusTone[a.status],
              )}
            >
              <span className="size-1.5 rounded-full bg-current" aria-hidden />
              {statusLabels[a.status]}
            </span>
            <span className="text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">
              Slot {a.sort_order}
            </span>
          </div>

          <div className="min-w-0 px-4 pt-2 sm:px-5">
            <h2 className="truncate font-semibold">{a.advertiser ?? "CourtFlex Official"}</h2>
            {a.body || a.tagline ? (
              <p className="mt-0.5 line-clamp-2 text-sm text-line-dim">{a.body ?? a.tagline}</p>
            ) : (
              <p className="mt-0.5 text-sm text-line-dim">No supporting line</p>
            )}
            {a.tags.length > 0 && (
              <p className="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-line-dim">
                <span>Sponsored by:</span>
                {a.tags.map((person) => (
                  <span
                    key={person.id}
                    className="inline-flex items-center rounded-full border border-line/12 bg-court-raised/35 px-2 py-0.5 font-semibold text-line"
                  >
                    {person.name}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-1.5 px-4 text-xs text-line-dim sm:px-5">
            <p className="flex items-center gap-1.5">
              <Clock3 className="size-3.5 shrink-0" aria-hidden />
              {windowCopy(a)}
            </p>
            <p className="flex min-w-0 items-center gap-1.5">
              <Link2 className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{a.link_url ?? "No link"}</span>
              {a.link_url && (
                <a
                  href={a.link_url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${a.link_url} in a new tab`}
                  className="grid size-6 shrink-0 place-items-center text-line-dim transition hover:text-accent"
                >
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </a>
              )}
            </p>
            <p className="text-xs text-line-dim">
              {a.reactions_count} reactions · {a.comments_count} comments · {a.shares_count} shares
            </p>
          </div>

          {confirming ? (
            <div className="mt-4 border-t border-signal-red/20 bg-signal-red/5 px-4 py-3 sm:px-5">
              <p className="text-sm">Remove “{a.title}” for good? Its photo and copy go too.</p>
              <div className="mt-2 flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Keep
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  loading={remove.isPending}
                  onClick={() =>
                    remove.mutate(a.id, {
                      onSuccess: () => {
                        setConfirming(false);
                        toast({ tone: "success", message: `Removed "${a.title}".` });
                      },
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-line/10 px-4 py-3 sm:px-5">
              {a.status === "live" && a.feed_post_id && (
                <a
                  href={`/feed/${a.feed_post_id}`}
                  className="mr-auto inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-accent hover:underline"
                >
                  <ExternalLink className="size-3.5" aria-hidden />
                  Open in feed
                </a>
              )}
              <Button size="sm" onClick={onEdit}>
                Edit
              </Button>
              {a.status !== "ended" && (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={save.isPending}
                  onClick={toggle}
                  aria-label={a.is_active ? `Pause ${a.title}` : `Show ${a.title}`}
                >
                  {a.is_active ? (
                    <Pause className="size-3.5" aria-hidden />
                  ) : (
                    <Play className="size-3.5" aria-hidden />
                  )}
                  {a.is_active ? "Pause" : "Show"}
                </Button>
              )}
              <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
                <Trash2 className="size-3.5" aria-hidden />
                Delete
              </Button>
            </div>
          )}
          {(save.error || remove.error) && (
            <p
              role="alert"
              className="border-t border-signal-red/20 px-4 py-2.5 text-sm text-signal-red sm:px-5"
            >
              {(save.error ?? remove.error)?.message}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

type AdTiming = "now" | "schedule" | "paused";

function AdvertisementForm({ a, onDone }: { a?: Advertisement; onDone: () => void }) {
  const save = useSaveAdvertisement(a?.id);
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [sample, setSample] = useState<string | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  // The preview that failed, so a new photo or link gets a clean attempt.
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const fileUrlRef = useRef<string | null>(null);
  const [tags, setTags] = useState<FeedTaggedPerson[]>(a?.tags ?? []);
  const [timing, setTiming] = useState<AdTiming>(
    !a ? "now" : !a.is_active ? "paused" : a.status === "scheduled" ? "schedule" : "now",
  );
  const [v, setV] = useState({
    title: a?.title ?? "",
    body: a?.body ?? a?.tagline ?? "",
    tagline: a?.tagline ?? "",
    advertiser: a?.advertiser ?? "",
    link_url: a?.link_url ?? "",
    cta_label: a?.cta_label ?? "Learn more",
    image_url: a?.image_url?.startsWith("http") ? a.image_url : "",
    sort_order: String(a?.sort_order ?? 1),
    starts: a ? toLocalInput(a.starts_at) : "",
    ends: a ? toLocalInput(a.ends_at) : "",
  });

  // The preview is built when a file is picked, and the last one is released.
  const pickFile = (next: File | null) => {
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const url = next ? URL.createObjectURL(next) : null;
    fileUrlRef.current = url;
    setFileUrl(url);
    setFile(next);
  };
  useEffect(
    () => () => {
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    },
    [],
  );

  // A sample banner is fetched once and handed to the same upload path a picked
  // file takes, so it is stored on the API's disk like any other photo.
  const chooseSample = async (src: string) => {
    setSampleError(null);
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("sample unavailable");
      const blob = await response.blob();
      const name = src.split("/").pop() || "sample-banner.jpg";
      pickFile(new File([blob], name, { type: blob.type || "image/jpeg" }));
      setSample(src);
    } catch {
      setSampleError("That sample couldn't be loaded. Choose a photo from your device instead.");
    }
  };

  const err = save.error instanceof ApiError ? save.error : null;
  const preview = fileUrl ?? (v.image_url || (a?.image_url ?? ""));
  const fieldErrors = [
    "title",
    "body",
    "tagline",
    "advertiser",
    "tags",
    "link_url",
    "cta_label",
    "image",
    "image_url",
    "sort_order",
    "starts_at",
    "ends_at",
    "is_active",
  ];

  return (
    <form
      noValidate
      className="flex min-w-0 flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmedBody = v.body.trim();
        const trimmedTagline = v.tagline.trim() || (trimmedBody ? trimmedBody.slice(0, 160) : "");
        const wasLive = a?.status === "live" || a?.status === "ended";
        const startsAt =
          timing === "schedule"
            ? (fromLocalInput(v.starts) ?? new Date().toISOString())
            : timing === "now" && wasLive && a
              ? new Date(a.starts_at).toISOString()
              : new Date().toISOString();
        const input: AdvertisementInput = {
          title: v.title.trim(),
          body: trimmedBody || null,
          tagline: trimmedTagline || null,
          advertiser: v.advertiser.trim() || null,
          tags: tags.map((person) => person.id),
          link_url: v.link_url.trim() || null,
          cta_label: v.cta_label.trim() || "Learn more",
          is_active: timing !== "paused",
          sort_order: Number(v.sort_order) || 0,
          starts_at: startsAt,
          ends_at: fromLocalInput(v.ends),
          image: file,
          // A pasted link only travels when no file was picked.
          image_url: file ? null : v.image_url.trim() || null,
        };
        save.mutate(input, {
          onSuccess: (r) => {
            toast({
              tone: "success",
              message:
                timing === "paused"
                  ? `Saved "${r.title}" as paused.`
                  : timing === "schedule"
                    ? `Scheduled "${r.title}".`
                    : a
                      ? `Updated "${r.title}".`
                      : `Published "${r.title}" to the Community Feed.`,
            });
            onDone();
          },
        });
      }}
    >
      <div className="flex items-center gap-3 rounded-2xl border border-line/12 bg-court-raised/35 px-4 py-3">
        <PlayerAvatar name="CourtFlex Official" src={officialIcon} size="sm" preview={false} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            CourtFlex Official
            <OfficialBadge />
          </p>
          <p className="text-xs text-line-dim">
            Published under CourtFlex Official. Your admin or sysadmin credentials are never shown.
          </p>
        </div>
      </div>

      <Field
        label="Headline"
        hint="Up to 80 characters. Shown as the post title and banner headline."
        error={err?.field("title")}
      >
        {(p) => (
          <Input
            {...p}
            maxLength={80}
            value={v.title}
            placeholder="Night play under the lights"
            onChange={(e) => setV({ ...v, title: e.target.value })}
          />
        )}
      </Field>

      <Field
        label="Post message"
        hint={`${v.body.trim().length} of 2,000 characters. Shown in the Community Feed where players, owners, staff and organizers can react, comment and share.`}
        error={err?.field("body")}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={5}
            maxLength={2000}
            placeholder="Share the offer, event details, or announcement just like a community feed post…"
            value={v.body}
            onChange={(e) => setV({ ...v, body: e.target.value })}
          />
        )}
      </Field>

      <Field
        label="Banner subtitle (optional)"
        hint={`${v.tagline.trim().length} of 160 characters. Short line for the home carousel — defaults to the start of your post message.`}
        error={err?.field("tagline")}
      >
        {(p) => (
          <Input
            {...p}
            maxLength={160}
            placeholder="Floodlit courts until 11 PM, Monday to Thursday."
            value={v.tagline}
            onChange={(e) => setV({ ...v, tagline: e.target.value })}
          />
        )}
      </Field>

      <TagPicker
        tags={tags}
        onChange={setTags}
        label="Tag / mention sponsors"
        hint="Tag the venue owner, organizer or player sponsoring this advertisement. They will be mentioned on the post and notified when it goes live."
        error={err?.field("tags") ?? err?.field("tags.0")}
      />

      <div data-guide="Photo">
        <p className="mb-2 text-sm font-semibold text-line">Photo</p>
        <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-line/12 bg-court-deep">
          {preview && failedPreview !== preview ? (
            <img
              src={preview}
              alt=""
              className="absolute inset-0 size-full object-cover"
              onError={() => setFailedPreview(preview)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-line-dim">
              {preview ? (
                <>
                  <ImageOff className="size-6" aria-hidden />
                  <span className="max-w-xs text-sm">
                    That photo didn't load. Paste a direct image link or upload a photo instead.
                  </span>
                </>
              ) : (
                <>
                  <ImagePlus className="size-6" aria-hidden />
                  <span className="text-sm">
                    A {PHOTO.width} × {PHOTO.height} px landscape shot works best
                  </span>
                </>
              )}
            </div>
          )}
          <div
            aria-hidden
            className="absolute inset-0 bg-linear-to-tr from-court-deep/85 via-court-deep/20 to-transparent"
          />
          <div className="absolute inset-x-4 bottom-3">
            <p className="text-2xs font-bold tracking-[0.18em] text-accent uppercase">
              {v.advertiser.trim() || "Sponsored"}
            </p>
            <p className="mt-1 line-clamp-2 text-base leading-tight font-bold tracking-[-0.02em]">
              {v.title.trim() || "Your headline shows here"}
            </p>
            {v.tagline.trim() && (
              <p className="mt-1 line-clamp-2 max-w-md text-xs text-line/90">{v.tagline}</p>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line/20 bg-court-raised/45 px-3.5 text-sm font-semibold transition hover:border-line/35 hover:bg-court-raised">
            <Upload className="size-3.5" aria-hidden />
            {file ? "Choose another" : "Upload photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const next = e.target.files?.[0];
                // Emptied so the same photo can be picked again after "Clear upload".
                e.target.value = "";
                if (!next) return;
                pickFile(next);
                setSample(null);
              }}
            />
          </label>
          {file && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                pickFile(null);
                setSample(null);
              }}
            >
              Clear upload
            </Button>
          )}
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-line-dim">
          <Info className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
          <span>
            Recommended size:{" "}
            <span className="font-semibold text-line">
              {PHOTO.width} × {PHOTO.height} px (16:9)
            </span>
            . Upload a JPG, PNG or WebP up to {PHOTO.maxMb} MB, or paste a direct image link.
          </span>
        </p>
        <div className="mt-3 rounded-xl border border-line/10 bg-court-deep/25 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-line">No photo handy? Start from a sample</p>
            <span className="text-2xs text-line-dim">Ready to use</span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
            {SAMPLE_BANNERS.map((banner) => {
              const selected = sample === banner.src;
              return (
                <button
                  key={banner.src}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Use the ${banner.label} sample banner`}
                  onClick={() => chooseSample(banner.src)}
                  className={cn(
                    "group relative overflow-hidden rounded-lg border text-left transition",
                    selected ? "border-ball ring-2 ring-ball/30" : "border-line/15 hover:border-line/35",
                  )}
                >
                  <img
                    src={banner.src}
                    alt=""
                    loading="lazy"
                    className="aspect-video w-full object-cover transition group-hover:scale-[1.02]"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-court-deep/90 to-transparent px-2 pt-4 pb-1.5 text-2xs font-semibold">
                    {banner.label}
                  </span>
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-ball text-ball-ink">
                      <Check className="size-3" aria-hidden />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {sampleError && (
            <p role="alert" className="mt-2 text-xs text-signal-red">
              {sampleError}
            </p>
          )}
        </div>
        {err?.field("image") && <p className="mt-1 text-sm text-signal-red">{err.field("image")}</p>}
      </div>

      <Field
        label="Or use a hosted photo link"
        hint="Optional, and ignored when you upload a photo. Paste a direct image link (ending in .jpg, .png or .webp)."
        error={err?.field("image_url")}
      >
        {(p) => (
          <Input
            {...p}
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={v.image_url}
            onChange={(e) => setV({ ...v, image_url: e.target.value })}
          />
        )}
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="Sponsor / Advertiser label"
          hint="Optional brand or venue name."
          error={err?.field("advertiser")}
          className="min-w-0"
        >
          {(p) => (
            <Input
              {...p}
              maxLength={80}
              placeholder="Metro Pickleball Club"
              value={v.advertiser}
              onChange={(e) => setV({ ...v, advertiser: e.target.value })}
            />
          )}
        </Field>
        <Field
          label="Button label"
          hint="Defaults to 'Learn more'."
          error={err?.field("cta_label")}
          className="min-w-0"
        >
          {(p) => (
            <Input
              {...p}
              maxLength={40}
              value={v.cta_label}
              onChange={(e) => setV({ ...v, cta_label: e.target.value })}
            />
          )}
        </Field>
      </div>

      <Field
        label="Button link"
        hint="A venue page like /venues/my-club, or a full https:// address."
        error={err?.field("link_url")}
      >
        {(p) => (
          <Input
            {...p}
            inputMode="url"
            placeholder="/venues/metro-pickleball-club"
            value={v.link_url}
            onChange={(e) => setV({ ...v, link_url: e.target.value })}
          />
        )}
      </Field>

      <Segmented<AdTiming>
        label="When to publish"
        value={timing}
        onChange={setTiming}
        options={[
          { value: "now", label: "Publish now" },
          { value: "schedule", label: "Schedule" },
          { value: "paused", label: "Paused" },
        ]}
      />

      <div className="flex flex-col gap-4">
        {timing === "schedule" && (
          <Field label="Goes live" hint="Manila time." error={err?.field("starts_at")}>
            {(p) => (
              <Input
                {...p}
                type="datetime-local"
                value={v.starts}
                onChange={(e) => setV({ ...v, starts: e.target.value })}
              />
            )}
          </Field>
        )}
        <Field label="Ends" hint="Optional. Manila time. Leaves the feed then." error={err?.field("ends_at")}>
          {(p) => (
            <Input
              {...p}
              type="datetime-local"
              value={v.ends}
              onChange={(e) => setV({ ...v, ends: e.target.value })}
            />
          )}
        </Field>
        <Field
          label="Carousel slot"
          hint="Lower shows first, 0 to 99."
          error={err?.field("sort_order")}
          className="sm:max-w-44"
        >
          {(p) => (
            <Input
              {...p}
              type="number"
              min={0}
              max={99}
              value={v.sort_order}
              onChange={(e) => setV({ ...v, sort_order: e.target.value })}
            />
          )}
        </Field>
      </div>

      {err && !fieldErrors.some((k) => err.field(k)) && (
        <p role="alert" className="text-sm text-signal-red">
          {err.message}
        </p>
      )}
      <p className="text-xs text-line-dim">Tagged sponsors are notified once the advertisement is live.</p>
      <div className="sticky -bottom-4 z-10 -mx-5 flex flex-wrap items-center gap-2 border-t border-line/12 bg-court-surface/95 px-5 py-3.5 backdrop-blur sm:-bottom-5 sm:-mx-6 sm:px-6">
        <Button
          type="submit"
          variant="primary"
          className="flex-1 sm:flex-none"
          loading={save.isPending}
          disabled={!v.title.trim() || (timing === "schedule" && !v.starts)}
        >
          {timing === "paused"
            ? "Save as paused"
            : timing === "schedule"
              ? "Schedule advertisement"
              : a
                ? "Save advertisement"
                : "Publish advertisement"}
        </Button>
        <Button onClick={onDone} className="sm:flex-none">
          Cancel
        </Button>
      </div>
    </form>
  );
}
