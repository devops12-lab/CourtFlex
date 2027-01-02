import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Gavel,
  MapPin,
  Quote,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AdminDispute, AdminRatingRow, RatingRulesInput } from "@courtflex/api";
import {
  ApiError,
  useAdjustRating,
  useAdminDisputes,
  useAdminRatings,
  useRatingAdjustments,
  useRatingRules,
  useResolveDispute,
  useSaveRatingRules,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  Segmented,
  Sheet,
  Skeleton,
  Tabs,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { Pager, paginate } from "../../shared/pagination";
import { ago } from "../../shared/time";

type Tab = "disputes" | "ratings" | "rules";

const names = (team: Array<{ name: string }>) => team.map((p) => p.name.split(" ")[0]).join(" & ");
const categoryLabel = (category: string) => category.charAt(0).toUpperCase() + category.slice(1);
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Disputed results, rating corrections and rating rules: the Super Admin's side of competition. */
export function CompetitionPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab: Tab = requested === "ratings" || requested === "rules" ? requested : "disputes";

  // These also feed the tab counts and the opening summary. React Query reuses them in the tabs.
  const openDisputes = useAdminDisputes("open");
  const ratings = useAdminRatings("");
  const adjustments = useRatingAdjustments();
  const rules = useRatingRules();
  const openCount = openDisputes.data?.length;
  const openLabel = openDisputes.isPending
    ? "Checking disputes…"
    : openDisputes.isError
      ? "Disputes unavailable"
      : openCount
        ? `${openCount} waiting for you`
        : "No disputes waiting";
  const openTone = openDisputes.isError
    ? "border-signal-red/30 bg-signal-red/10 text-signal-red"
    : openCount
      ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
      : "border-field/30 bg-field/10 text-success";
  const OpenIcon = openDisputes.isError || openCount ? ShieldAlert : CheckCircle2;

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Scale className="size-3.5" aria-hidden />
                Fair play
              </p>
              <h1 className="app-page-title mt-2">Competition</h1>
              <p className="mt-1.5 max-w-2xl text-sm text-line-dim">
                Settle disputed results, keep ratings honest, and tune the engine behind every ranked match.
                Decisions apply platform-wide.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                    openTone,
                  )}
                >
                  <OpenIcon className="size-3.5" aria-hidden />
                  {openLabel}
                </span>
                <span className="app-kicker">
                  <Sparkles className="size-3.5" aria-hidden />
                  ELO v1
                </span>
              </div>
            </div>
            <Link
              to="/audit-log"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-line/20 bg-court-raised/35 px-4 text-sm font-semibold text-line transition-colors hover:border-line/35 hover:bg-court-raised"
            >
              Audit log
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <HeroStat
              label="Waiting disputes"
              value={openDisputes.isPending || openDisputes.isError ? "—" : openCount}
            />
            <HeroStat
              label="Rated players"
              value={ratings.isPending || ratings.isError ? "—" : ratings.data?.length}
            />
            <HeroStat
              label="Recent corrections"
              value={adjustments.isPending || adjustments.isError ? "—" : adjustments.data?.length}
            />
            <HeroStat
              label="Starting rating"
              value={rules.isPending || rules.isError ? "—" : rules.data?.initial}
            />
          </dl>
        </div>
      </section>

      <Tabs<Tab>
        className="min-w-0"
        label="Competition"
        value={tab}
        onChange={(next) => setParams({ tab: next }, { replace: true })}
        items={[
          { value: "disputes", label: "Disputes", count: openCount || undefined },
          { value: "ratings", label: "Ratings", count: ratings.data?.length },
          { value: "rules", label: "Rating rules" },
        ]}
      >
        {(value) => (
          <div className="mt-1">
            {value === "disputes" ? <Disputes /> : value === "ratings" ? <Ratings /> : <Rules />}
          </div>
        )}
      </Tabs>
    </div>
  );
}

// ── Disputes ──────────────────────────────────────────────

function Disputes() {
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const q = useAdminDisputes(status);
  const [page, setPage] = useState(1);
  // Each dispute is a full card, so ten make a screenful.
  const paged = paginate(q.data ?? [], page, 10);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em] sm:text-xl">
            Disputed results
            {typeof q.data?.length === "number" && q.data.length > 0 && (
              <span className="rounded-full border border-signal-amber/25 bg-signal-amber/10 px-2 py-0.5 text-2xs font-bold text-signal-amber tabular-nums">
                {q.data.length}
              </span>
            )}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-line-dim">
            {status === "open"
              ? "Settle what the players couldn't. Keep the result official, or void it so it never counts."
              : "Every settled dispute, with the decision and the note the players received."}
          </p>
        </div>
        <Segmented<"open" | "resolved">
          label="Show"
          value={status}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
          options={[
            { value: "open", label: "Waiting" },
            { value: "resolved", label: "Settled" },
          ]}
          className="w-full shrink-0 sm:w-64"
        />
      </div>

      {q.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : q.error ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <EmptyPanel
          icon={status === "open" ? Scale : CheckCircle2}
          tone={status === "open" ? "field" : "default"}
          title={status === "open" ? "No disputes waiting" : "Nothing settled yet"}
          description={
            status === "open"
              ? "When a player disputes a result, it lands here with the score, both sides and the reason."
              : "Settled disputes appear here with your decision and note, so there's a clear record."
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {paged.visible.map((d) => (
              <li key={d.match.id} className="min-w-0">
                <DisputeCard d={d} />
              </li>
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={q.data.length}
            from={paged.from}
            to={paged.to}
            unit="disputes"
            onPage={setPage}
            label="Dispute pages"
          />
        </>
      )}
    </div>
  );
}

function DisputeCard({ d }: { d: AdminDispute }) {
  const [deciding, setDeciding] = useState<"keep" | "void" | null>(null);
  const [note, setNote] = useState("");
  const resolve = useResolveDispute(d.match.id);
  const toast = useToast();
  const err = resolve.error instanceof ApiError ? resolve.error : null;
  const m = d.match;
  const where = [m.court && m.venue ? `${m.court.name}, ${m.venue.name}` : m.venue?.name, d.tournament?.name]
    .filter(Boolean)
    .join(" · ");
  const ready = note.trim().length >= 10;
  const close = () => {
    setDeciding(null);
    setNote("");
  };

  return (
    <article className="app-card overflow-hidden">
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-bold tracking-wide uppercase",
                d.resolution
                  ? d.resolution.decision === "keep"
                    ? "border-field/30 bg-field/10 text-success"
                    : "border-signal-red/30 bg-signal-red/10 text-signal-red"
                  : "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
              )}
            >
              {d.resolution
                ? d.resolution.decision === "keep"
                  ? "Result kept"
                  : "Match voided"
                : "Needs a decision"}
            </span>
            <span className="rounded-full border border-line/15 bg-court-raised/35 px-2.5 py-1 text-2xs font-bold tracking-wide text-line-dim uppercase">
              {m.match_type} · {categoryLabel(m.category)}
            </span>
          </div>
          <a
            href={`/matches/${m.id}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-accent underline underline-offset-4 transition-colors hover:text-accent-strong"
          >
            Open the match
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-line-dim">
          {where && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{where}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden />
            Disputed {ago(d.dispute.at)}
          </span>
        </div>

        <Matchup d={d} />

        <div className="flex gap-3 rounded-xl border border-signal-amber/20 bg-signal-amber/6 p-3.5">
          <Quote className="mt-0.5 size-4 shrink-0 text-signal-amber" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm leading-relaxed break-words">{d.dispute.reason}</p>
            <p className="mt-1.5 text-xs text-line-dim">Disputed by {d.dispute.by.name}</p>
          </div>
        </div>

        <p className="text-xs text-line-dim">
          Result submitted by {d.submitted_by.name}.{" "}
          {d.resolution
            ? "Both sides received the note below."
            : "You can settle this once; both sides see your note."}
        </p>

        {d.resolution ? (
          <div
            className={cn(
              "mt-1 flex items-start gap-3 rounded-2xl border p-4",
              d.resolution.decision === "keep"
                ? "border-field/25 bg-field/6"
                : "border-signal-red/25 bg-signal-red/6",
            )}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl border",
                d.resolution.decision === "keep"
                  ? "border-field/25 bg-field/10 text-success"
                  : "border-signal-red/25 bg-signal-red/10 text-signal-red",
              )}
            >
              {d.resolution.decision === "keep" ? (
                <CheckCircle2 className="size-4" aria-hidden />
              ) : (
                <Gavel className="size-4" aria-hidden />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {d.resolution.decision === "keep" ? "The result stands" : "The match was voided"}
              </p>
              <p className="mt-1 text-xs text-line-dim">
                {d.resolution.by.name} · {ago(d.resolution.at)}
              </p>
              <p className="mt-2 text-sm leading-relaxed break-words text-line-dim">{d.resolution.note}</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-2 border-t border-line/10 pt-4 sm:flex sm:flex-wrap">
            <Button variant="primary" className="max-sm:w-full" onClick={() => setDeciding("keep")}>
              <CheckCircle2 className="size-4" aria-hidden />
              Keep the result
            </Button>
            <Button variant="danger" className="max-sm:w-full" onClick={() => setDeciding("void")}>
              <Gavel className="size-4" aria-hidden />
              Void the match
            </Button>
          </div>
        )}
      </div>

      <Sheet
        open={!!deciding}
        onClose={close}
        title={deciding === "keep" ? "Keep this result?" : "Void this match?"}
        description={
          deciding === "keep"
            ? `It becomes official${m.category === "casual" ? "" : " and ratings change"}. ${d.tournament ? "The winner moves on in the tournament. " : ""}The players see your note.`
            : `It never counts for anyone.${d.tournament ? " The tournament gets a fresh match for this pairing." : ""} The players see your note.`
        }
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={close} disabled={resolve.isPending}>
              Cancel
            </Button>
            <Button
              variant={deciding === "keep" ? "primary" : "danger"}
              loading={resolve.isPending}
              disabled={!ready}
              onClick={() =>
                resolve.mutate(
                  { decision: deciding!, note: note.trim() },
                  {
                    onSuccess: () => {
                      toast({
                        tone: "success",
                        message: deciding === "keep" ? "Result kept." : "Match voided.",
                      });
                      close();
                    },
                  },
                )
              }
            >
              {deciding === "keep" ? "Keep the result" : "Void the match"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <div
            className={cn(
              "flex items-start gap-3 rounded-2xl border p-4",
              deciding === "keep" ? "border-field/25 bg-field/6" : "border-signal-red/25 bg-signal-red/6",
            )}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl border",
                deciding === "keep"
                  ? "border-field/25 bg-field/10 text-success"
                  : "border-signal-red/25 bg-signal-red/10 text-signal-red",
              )}
            >
              {deciding === "keep" ? (
                <CheckCircle2 className="size-4" aria-hidden />
              ) : (
                <ShieldAlert className="size-4" aria-hidden />
              )}
            </span>
            <p className="text-sm leading-relaxed text-line-dim">
              {deciding === "keep"
                ? "The score stays as submitted. Rated matches update the players' ratings immediately."
                : "This removes the result and reverses its rating effects. It cannot be undone from here."}
            </p>
          </div>
          <Matchup d={d} compact />
          <Field
            label="Note to the players"
            hint="At least 10 characters. Both sides see this, and it is recorded in the audit log."
            error={err?.field("note")}
          >
            {(p) => (
              <Textarea
                {...p}
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  deciding === "keep"
                    ? "The submitted score and confirmations match."
                    : "The result could not be verified by either side."
                }
              />
            )}
          </Field>
          <p className="text-xs text-line-dim">
            {ready ? "Ready to send." : `${10 - note.trim().length} more characters needed.`}
          </p>
          {err && !err.field("note") && <p className="text-sm text-signal-red">{err.message}</p>}
        </div>
      </Sheet>
    </article>
  );
}

function Matchup({ d, compact = false }: { d: AdminDispute; compact?: boolean }) {
  const m = d.match;
  return (
    <div className={cn("rounded-2xl border border-line/10 bg-court-deep/35", compact ? "p-3" : "p-4")}>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
        <Team players={m.teams[0]} winner={m.winner === 0} label="Team A" />
        <div className="flex flex-col items-center gap-1 border-y border-line/10 py-2 sm:gap-0 sm:border-y-0 sm:py-0">
          <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Score</span>
          <span className="text-lg leading-tight font-extrabold font-condensed whitespace-nowrap tabular-nums sm:text-xl">
            {m.score || "—"}
          </span>
        </div>
        <Team players={m.teams[1]} winner={m.winner === 1} label="Team B" align="right" />
      </div>
    </div>
  );
}

function Team({
  players,
  winner,
  label,
  align,
}: {
  players: Array<{ name: string }>;
  winner: boolean;
  label: string;
  align?: "right";
}) {
  return (
    <div className={cn("min-w-0", align === "right" && "sm:text-right")}>
      <p className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">{label}</p>
      <p
        className={cn(
          "mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold",
          align === "right" && "sm:justify-end",
        )}
      >
        <span className="truncate">{names(players)}</span>
        {winner && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ball/25 bg-ball/10 px-1.5 py-0.5 text-2xs font-bold text-accent uppercase">
            <Trophy className="size-2.5" aria-hidden />
            Winner
          </span>
        )}
      </p>
    </div>
  );
}

// ── Ratings ───────────────────────────────────────────────

function Ratings() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const list = useAdminRatings(search);
  const recent = useRatingAdjustments();
  const [editing, setEditing] = useState<AdminRatingRow | null>(null);
  const [page, setPage] = useState(1);
  const paged = paginate(list.data ?? [], page);
  const noMatches = search.length > 0 && (list.data?.length ?? 0) === 0;

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <section aria-labelledby="ratings-h">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 id="ratings-h" className="text-lg font-extrabold tracking-[-0.02em] sm:text-xl">
              Player ratings
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-line-dim">
              Doubles and singles are rated separately. Use a correction for a recording error, not a
              performance change.
            </p>
          </div>
          {list.data && (
            <p aria-live="polite" className="shrink-0 text-xs text-line-dim">
              {list.data.length} {list.data.length === 1 ? "player" : "players"}
            </p>
          )}
        </div>
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Find a player"
            className="pl-9"
            placeholder="Player name or email"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="mt-4">
          {list.isPending ? (
            <div className="app-card divide-y divide-line/10 overflow-hidden p-2">
              <Skeleton className="m-3 h-16" />
              <Skeleton className="m-3 h-16" />
              <Skeleton className="m-3 h-16" />
            </div>
          ) : list.error ? (
            <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
          ) : noMatches ? (
            <EmptyPanel
              icon={Search}
              title="No players match"
              description={`Nothing found for “${search}”. Try a full name, email, or just part of either.`}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQ("");
                    setPage(1);
                  }}
                >
                  Clear search
                </Button>
              }
            />
          ) : (list.data?.length ?? 0) === 0 ? (
            <EmptyPanel
              icon={Users}
              title="No rated players yet"
              description="Players appear here after their first competitive match. Casual games don't affect ratings."
            />
          ) : (
            <ul className="app-card divide-y divide-line/10 overflow-hidden">
              {paged.visible.map((row) => (
                <RatingRow key={row.player.id} row={row} onCorrect={() => setEditing(row)} />
              ))}
            </ul>
          )}
        </div>

        {list.data && list.data.length > 0 && (
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={list.data.length}
            from={paged.from}
            to={paged.to}
            unit="players"
            onPage={setPage}
            label="Player rating pages"
          />
        )}
      </section>

      <section aria-labelledby="corrections-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="corrections-h"
              className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em] sm:text-xl"
            >
              Recent corrections
              {recent.data && recent.data.length > 0 && (
                <span className="rounded-full border border-line/15 bg-court-raised/35 px-2 py-0.5 text-2xs font-bold text-line-dim tabular-nums">
                  {recent.data.length}
                </span>
              )}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-line-dim">
              Manual rating changes, with the reason and who made them.
            </p>
          </div>
        </div>
        {recent.isPending ? (
          <Skeleton className="h-28" />
        ) : recent.error ? (
          <ErrorState message={recent.error.message} onRetry={() => recent.refetch()} />
        ) : (recent.data?.length ?? 0) === 0 ? (
          <div className="app-card flex items-start gap-3 p-4 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line/15 bg-court-raised/40 text-line-dim">
              <SlidersHorizontal className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">No corrections yet</p>
              <p className="mt-1 text-sm text-line-dim">
                When you correct a rating, the old value, new value and reason are kept here for review.
              </p>
            </div>
          </div>
        ) : (
          <ul className="app-card divide-y divide-line/10 overflow-hidden">
            {recent.data?.map((a) => {
              const delta = a.new - a.old;
              return (
                <li
                  key={a.id}
                  className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{a.player.name}</p>
                      <span className="rounded-full border border-line/15 bg-court-raised/35 px-2 py-0.5 text-2xs font-bold tracking-wide text-line-dim uppercase">
                        {a.type}
                      </span>
                      <span className="text-2xs text-line-dim">{ago(a.at)}</span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed break-words text-line-dim">{a.reason}</p>
                    <p className="mt-1 text-xs text-line-dim">By {a.by.name}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-sm">
                    <span className="font-condensed text-line-dim tabular-nums line-through">{a.old}</span>
                    <ArrowRight className="size-3.5 text-line-dim" aria-hidden />
                    <span className="text-base font-bold font-condensed tabular-nums">{a.new}</span>
                    <span
                      className={cn(
                        "rounded-full border px-1.5 py-0.5 text-2xs font-bold tabular-nums",
                        delta >= 0
                          ? "border-field/25 bg-field/10 text-success"
                          : "border-signal-amber/25 bg-signal-amber/10 text-signal-amber",
                      )}
                    >
                      {delta >= 0 ? `+${delta}` : delta}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Correct ${editing.player.name}'s rating` : ""}
        guide="Correct rating"
      >
        {editing && <AdjustForm row={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function RatingRow({ row, onCorrect }: { row: AdminRatingRow; onCorrect: () => void }) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-field/20 bg-field/8 text-xs font-bold text-success">
          {initials(row.player.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{row.player.name}</p>
          <p className="truncate text-xs text-line-dim">{row.player.city ?? row.player.email}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <RatingPill label="Doubles" data={row.doubles} />
        <RatingPill label="Singles" data={row.singles} />
        <Button
          size="sm"
          variant="secondary"
          className="ml-auto sm:ml-0"
          onClick={onCorrect}
          aria-label={`Correct ${row.player.name}'s rating`}
        >
          Correct
        </Button>
      </div>
    </li>
  );
}

function RatingPill({
  label,
  data,
}: {
  label: string;
  data: { rating: number; games: number; provisional: boolean };
}) {
  return (
    <div className="min-w-28 rounded-xl border border-line/12 bg-court-deep/35 px-2.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">{label}</p>
        <p className="text-base leading-none font-extrabold font-condensed tabular-nums">{data.rating}</p>
      </div>
      <p className="mt-1 text-2xs text-line-dim">
        {data.games} rated{data.provisional ? " · provisional" : ""}
      </p>
    </div>
  );
}

function AdjustForm({ row, onDone }: { row: AdminRatingRow; onDone: () => void }) {
  const [type, setType] = useState<"doubles" | "singles">("doubles");
  const [rating, setRating] = useState(String(row.doubles.rating));
  const [reason, setReason] = useState("");
  const adjust = useAdjustRating();
  const toast = useToast();
  const err = adjust.error instanceof ApiError ? adjust.error : null;
  const current = row[type].rating;
  const next = Number(rating);
  const ready = rating !== "" && Number.isFinite(next) && next !== current && reason.trim().length >= 10;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        adjust.mutate(
          { player_id: row.player.id, type, rating: next, reason: reason.trim() },
          {
            onSuccess: () => {
              toast({ tone: "success", message: `${row.player.name}'s ${type} rating is now ${rating}.` });
              onDone();
            },
          },
        );
      }}
    >
      <div className="flex items-center gap-3 rounded-2xl border border-line/10 bg-court-deep/35 p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full border border-field/20 bg-field/8 text-sm font-bold text-success">
          {initials(row.player.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{row.player.name}</p>
          <p className="truncate text-xs text-line-dim">{row.player.city ?? row.player.email}</p>
        </div>
        <div className="ml-auto flex shrink-0 gap-2 text-right">
          <div>
            <p className="text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">Doubles</p>
            <p className="text-sm font-bold font-condensed tabular-nums">{row.doubles.rating}</p>
          </div>
          <div>
            <p className="text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">Singles</p>
            <p className="text-sm font-bold font-condensed tabular-nums">{row.singles.rating}</p>
          </div>
        </div>
      </div>

      <Segmented
        label="Rating to correct"
        value={type}
        onChange={(t) => {
          setType(t);
          setRating(String(row[t].rating));
        }}
        options={[
          { value: "doubles", label: `Doubles (${row.doubles.rating})` },
          { value: "singles", label: `Singles (${row.singles.rating})` },
        ]}
      />
      <Field
        label={`New ${type} rating`}
        hint={`Currently ${current}. Use the rating before the recording error.`}
        error={err?.field("rating")}
      >
        {(p) => (
          <Input
            {...p}
            inputMode="numeric"
            className="max-w-40 font-condensed"
            value={rating}
            onChange={(e) => setRating(e.target.value.replace(/\D/g, ""))}
          />
        )}
      </Field>
      <Field
        label="Reason"
        hint="At least 10 characters. This is shown in the player's rating history and the audit log."
        error={err?.field("reason")}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Score was recorded for the wrong side."
          />
        )}
      </Field>
      <div className="flex items-start gap-3 rounded-xl border border-line/10 bg-court-deep/30 px-4 py-3">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-line-dim" aria-hidden />
        <p className="text-xs leading-relaxed text-line-dim">
          This adds a correction to the player's rating history. Their win/loss record and rated matches do
          not change.
        </p>
      </div>
      {err && !err.field("rating") && !err.field("reason") && (
        <p className="text-sm text-signal-red">{err.message}</p>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-line/10 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" onClick={onDone} disabled={adjust.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={adjust.isPending} disabled={!ready}>
          Save correction
        </Button>
      </div>
    </form>
  );
}

// ── Rules ─────────────────────────────────────────────────

function Rules() {
  const q = useRatingRules();
  if (q.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (q.error) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  return <RulesForm key={JSON.stringify(q.data)} initial={q.data} />;
}

function RulesForm({ initial }: { initial: RatingRulesInput }) {
  const save = useSaveRatingRules();
  const toast = useToast();
  const toRecord = (value: RatingRulesInput) =>
    Object.fromEntries(Object.entries(value).map(([k, x]) => [k, String(x)])) as Record<
      keyof RatingRulesInput,
      string
    >;
  // Older servers don't send the minimum; 2 is the new default.
  const [saved, setSaved] = useState(() => toRecord({ minimum_matches: 2, ...initial }));
  const [v, setV] = useState(saved);
  const err = save.error instanceof ApiError ? save.error : null;
  const keys = Object.keys(v) as Array<keyof RatingRulesInput>;
  const dirty = keys.some((key) => v[key] !== saved[key]);
  const fieldKeys = ["initial", "minimum_matches", "provisional_matches", "k_provisional", "k_established"];
  const generalError = err && !fieldKeys.some((key) => err.field(key)) ? err : null;

  const update = (patch: Partial<typeof v>) => {
    setV((current) => ({ ...current, ...patch }));
    if (save.error) save.reset();
  };
  const discard = () => {
    setV(saved);
    save.reset();
  };

  const field = (key: keyof RatingRulesInput, label: string, hint: string) => (
    <Field label={label} hint={hint} error={err?.field(key)}>
      {(p) => (
        <Input
          {...p}
          inputMode="numeric"
          className="max-w-40 font-condensed"
          value={v[key]}
          onChange={(e) => update({ [key]: e.target.value.replace(/\D/g, "") })}
        />
      )}
    </Field>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const input = {
          initial: Number(v.initial),
          provisional_matches: Number(v.provisional_matches),
          minimum_matches: Number(v.minimum_matches),
          k_provisional: Number(v.k_provisional),
          k_established: Number(v.k_established),
        };
        save.mutate(input, {
          onSuccess: () => {
            setSaved(v);
            toast({ tone: "success", message: "Rating rules saved." });
          },
        });
      }}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <RuleCard
            icon={UserRound}
            title="New players"
            description="Where everyone starts, and when they're ranked."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              {field("initial", "Starting rating", "800 to 2,000. Every new player starts here.")}
              {field(
                "minimum_matches",
                "Matches to be ranked",
                "1 to 20. Earlier rated matches count, but the rating only moves from this one, which also ranks the player.",
              )}
            </div>
          </RuleCard>
          <RuleCard
            icon={TrendingUp}
            title="Rating movement"
            description="The K-factor sets how far a rating can move after one result."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              {field(
                "provisional_matches",
                "Matches at the faster K-factor",
                "1 to 20. A player's first rated matches use the provisional K-factor.",
              )}
              {field(
                "k_provisional",
                "K-factor while provisional",
                "8 to 64. Higher moves new players faster.",
              )}
              {field("k_established", "K-factor after", "8 to 64, no higher than the provisional K-factor.")}
            </div>
          </RuleCard>
        </div>

        <aside className="app-panel h-fit p-5 lg:sticky lg:top-8">
          <p className="app-eyebrow">
            <SlidersHorizontal className="size-3.5" aria-hidden />
            Live preview
          </p>
          <h2 className="mt-2 text-lg font-extrabold tracking-[-0.02em]">How this plays out</h2>
          <div className="mt-4 rounded-xl border border-line/10 bg-court-deep/35 p-3.5">
            <p className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">
              New player starts at
            </p>
            <p className="mt-1 text-2xl font-extrabold font-condensed tabular-nums">{v.initial || "—"}</p>
          </div>
          <dl className="mt-4 flex flex-col gap-3 text-xs">
            <div>
              <dt className="font-semibold text-line">Ranked from</dt>
              <dd className="mt-0.5 text-line-dim">
                Rated match {v.minimum_matches || "—"}. Earlier ones count without moving the rating.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-line">K-factor</dt>
              <dd className="mt-0.5 text-line-dim">
                {v.k_provisional || "—"} for the first {v.provisional_matches || "—"} rated matches, then{" "}
                {v.k_established || "—"}
              </dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-line/10 pt-3 text-xs leading-relaxed text-line-dim">
            Changes apply to matches made official after saving. Past rating changes stay exactly as they
            were, and rankings update straight away.
          </p>
        </aside>
      </div>

      {generalError && (
        <p role="alert" className="text-sm text-signal-red">
          {generalError.message}
        </p>
      )}

      <div className="sticky bottom-20 z-20 flex flex-col gap-3 rounded-2xl border border-line/15 bg-court-surface/95 p-3 shadow-[0_18px_50px_-30px_rgb(0_0_0/0.9)] backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:bottom-4">
        <p aria-live="polite" className="flex items-center gap-2 px-1 text-xs font-semibold">
          <span
            className={cn(
              "size-1.5 rounded-full",
              save.isPending ? "animate-pulse bg-ball" : dirty ? "bg-signal-amber" : "bg-field",
            )}
          />
          <span className={dirty ? "text-signal-amber" : "text-line-dim"}>
            {save.isPending ? "Saving changes…" : dirty ? "Unsaved changes" : "All changes saved"}
          </span>
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={discard}
            disabled={!dirty || save.isPending}
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Discard
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="flex-1 sm:flex-none"
            loading={save.isPending}
            disabled={!dirty}
          >
            <Save className="size-3.5" aria-hidden />
            Save rating rules
          </Button>
        </div>
      </div>
    </form>
  );
}

function RuleCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="app-card overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line/10 px-4 py-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/10 text-success">
          <Icon className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold tracking-[-0.02em]">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">{description}</p>
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

// ── Shared ────────────────────────────────────────────────

function EmptyPanel({
  icon: Icon,
  title,
  description,
  action,
  tone = "default",
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  tone?: "default" | "field";
}) {
  return (
    <div className="app-card flex flex-col items-center px-5 py-12 text-center">
      <span
        className={cn(
          "grid size-12 place-items-center rounded-2xl border",
          tone === "field"
            ? "border-field/25 bg-field/10 text-success"
            : "border-line/15 bg-court-raised/40 text-line-dim",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-4 text-base font-bold">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-line-dim">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
