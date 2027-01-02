import {
  breadcrumbSchema,
  CourtRequestNote,
  EventPlaceDetails,
  OfflineDrawNote,
  PrepareOffline,
  sportsEventSchema,
  SeoHead,
  useSeo,
} from "@courtflex/features";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import {
  ArrowRight,
  Ban,
  CalendarClock,
  CalendarDays,
  Check,
  Clock3,
  ListOrdered,
  MapPin,
  Megaphone,
  Play,
  Plus,
  SlidersHorizontal,
  Trophy,
  Users,
} from "lucide-react";
import type {
  PersonRef,
  TournamentDetail,
  TournamentEntry,
  TournamentFormat,
  TournamentMatchView,
  TournamentPlacement,
  TournamentSummary,
} from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatMoney,
  formatTime,
  prefetchMatchesForOffline,
  useMe,
  useRegisterTournament,
  useStartTournament,
  useTournament,
  useTournamentHosts,
  useTournamentDiscovery,
  useWithdrawTournament,
  bracketParts,
  defaultDivisionId,
  divisionView,
  formatHasPools,
  tournamentFeeLabel,
  tournamentFormatLabels,
  tournamentHasFee,
  tournamentKind,
  waitingFor,
} from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  PageHeader,
  PaginationBar,
  Select,
  Sheet,
  Skeleton,
  Tabs,
  useToast,
} from "@courtflex/ui";
import {
  announceCall,
  AvatarStack,
  EntryAvatars,
  EntryPlayersProvider,
  distanceAway,
  EventDiscussion,
  EventFilterPanel,
  EventShareButton,
  noEventFilters,
  ShareLinkButton,
  useDebouncedValue,
  useNearMe,
  whenRange,
  type EventFilterValues,
  LiveStatus,
  TournamentOrganizerActions,
  TournamentPaymentsPanel,
  TournamentUmpiresPanel,
  DivisionChoice,
  DivisionPicker,
  MatchCourtPicker,
  TournamentCourtRulesPanel,
  TournamentDivisionsPanel,
} from "@courtflex/features";
import { PageBack } from "../../components/PageBack";
import { FeePaymentSheet } from "../../components/FeePaymentSheet";
import { MatchPanel } from "../matches/MatchPage";
import { PlayerPicker } from "../matches/MatchesPages";

const TZ = "Asia/Manila";
const when = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: TZ,
});
const statusLabels: Record<TournamentSummary["status"], string> = {
  registration: "Taking entries",
  in_progress: "Being played",
  completed: "Finished",
  cancelled: "Cancelled",
};

// ── List ──────────────────────────────────────────────────

type PublicTournamentFilter = "all" | "in_progress" | "registration" | "completed";
const PER_PAGE = 10;

export function TournamentsPage() {
  const me = useMe();
  // Only organizers and venue teams can host; a plain player would only be refused.
  const canHost = !!me.data && (me.data.can_organize || (me.data.memberships ?? []).length > 0);
  const hosts = useTournamentHosts(canHost);
  const [status, setStatus] = useState<PublicTournamentFilter>("all");
  const [filters, setFilters] = useState<EventFilterValues>(noEventFilters);
  const [format, setFormat] = useState<TournamentFormat | "">("");
  const [matchType, setMatchType] = useState<"" | "singles" | "doubles">("");
  const [page, setPage] = useState(1);
  const nearMe = useNearMe(filters.radiusKm);
  const search = useDebouncedValue(filters.search);
  const q = useTournamentDiscovery({
    status: status === "all" ? "" : status,
    search,
    ...whenRange(filters),
    price: filters.price,
    openSpots: filters.openSpots,
    level: filters.level,
    near: nearMe.near,
    // Finished ones stay in the list, so the newest come first unless days are chosen.
    sort: filters.when ? "soonest" : "newest",
    format,
    matchType,
    page,
    perPage: PER_PAGE,
  });
  const counts = q.data?.meta.counts;
  const total = q.data?.meta.total ?? 0;
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(noEventFilters) || !!format || !!matchType;
  const change = (next: EventFilterValues) => {
    setFilters(next);
    setPage(1);
  };
  const clear = () => {
    change(noEventFilters);
    setFormat("");
    setMatchType("");
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        eyebrow="Show up. Stand out."
        title="Tournaments"
        description="Run by venues, clubs and organizers. Results count for your rating, like any competitive match."
        actions={
          hosts.data?.length ? (
            <Link
              to={me.data?.is_organizer ? "/organizer/tournaments/new" : "/tournaments/new"}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
            >
              <Plus className="size-4" aria-hidden />
              Run a tournament
            </Link>
          ) : undefined
        }
      />

      <EventFilterPanel
        title="Search tournaments"
        placeholder="Search by tournament, host, venue or city"
        values={filters}
        onChange={change}
        nearMe={nearMe}
        extraCount={Number(!!format) + Number(!!matchType)}
        onClear={clear}
      >
        <Field label="Format">
          {(p) => (
            <Select
              {...p}
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as TournamentFormat | "");
                setPage(1);
              }}
            >
              <option value="">Any format</option>
              {(Object.keys(tournamentFormatLabels) as TournamentFormat[]).map((value) => (
                <option key={value} value={value}>
                  {tournamentFormatLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Singles or doubles">
          {(p) => (
            <Select
              {...p}
              value={matchType}
              onChange={(e) => {
                setMatchType(e.target.value as typeof matchType);
                setPage(1);
              }}
            >
              <option value="">Either</option>
              <option value="singles">Singles</option>
              <option value="doubles">Doubles</option>
            </Select>
          )}
        </Field>
      </EventFilterPanel>

      <Tabs<PublicTournamentFilter>
        label="Filter tournaments"
        value={status}
        onChange={(next) => {
          setStatus(next);
          setPage(1);
        }}
        items={[
          {
            value: "all",
            label: "All",
            count: counts && counts.registration + counts.in_progress + counts.completed,
          },
          { value: "in_progress", label: "Being played", count: counts?.in_progress },
          { value: "registration", label: "Taking entries", count: counts?.registration },
          { value: "completed", label: "Finished", count: counts?.completed },
        ]}
      >
        {() =>
          q.isPending ? (
            <Skeleton className="h-64 rounded-2xl" />
          ) : q.error && !q.data ? (
            <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
          ) : !q.data?.data.length ? (
            <EmptyState
              title={isFiltered ? "No tournaments match" : "No tournaments here yet"}
              body={isFiltered ? "Try other days, another level or a wider distance." : "Check back soon."}
            />
          ) : (
            <>
              <ul className="grid gap-4 md:grid-cols-2">
                {q.data.data.map((t) => (
                  <li key={t.id} className="min-w-0">
                    <TournamentCard t={t} />
                  </li>
                ))}
              </ul>
              <PaginationBar
                page={page}
                totalItems={total}
                pageSize={PER_PAGE}
                onPageChange={(next) => {
                  setPage(next);
                  window.scrollTo({ top: 0 });
                }}
                itemLabel="tournaments"
              />
            </>
          )
        }
      </Tabs>
    </div>
  );
}

export function TournamentCard({ t }: { t: TournamentSummary }) {
  const full = t.entries_count >= t.capacity;
  const fill = t.capacity > 0 ? Math.min(100, (t.entries_count / t.capacity) * 100) : 0;
  return (
    <Link
      to={`/tournaments/${t.slug}`}
      className="app-card app-card-hover group flex h-full flex-col overflow-hidden"
    >
      {t.cover_url && (
        <img src={t.cover_url} alt="" loading="lazy" className="aspect-[3/1] w-full object-cover" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 bg-court-deep/20 px-5 py-2.5 text-xs text-line-dim">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 font-semibold",
            t.status === "in_progress" && "text-line",
            t.status === "registration" && "text-success",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              t.status === "in_progress"
                ? "animate-pulse bg-signal-red"
                : t.status === "registration"
                  ? "bg-field"
                  : "bg-line-dim/60",
            )}
          />
          {t.court_request?.status === "pending" ? "Waiting for the venue" : statusLabels[t.status]}
        </span>
        <span className="font-medium">{tournamentKind(t)}</span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-xl leading-tight font-extrabold tracking-[-0.025em] group-hover:text-accent">
          {t.name}
        </h3>
        <p className="mt-1 text-sm text-line-dim">
          by {t.host.name}
          {t.access &&
            t.access !== "public" &&
            (t.access === "private" ? " · Invited players only" : " · Link only")}
        </p>
        <ul className="mt-4 flex flex-col gap-1.5 text-sm">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden />
            <span className="min-w-0">{when.format(new Date(t.starts_at))}</span>
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0 text-success" aria-hidden />
            <span className="min-w-0 truncate">
              {t.venue.name}, {t.venue.city}
              {t.distance_km != null && ` · ${distanceAway(t.distance_km)}`}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <Users className="size-4 shrink-0 text-line-dim" aria-hidden />
            <span className="min-w-0">
              {t.entries_count} of {t.capacity}{" "}
              {t.division_names?.length ? "entries" : t.match_type === "doubles" ? "teams" : "players"}
              {t.status === "registration" && full && <span className="text-signal-amber"> · full</span>}
            </span>
            <AvatarStack players={t.faces ?? []} />
          </li>
        </ul>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-2xs font-semibold text-line-dim">
            <span>Entries</span>
            <span className="font-condensed tabular-nums">
              {t.entries_count}/{t.capacity}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-court-raised">
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500",
                full ? "bg-signal-amber" : "bg-field",
              )}
              style={{ width: `${fill}%` }}
            />
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line/10 pt-4 text-sm">
          {t.champion ? (
            <span className="flex min-w-0 items-center gap-2 font-semibold text-accent">
              <Trophy className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{t.champion.name}</span>
            </span>
          ) : (
            <span className="text-line-dim">
              {tournamentHasFee(t) ? `${tournamentFeeLabel(t)} entry` : "Free entry"}
            </span>
          )}
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-line-dim transition-colors group-hover:text-accent">
            Open
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

// ── One tournament ────────────────────────────────────────

const statusTone: Record<TournamentSummary["status"], string> = {
  registration: "border-ball/30 bg-ball/10 text-accent",
  in_progress: "border-field/30 bg-field/10 text-success",
  completed: "border-line/15 bg-court-raised/35 text-line-dim",
  cancelled: "border-signal-red/30 bg-signal-red/10 text-signal-red",
};

/** The UI's timezone, e.g. "Manila", for the "When" hint. */
const zoneLabel = (timeZone: string) => timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;

export function TournamentPage() {
  const { slug } = useParams();
  const inOrganizer = useLocation().pathname.startsWith("/organizer");
  const token = useSearchParams()[0].get("token");
  const q = useTournament(slug, token);
  if (q.isPending) return <TournamentSkeleton />;
  // A refresh that fails keeps the last scores; a page that was hidden goes away.
  if (!q.data || (q.error instanceof ApiError && q.error.status === 404))
    return (
      <div className="mx-auto w-full max-w-6xl">
        <PageBack to={inOrganizer ? "/organizer/tournaments" : "/tournaments"} className="mb-0">
          Tournaments
        </PageBack>
        {q.error instanceof ApiError && q.error.status === 404 && <SeoHead title="Page Not Found" noIndex />}
        <div className="mx-auto max-w-lg py-10">
          <ErrorState
            message={q.error?.message ?? "This tournament couldn't be opened."}
            onRetry={() => q.refetch()}
          />
        </div>
      </div>
    );
  // Keyed by status: starting the tournament opens the new draw.
  return (
    <EntryPlayersProvider entries={q.data.entries}>
      <Tournament
        key={q.data.status}
        t={q.data}
        status={
          <LiveStatus
            updatedAt={q.data.updated_at ? Date.parse(q.data.updated_at) : q.dataUpdatedAt}
            failing={q.failureCount > 0 || q.isError}
            live={q.data.status === "in_progress"}
            onRefresh={() => void q.refetch()}
          />
        }
      />
    </EntryPlayersProvider>
  );
}

type View = "draw" | "matches" | "leaderboard" | "entries";

function Tournament({ t, status }: { t: TournamentDetail; status: ReactNode }) {
  const [view, setView] = useState<View>(t.status === "registration" ? "entries" : "draw");
  // The same page serves the public list (/tournaments/:slug) and the organizer area.
  const inOrganizer = useLocation().pathname.startsWith("/organizer");
  const me = useMe();
  const [params] = useSearchParams();
  const token = params.get("token");
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  useSeo({
    title: `${t.name} — Pickleball Tournament`,
    description:
      t.description?.trim() ||
      `Follow ${t.name} pickleball tournament at ${t.venue.name}${t.venue.city ? ` in ${t.venue.city}` : ""}. View draws, schedules, and live results on CourtFlex.`,
    canonicalPath: `/tournaments/${t.slug}`,
    noIndex: inOrganizer || (t.visibility ?? "public") !== "public",
    jsonLd: inOrganizer
      ? undefined
      : [
          sportsEventSchema({
            name: t.name,
            description: t.description,
            path: `/tournaments/${t.slug}`,
            startDate: t.starts_at,
            locationName: t.venue.name,
            city: t.venue.city,
          }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Tournaments", path: "/tournaments" },
            { name: t.name, path: `/tournaments/${t.slug}` },
          ]),
        ],
  });
  const [divisionId, setDivisionId] = useState(() => defaultDivisionId(t));
  // The draw, tables and entries below show one division at a time.
  const shown = divisionView(t, divisionId);
  const hasDivisions = shown !== t;
  const knockout = shown.matches.filter((m) => m.stage === "knockout");
  const noun = hasDivisions ? "entries" : t.match_type === "doubles" ? "teams" : "players";
  const spots = Math.max(t.capacity - t.entries_count, 0);
  const full = t.capacity > 0 && t.entries_count >= t.capacity;
  const entriesHint = full
    ? `Full · ${noun}`
    : t.status === "registration"
      ? `${spots} spots left`
      : t.status === "in_progress"
        ? "Registration closed"
        : "Final field";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <PageBack to={inOrganizer ? "/organizer/tournaments" : "/tournaments"} className="mb-0">
        Tournaments
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="tournament-h">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-bold",
                statusTone[t.status],
              )}
            >
              {t.status === "in_progress" && (
                <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-field" />
              )}
              {t.court_request?.status === "pending" ? "Waiting for the venue" : statusLabels[t.status]}
            </span>
            <span className="inline-flex h-6 items-center rounded-full border border-line/15 bg-court-deep/30 px-2.5 text-2xs font-semibold text-line-dim">
              {tournamentKind(t)}
            </span>
          </div>

          <h1
            id="tournament-h"
            className="mt-4 max-w-3xl text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere] sm:text-4xl"
          >
            {t.name}
          </h1>
          <p className="mt-2 text-sm text-line/75">
            Hosted by <span className="font-semibold text-line">{t.host.name}</span> · {t.venue.city}
          </p>
          {t.description && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-line/75">{t.description}</p>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2 sm:grid-cols-4">
            <Fact
              icon={CalendarDays}
              label="When"
              value={formatDateShort(t.starts_at, TZ)}
              hint={`${formatTime(t.starts_at, TZ)} · ${zoneLabel(TZ)} time`}
            />
            <Fact icon={MapPin} label="Where" value={t.venue.name} hint={t.venue.city} />
            <Fact
              icon={Users}
              label="Entries"
              value={`${t.entries_count} of ${t.capacity}`}
              hint={entriesHint}
              extra={
                <div
                  className="mt-2 h-1 overflow-hidden rounded-full bg-line/10"
                  role="progressbar"
                  aria-label={`${t.entries_count} of ${t.capacity} ${noun} entered`}
                  aria-valuemin={0}
                  aria-valuemax={t.capacity}
                  aria-valuenow={t.entries_count}
                >
                  <span
                    className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
                    style={{
                      width: `${t.capacity > 0 ? Math.min((t.entries_count / t.capacity) * 100, 100) : 0}%`,
                    }}
                  />
                </div>
              }
            />
            <Fact
              icon={Trophy}
              label="Entry"
              value={tournamentFeeLabel(t)}
              hint={tournamentHasFee(t) ? "Paid to the host" : "No entry fee"}
            />
          </dl>
        </div>
      </section>

      <CourtRequestNote
        request={t.court_request}
        venueName={t.venue.name}
        isHost={t.can_manage}
        noun="tournament"
        className="mt-4"
      />

      <EventPlaceDetails venue={t.venue} className="mt-4" />

      {/* The organizer can save the whole tournament on this device before play. */}
      {inOrganizer && t.status !== "completed" && t.status !== "cancelled" && (
        <PrepareOffline
          kind="tournament"
          id={t.id}
          aliases={[t.slug]}
          title={t.name}
          serverUpdatedAt={t.updated_at ?? null}
          runsEvent={t.can_manage}
          // Each match of the draw too, so it opens and can be scored offline.
          extra={(qc) =>
            prefetchMatchesForOffline(
              qc,
              t.matches.flatMap((m) => (m.match ? [m.match.id] : [])),
            )
          }
          className="mt-4"
        />
      )}
      {inOrganizer && t.can_manage && (
        <OfflineDrawNote
          tournamentId={t.id}
          pending={t.offline_pending}
          champion={t.status === "completed" ? null : t.champion?.name}
          className="mt-3"
        />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {status}
        <div className="flex flex-wrap gap-2">
          {t.visibility !== "private" && (
            <ShareLinkButton title={t.name} path={`/tournaments/${t.slug}${query}`} />
          )}
          {t.can_manage && <EventShareButton kind="tournament" eventId={t.id} />}
        </div>
      </div>

      {t.status === "completed" && (
        <Link
          to={`/tournaments/${t.slug}/report${query}`}
          className="app-card app-card-hover mt-4 flex min-h-12 items-center gap-3 px-4 py-3 text-sm font-semibold"
        >
          <Trophy className="size-4 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 flex-1">Read the final report</span>
          <ArrowRight className="size-4 shrink-0 text-line-dim" aria-hidden />
        </Link>
      )}

      {me.data && (
        <EventDiscussion
          type="tournament"
          eventId={t.id}
          openAtStart={params.has("discussion")}
          className="mt-4"
        />
      )}

      {t.status === "cancelled" && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-2xl border border-signal-red/40 bg-signal-red/8 p-4 text-sm"
        >
          <Ban className="mt-0.5 size-4 shrink-0 text-signal-red" aria-hidden />
          <p>
            <strong>This tournament was cancelled.</strong>{" "}
            <span className="text-line-dim">{t.cancel_reason || "No reason was given."}</span>
          </p>
        </div>
      )}

      {(t.status === "registration" || t.can_manage) && (
        <div className="mt-4 flex flex-col gap-3">
          {t.status === "registration" && !t.can_manage && <Registration t={t} />}
          {t.can_manage && <Organizer t={t} />}
          {t.can_handle_payments &&
            (tournamentHasFee(t) || t.entries.some((e) => e.payment_status !== "none")) && (
              <TournamentPaymentsPanel tournamentId={t.id} />
            )}
          {t.can_manage && (
            <TournamentUmpiresPanel
              tournamentId={t.id}
              ended={t.status === "completed" || t.status === "cancelled"}
            />
          )}
          {t.can_manage && <TournamentDivisionsPanel tournament={t} />}
          {t.can_manage && <TournamentCourtRulesPanel tournament={t} />}
        </div>
      )}

      {hasDivisions && (
        <div className="mt-4">
          <DivisionPicker tournament={t} value={divisionId} onChange={setDivisionId} />
        </div>
      )}

      {shown.podium.length > 0 && <Podium podium={shown.podium} />}

      {shown.my_entry_id &&
        (shown.status === "in_progress" || shown.status === "completed") &&
        (shown.leaderboard?.length ?? 0) > 0 && <MyTournamentStats t={shown} />}

      <div className="mt-5 grid items-start gap-5 sm:mt-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <Tabs<View>
            label="Tournament"
            value={view}
            onChange={setView}
            items={[
              { value: "draw", label: "Draw", disabled: t.status === "registration" },
              {
                value: "matches",
                label: "Matches",
                count: shown.matches.length,
                disabled: shown.matches.length === 0,
              },
              {
                value: "leaderboard",
                label: "Leaderboard",
                count: shown.leaderboard?.length ?? 0,
                disabled: t.status === "registration" || (shown.leaderboard?.length ?? 0) === 0,
              },
              { value: "entries", label: "Entries", count: shown.entries.length },
            ]}
          >
            {(v) =>
              v === "entries" ? (
                <Entries t={shown} />
              ) : v === "matches" ? (
                <Matches t={shown} />
              ) : v === "leaderboard" ? (
                <TournamentLeaderboard t={shown} />
              ) : (
                <Draw t={shown} knockout={knockout} />
              )
            }
          </Tabs>
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Tournament details">
          <DetailsPanel t={shown} />
          <RegistrationPanel t={shown} noun={shown.match_type === "doubles" ? "teams" : "players"} />
        </aside>
      </div>
    </div>
  );
}

/** A key value inside the hero, with an optional micro-detail (progress, note). */
function MyTournamentStats({ t }: { t: TournamentDetail }) {
  const mine = (t.leaderboard ?? []).find((row) => row.entry_id === t.my_entry_id);
  if (!mine) return null;

  return (
    <section aria-label="Your tournament stats" className="app-panel mt-4 border-ball/30 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="app-eyebrow">
            <Trophy className="size-3.5" aria-hidden />
            Your Tournament Stats
          </p>
          <h2 className="mt-1 text-lg font-extrabold tracking-[-0.02em]">
            Rank #{mine.rank} · {mine.name}
          </h2>
        </div>
        {mine.is_champion && (
          <span className="rounded-full border border-ball/40 bg-ball/15 px-3 py-1 text-xs font-bold text-accent">
            Champion
          </span>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
          <dt className="text-2xs font-bold tracking-wider text-line-dim uppercase">Played</dt>
          <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums">{mine.played}</dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
          <dt className="text-2xs font-bold tracking-wider text-line-dim uppercase">W–L</dt>
          <dd className="mt-0.5 text-xl font-extrabold font-condensed text-accent tabular-nums">
            {mine.wins}–{mine.losses}
          </dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
          <dt className="text-2xs font-bold tracking-wider text-line-dim uppercase">Win %</dt>
          <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums">{mine.win_pct}%</dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
          <dt className="text-2xs font-bold tracking-wider text-line-dim uppercase">Pts For</dt>
          <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums">{mine.points_for}</dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
          <dt className="text-2xs font-bold tracking-wider text-line-dim uppercase">Pt Diff</dt>
          <dd
            className={cn(
              "mt-0.5 text-xl font-extrabold font-condensed tabular-nums",
              mine.point_diff > 0 ? "text-success" : mine.point_diff < 0 ? "text-signal-red" : "",
            )}
          >
            {mine.point_diff > 0 ? `+${mine.point_diff}` : mine.point_diff}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function TournamentLeaderboard({ t }: { t: TournamentDetail }) {
  const rows = t.leaderboard ?? [];
  if (rows.length === 0) {
    return (
      <div className="app-panel p-6 text-center text-sm text-line-dim">
        Leaderboard standings will appear once matches are played.
      </div>
    );
  }

  return (
    <section aria-label="Tournament leaderboard" className="app-panel overflow-hidden">
      <header className="flex items-center justify-between gap-3 border-b border-line/10 px-5 py-4">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-accent" aria-hidden />
          <h2 className="text-base font-bold tracking-[-0.02em]">Tournament Leaderboard</h2>
        </div>
        <span className="text-xs font-semibold text-line-dim tabular-nums">
          {rows.length} {t.match_type === "doubles" ? "teams" : "players"}
        </span>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Tournament leaderboard</caption>
          <thead>
            <tr className="border-b border-line/10 text-left text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
              <th scope="col" className="py-2.5 pr-2 pl-5">
                Rank
              </th>
              <th scope="col" className="py-2.5 pr-3">
                Entry
              </th>
              <th scope="col" className="px-2 py-2.5 text-right">
                P
              </th>
              <th scope="col" className="px-2 py-2.5 text-right">
                W–L
              </th>
              <th scope="col" className="hidden px-2 py-2.5 text-right sm:table-cell">
                Win %
              </th>
              <th scope="col" className="hidden px-2 py-2.5 text-right sm:table-cell">
                PF–PA
              </th>
              <th scope="col" className="py-2.5 pr-5 pl-2 text-right">
                Diff
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/8">
            {rows.map((row) => {
              const isMe = t.my_entry_id === row.entry_id;
              return (
                <tr key={row.entry_id} className={cn(isMe && "bg-ball/10")}>
                  <td className="py-2.5 pr-2 pl-5 font-bold font-condensed tabular-nums">#{row.rank}</td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2 align-middle">
                      <EntryAvatars entry={{ id: row.entry_id, name: row.name }} />
                      <span className={cn("font-semibold", isMe && "text-accent")}>{row.name}</span>
                    </span>
                    {isMe && (
                      <span className="ml-2 rounded-full bg-ball/20 px-2 py-0.5 text-2xs font-bold text-accent uppercase">
                        You
                      </span>
                    )}
                    {row.is_champion && (
                      <span className="ml-2 rounded-full bg-field/20 px-2 py-0.5 text-2xs font-bold text-success uppercase">
                        Champion
                      </span>
                    )}
                    {row.qualification === "in" && (
                      <span className="ml-2 rounded-full bg-field/12 px-2 py-0.5 text-2xs font-bold text-success uppercase">
                        Still in
                      </span>
                    )}
                    {row.qualification === "out" && (
                      <span className="ml-2 rounded-full border border-line/12 px-2 py-0.5 text-2xs font-bold text-line-dim uppercase">
                        Out
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right font-condensed text-line-dim tabular-nums">
                    {row.played}
                  </td>
                  <td className="px-2 py-2.5 text-right font-bold font-condensed tabular-nums">
                    {row.wins}–{row.losses}
                  </td>
                  <td className="hidden px-2 py-2.5 text-right font-condensed text-line-dim tabular-nums sm:table-cell">
                    {row.win_pct}%
                  </td>
                  <td className="hidden px-2 py-2.5 text-right font-condensed text-line-dim tabular-nums sm:table-cell">
                    {row.points_for}–{row.points_against}
                  </td>
                  <td className="py-2.5 pr-5 pl-2 text-right font-condensed text-line-dim tabular-nums">
                    {row.point_diff > 0 ? `+${row.point_diff}` : row.point_diff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** A key value inside the hero, with an optional micro-detail (progress, note). */
function Fact({
  icon: Icon,
  label,
  value,
  hint,
  extra,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
  hint?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-surface/35 px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">
        <Icon className="size-3.5 shrink-0 text-success" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1.5 line-clamp-2 text-sm leading-snug font-semibold [overflow-wrap:anywhere]">
        {value}
      </dd>
      {hint && <dd className="mt-0.5 text-[0.7rem] leading-snug text-line-dim">{hint}</dd>}
      {extra && <dd>{extra}</dd>}
    </div>
  );
}

/** The rules as set when the tournament was created. */
function DetailsPanel({ t }: { t: TournamentDetail }) {
  return (
    <section aria-labelledby="format-heading" className="app-panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
          <SlidersHorizontal className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="format-heading" className="text-base font-bold tracking-[-0.02em]">
            Format &amp; rules
          </h2>
          <p className="text-xs text-line-dim">
            {t.match_type === "doubles" ? "Doubles" : "Singles"} · {zoneLabel(TZ)} time
          </p>
        </div>
      </header>
      <dl className="divide-y divide-line/8 px-4 text-sm">
        <DetailRow label="Draw">
          {tournamentFormatLabels[t.format]}
          {formatHasPools(t.format) && t.pools ? ` · ${t.pools} pools` : ""}
        </DetailRow>
        <DetailRow label="Games">
          To {t.game.target} · win by {t.game.win_by}
          {t.game.cap ? ` · cap ${t.game.cap}` : ""}
          {t.game.time_limit_minutes ? ` · ${t.game.time_limit_minutes} min` : ""}
        </DetailRow>
        <DetailRow label="Match">{t.game.best_of === 3 ? "Best of 3 games" : "Single game"}</DetailRow>
        <DetailRow label="Scoring">{t.game.scoring === "rally" ? "Rally" : "Side-out"}</DetailRow>
        <div className="py-3">
          <dt className="text-xs text-line-dim">Courts</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {t.courts.length > 0 ? (
              t.courts.map((c) => (
                <span
                  key={c.id}
                  className="rounded-full border border-line/12 bg-court-deep/30 px-2.5 py-1 text-xs font-semibold text-line-dim"
                >
                  {c.name}
                </span>
              ))
            ) : (
              <span className="text-xs text-line-dim">None booked</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="shrink-0 text-xs text-line-dim">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold">{children}</dd>
    </div>
  );
}

/** Deadline, fee and field size, side by side with the draw. */
function RegistrationPanel({ t, noun }: { t: TournamentDetail; noun: "teams" | "players" }) {
  return (
    <section aria-labelledby="registration-heading" className="app-panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent">
          <CalendarClock className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="registration-heading" className="text-base font-bold tracking-[-0.02em]">
            Registration
          </h2>
          <p className="text-xs text-line-dim">{t.status === "registration" ? "Open now" : "Closed"}</p>
        </div>
      </header>
      <dl className="divide-y divide-line/8 px-4 text-sm">
        <DetailRow label="Closes">
          {formatDateShort(t.registration_closes_at, TZ)} · {formatTime(t.registration_closes_at, TZ)}
        </DetailRow>
        <DetailRow label="Entry">
          {Number(t.entry_fee) > 0
            ? `${formatMoney(t.entry_fee)} per ${t.match_type === "doubles" ? "team" : "player"}`
            : "Free"}
        </DetailRow>
        <DetailRow label="Field">
          {t.capacity} {noun}
        </DetailRow>
      </dl>
    </section>
  );
}

/** The player's own registration action, kept above the draw so it is easy to find. */
function Registration({ t: tournament }: { t: TournamentDetail }) {
  const divisions = tournament.divisions ?? [];
  const takingPlayers = divisions.filter((d) => d.can_register);
  const [chosen, setChosen] = useState<string | null>(null);
  const mine = tournament.entries.find((e) => e.id === tournament.my_entry_id)?.division_id;
  // With one division to enter there is nothing to choose.
  const divisionId = mine ?? chosen ?? (takingPlayers.length === 1 ? takingPlayers[0]!.id : null);
  const t = divisionView(tournament, divisionId);
  const me = useMe();
  const register = useRegisterTournament(t.id);
  const withdraw = useWithdrawTournament(t.id);
  const toast = useToast();
  const [partner, setPartner] = useState<PersonRef | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const err = register.error instanceof ApiError ? register.error : null;
  const fee = Number(t.entry_fee) > 0 ? t.entry_fee : "0.00";
  if (t.status !== "registration") return null;

  if (t.my_entry_id) {
    const entry = t.entries.find((e) => e.id === t.my_entry_id);
    const pendingPayment = entry?.payment_status === "pending";
    return (
      <section aria-label="Your entry" className="app-panel overflow-hidden border-field/35">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-field/25 bg-field/10 text-success">
              <Check className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {pendingPayment ? "Waiting for payment confirmation." : "You're in."}
              </p>
              <p className="mt-0.5 text-sm text-line-dim">
                {pendingPayment
                  ? `${entry?.name}. The organizer is checking your ${formatMoney(t.entry_fee)} payment. Your place is held meanwhile.`
                  : `${entry?.name}. The draw is made when the organizer starts the tournament.`}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            loading={withdraw.isPending}
            onClick={() =>
              withdraw.mutate(
                {},
                { onSuccess: () => toast({ tone: "success", message: "You've withdrawn." }) },
              )
            }
          >
            Withdraw
          </Button>
        </div>
      </section>
    );
  }

  if (!t.can_register) {
    if (!t.register_note) return null;
    return (
      <section className="app-panel p-4 text-sm text-line-dim sm:p-5">
        <div className="flex items-start gap-2.5">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-line-dim" aria-hidden />
          <p>
            {t.register_note}
            {!me.data && (
              <>
                {" "}
                <Link
                  to="/login"
                  state={{ from: `/tournaments/${t.slug}` }}
                  className="font-semibold text-accent underline underline-offset-4"
                >
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </section>
    );
  }

  const needsDivision = divisions.length > 0 && !divisionId;
  const doubles = !needsDivision && t.match_type === "doubles";
  const places = Math.max(t.capacity - t.entries_count, 0);
  return (
    <section aria-labelledby="register-h" className="app-panel overflow-hidden border-ball/30">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent">
          <Trophy className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="register-h" className="text-base font-bold tracking-[-0.02em]">
            Register
          </h2>
          <p className="text-xs text-line-dim">
            {places} of {t.capacity} places left · Closes {formatDateShort(t.registration_closes_at, TZ)} ·{" "}
            {formatTime(t.registration_closes_at, TZ)}
          </p>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        {divisions.length > 0 && (
          <DivisionChoice divisions={divisions} value={divisionId} onChange={setChosen} />
        )}
        <div className={cn("flex flex-col gap-4", doubles && "sm:flex-row sm:items-end sm:justify-between")}>
          {doubles && (
            <div className="min-w-0 sm:w-full sm:max-w-md">
              <PlayerPicker
                label="Your partner"
                chosen={partner ? [partner] : []}
                max={1}
                exclude={[
                  me.data?.id ?? "",
                  ...tournament.entries.flatMap((e) => e.players.map((p) => p.id)),
                ]}
                onAdd={setPartner}
                onRemove={() => setPartner(null)}
              />
            </div>
          )}
          <Button
            variant="primary"
            className={cn("w-full sm:w-fit", doubles && "sm:shrink-0")}
            disabled={needsDivision || (doubles && !partner)}
            loading={register.isPending}
            onClick={() => {
              if (Number(fee) > 0) {
                setPayOpen(true);
                return;
              }
              register.mutate(
                { division_id: divisionId ?? undefined, partner_id: doubles ? partner?.id : undefined },
                { onSuccess: () => toast({ tone: "success", message: `You're registered for ${t.name}.` }) },
              );
            }}
          >
            {doubles ? "Register our team" : "Register"}
            {!needsDivision && Number(fee) > 0 ? ` · ${formatMoney(fee)}` : ""}
          </Button>
        </div>
        {err && !payOpen && (
          <p role="alert" className="text-sm text-signal-red">
            {err.field("division_id") ?? err.field("partner_id") ?? err.message}
          </p>
        )}
      </div>
      <FeePaymentSheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Pay your entry fee"
        description={`${t.name} · ${t.venue.name}`}
        channels={t.payment_channels}
        amount={fee}
        pending={register.isPending}
        error={register.error}
        submitLabel="Register and send payment"
        onSubmit={(values) =>
          register.mutate(
            {
              division_id: divisionId ?? undefined,
              partner_id: doubles ? partner?.id : undefined,
              ...values,
            },
            {
              onSuccess: () => {
                setPayOpen(false);
                toast({
                  tone: "success",
                  message:
                    values.payment_method === "cash"
                      ? `You're registered for ${t.name}. Pay ${formatMoney(t.entry_fee)} at the venue.`
                      : "Payment sent. Your entry is held until the organizer confirms it.",
                });
              },
            },
          )
        }
      />
    </section>
  );
}

function Organizer({ t }: { t: TournamentDetail }) {
  const start = useStartTournament(t.id);
  const toast = useToast();
  const navigate = useNavigate();
  const inOrganizer = useLocation().pathname.startsWith("/organizer");
  if (t.status === "completed" || t.status === "cancelled") return null;

  return (
    <section aria-labelledby="org-h" className="app-panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
          <SlidersHorizontal className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="org-h" className="text-base font-bold tracking-[-0.02em]">
            Organizer
          </h2>
          <p className="text-xs text-line-dim">You run this tournament</p>
        </div>
      </header>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <p className="max-w-2xl text-sm leading-relaxed text-line-dim">
          {t.status === "registration"
            ? "Starting makes the draw: entries are seeded by rating and the first matches are created, each scored by the court's umpire, or by you if it has none. No one can register or withdraw after that."
            : "Each match has its own page: start it, keep score or hand scoring to someone, and submit the result. Winners move on by themselves."}
        </p>
        {start.error && (
          <p role="alert" className="text-sm text-signal-red">
            {start.error.message}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {t.status === "registration" && (
            <Button
              variant="primary"
              loading={start.isPending}
              onClick={() =>
                start.mutate(
                  {},
                  { onSuccess: () => toast({ tone: "success", message: "The draw is made." }) },
                )
              }
            >
              <Play className="size-4" aria-hidden />
              Start tournament ({t.entries_count}{" "}
              {t.divisions?.length ? "entries" : t.match_type === "doubles" ? "teams" : "players"})
            </Button>
          )}
          <TournamentOrganizerActions
            tournament={t}
            timeZone={TZ}
            onDeleted={() => navigate(inOrganizer ? "/organizer/tournaments" : "/tournaments")}
          />
        </div>
      </div>
    </section>
  );
}

function Entries({ t }: { t: TournamentDetail }) {
  const noun = t.match_type === "doubles" ? "teams" : "players";
  const sorted = [...t.entries].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));

  if (sorted.length === 0) {
    return (
      <div className="app-panel flex flex-col items-start gap-3 p-5">
        <span className="grid size-11 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
          <Users className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">The field is still open</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
            No {noun} have registered yet. The draw is made when the organizer starts the tournament.
          </p>
        </div>
      </div>
    );
  }

  const full = t.entries_count >= t.capacity;
  return (
    <div className="flex flex-col gap-3">
      <div className="app-card flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {sorted.length} of {t.capacity} {noun} entered
          </p>
          <p className="mt-0.5 text-xs text-line-dim">
            {full
              ? "The field is full."
              : t.status === "registration"
                ? `${t.capacity - t.entries_count} spots left.`
                : "Registration is closed."}{" "}
            Seeded by combined rating.
          </p>
        </div>
        <div className="w-full sm:ml-auto sm:w-52">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-line/10"
            role="progressbar"
            aria-label={`${sorted.length} of ${t.capacity} ${noun} entered`}
            aria-valuemin={0}
            aria-valuemax={t.capacity}
            aria-valuenow={sorted.length}
          >
            <span
              className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
              style={{
                width: `${t.capacity > 0 ? Math.min((sorted.length / t.capacity) * 100, 100) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      <ul className="grid gap-2.5 sm:grid-cols-2">
        {sorted.map((e, i) => (
          <EntryCard key={e.id} entry={e} position={i + 1} mine={e.id === t.my_entry_id} />
        ))}
      </ul>
    </div>
  );
}

function EntryCard({ entry, position, mine }: { entry: TournamentEntry; position: number; mine: boolean }) {
  const seed = entry.seed ?? position;
  return (
    <li className={cn("app-card flex min-w-0 items-center gap-3 p-3.5", mine && "border-ball/35 bg-ball/8")}>
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg border text-sm font-bold font-condensed tabular-nums",
          seed <= 4
            ? "border-ball/30 bg-ball/10 text-accent"
            : "border-line/12 bg-court-deep/40 text-line-dim",
        )}
        title={`Seed ${seed}`}
      >
        {seed}
      </span>
      <AvatarStack players={entry.players} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="text-sm font-semibold [overflow-wrap:anywhere]">
            {/* Singles: the full name tells apart players who share a first name. */}
            {entry.players.length === 1 ? entry.players[0]!.name : entry.name}
          </span>
          {mine && (
            <span className="shrink-0 rounded-full border border-ball/30 bg-ball/15 px-1.5 py-0.5 text-2xs font-bold tracking-[0.06em] text-accent uppercase">
              You
            </span>
          )}
        </span>
        {entry.players.length > 1 && (
          <span className="mt-0.5 block truncate text-xs text-line-dim">
            {entry.players.map((p) => p.name).join(" · ")}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm leading-none font-semibold font-condensed tabular-nums">
          {entry.rating}
        </span>
        <span className="mt-0.5 block text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">
          Rating
        </span>
      </span>
    </li>
  );
}

function Draw({ t, knockout }: { t: TournamentDetail; knockout: TournamentMatchView[] }) {
  if (t.status === "cancelled") {
    return (
      <div className="app-panel flex items-start gap-3 p-5 text-sm text-line-dim">
        <Ban className="mt-0.5 size-4 shrink-0 text-signal-red" aria-hidden />
        The draw was called off.
      </div>
    );
  }

  const nothingYet = t.standings.length === 0 && knockout.length === 0;

  return (
    <div className="flex flex-col gap-4">
      {!nothingYet && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line/10 bg-court-surface/40 px-4 py-2.5 text-xs text-line-dim">
          <li className="inline-flex items-center gap-1.5">
            <Check className="size-3.5 text-success" aria-hidden /> Winner
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-signal-red" /> Live
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden /> Awaiting result
          </li>
        </ul>
      )}
      {t.standings.map((s) => (
        <Group key={s.pool ?? "rr"} t={t} pool={s.pool} />
      ))}
      {formatHasPools(t.format) && knockout.length === 0 && t.status === "in_progress" && (
        <p className="rounded-2xl border border-dashed border-line/15 p-4 text-sm text-line-dim">
          The knockout starts when every pool match is done: the top two of each pool go through.
        </p>
      )}
      {knockout.length > 0 &&
        bracketParts(knockout, formatHasPools(t.format) ? "Knockout" : "Bracket").map((part) => (
          <Bracket key={part.key} t={t} id={part.key} title={part.title} list={part.matches} />
        ))}
      {nothingYet && (
        <div className="app-panel flex flex-col items-start gap-3 p-5">
          <span className="grid size-11 place-items-center rounded-full border border-field/25 bg-field/10 text-success">
            <Trophy className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">The draw is not out yet</h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
              {t.status === "registration"
                ? "Entries close first. The organizer starts the tournament to seed the draw."
                : "Matches appear here as soon as the draw is made."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** A round-robin table and its matches (one per pool in pool play). */
function Group({ t, pool }: { t: TournamentDetail; pool: string | null }) {
  const table = t.standings.find((s) => s.pool === pool);
  const list = t.matches.filter((m) => m.pool === pool && m.stage !== "knockout");
  const advance = formatHasPools(t.format) ? 2 : 1;
  if (!table) return null;
  const played = list.filter((m) => m.winner_entry_id).length;

  return (
    <section aria-labelledby={`group-${pool ?? "rr"}`} className="app-panel overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-ball/25 bg-ball/10 text-accent">
            <ListOrdered className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={`group-${pool ?? "rr"}`} className="text-base font-bold tracking-[-0.02em]">
              {pool ? `Pool ${pool}` : "Standings"}
            </h2>
            <p className="text-xs text-line-dim">
              {list.length} matches · {played} played
            </p>
          </div>
        </div>
        {formatHasPools(t.format) && <span className="text-xs text-line-dim">Top {advance} advance</span>}
      </header>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{pool ? `Pool ${pool} standings` : "Standings"}</caption>
          <thead>
            <tr className="border-b border-line/10 bg-court-deep/20 text-left text-2xs font-bold tracking-[0.1em] text-line-dim uppercase">
              <th scope="col" className="w-9 py-2 pl-4">
                #
              </th>
              <th scope="col" className="py-2">
                {t.match_type === "doubles" ? "Team" : "Player"}
              </th>
              <th scope="col" className="w-10 py-2 text-right">
                P
              </th>
              <th scope="col" className="w-9 py-2 text-right">
                W
              </th>
              <th scope="col" className="w-9 py-2 text-right">
                L
              </th>
              <th scope="col" className="hidden py-2 pr-4 text-right md:table-cell">
                PF–PA
              </th>
              <th scope="col" className="w-14 py-2 pr-4 text-right">
                +/−
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => {
              const advancing = i < advance;
              const mine = r.entry.id === t.my_entry_id;
              return (
                <tr
                  key={r.id}
                  className={cn(
                    "border-b border-line/8 last:border-0",
                    mine ? "bg-ball/8" : advancing && "bg-field/6",
                  )}
                >
                  <td className="py-2.5 pl-4">
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-md text-xs font-bold font-condensed tabular-nums",
                        i === 0
                          ? "bg-ball/20 text-accent"
                          : advancing
                            ? "bg-field/15 text-success"
                            : "bg-court-deep/40 text-line-dim",
                      )}
                    >
                      {i + 1}
                    </span>
                  </td>
                  <td className="max-w-0 py-2.5 pr-2 font-semibold">
                    <span className="flex min-w-0 items-center gap-2">
                      <EntryAvatars entry={r.entry} />
                      <span className={cn("truncate", mine && "text-accent")}>{r.entry.name}</span>
                      {r.entry.seed && (
                        <span className="text-xs font-normal text-line-dim">({r.entry.seed})</span>
                      )}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-condensed tabular-nums">{r.played}</td>
                  <td className="py-2.5 text-right font-semibold font-condensed tabular-nums">{r.wins}</td>
                  <td className="py-2.5 text-right font-condensed text-line-dim tabular-nums">{r.losses}</td>
                  <td className="hidden py-2.5 pr-4 text-right text-line-dim tabular-nums md:table-cell">
                    {r.points_for}–{r.points_against}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-condensed tabular-nums">
                    {r.diff > 0 ? `+${r.diff}` : r.diff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Every match in one place, apart from the draw, without leaving the tournament. */
function Matches({ t }: { t: TournamentDetail }) {
  if (t.matches.length === 0) {
    return (
      <div className="app-panel flex flex-col items-start gap-3 p-5">
        <span className="grid size-11 place-items-center rounded-full border border-field/25 bg-field/10 text-success">
          <ListOrdered className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">No matches yet</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
            Matches appear here when the draw is made. They stay on this page for scoring and results.
          </p>
        </div>
      </div>
    );
  }

  const groups = new Map<string, TournamentMatchView[]>();

  for (const match of t.matches) {
    const key = `${match.stage}:${match.bracket_side ?? ""}:${match.pool ?? ""}:${match.round}`;
    groups.set(key, [...(groups.get(key) ?? []), match]);
  }

  return (
    <div className="flex flex-col gap-4">
      {[...groups.values()].map((list) => {
        const first = list[0]!;
        const played = list.filter((m) => m.winner_entry_id).length;
        const title =
          first.stage === "knockout"
            ? first.round_name
            : first.pool
              ? `Pool ${first.pool} · Round ${first.round}`
              : `Round ${first.round}`;

        return (
          <section
            key={`${first.stage}-${first.bracket_side ?? ""}-${first.pool ?? ""}-${first.round}`}
            className="app-panel overflow-hidden"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-field/20 bg-field/8 text-success">
                  <ListOrdered className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold tracking-[-0.02em]">{title}</h2>
                  <p className="text-xs text-line-dim">
                    {list.length} {list.length === 1 ? "match" : "matches"} · {played} played
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-line-dim">
                {played === list.length ? "Complete" : `${list.length - played} remaining`}
              </span>
            </header>
            <ul className="grid gap-2 p-4 sm:p-5 md:grid-cols-2">
              {list.map((m) => (
                <li key={m.id} className="min-w-0">
                  <MatchBox m={m} t={t} awaiting="Awaiting opponent" />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Finished tournaments: champion and the three runner-up places. */
function Podium({ podium }: { podium: TournamentPlacement[] }) {
  return (
    <section aria-label="Final standings" className="app-panel mt-4 overflow-hidden border-ball/25">
      <header className="flex items-center gap-3 border-b border-ball/15 bg-ball/5 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/30 bg-ball/10 text-accent">
          <Trophy className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-[-0.02em]">Final standings</h2>
          <p className="text-xs text-line-dim">Champion and runner-up places</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full border border-ball/20 bg-ball/10 px-2.5 py-1 text-2xs font-bold text-accent">
          Top {podium.length}
        </span>
      </header>
      <ol className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
        {podium.map((place) => (
          <li
            key={place.entry.id}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-xl border p-3",
              place.position === 1 ? "border-ball/35 bg-ball/10" : "border-line/10 bg-court-deep/25",
            )}
          >
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl border text-sm font-bold font-condensed tabular-nums",
                place.position === 1
                  ? "border-ball/40 bg-ball text-ball-ink"
                  : place.position === 2
                    ? "border-field/30 bg-field/10 text-success"
                    : "border-line/15 bg-court-raised/35 text-line-dim",
              )}
            >
              {place.position === 1 ? <Trophy className="size-5" aria-hidden /> : place.position}
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-2xs font-bold tracking-[0.1em] uppercase",
                  place.position === 1 ? "text-accent" : "text-line-dim",
                )}
              >
                {place.label}
              </p>
              <p className="mt-0.5 flex min-w-0 items-center gap-2 font-semibold">
                <EntryAvatars entry={place.entry} />
                <span className="truncate">{place.entry.name}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Bracket({
  t,
  id,
  title,
  list,
}: {
  t: TournamentDetail;
  id: string;
  title: string;
  list: TournamentMatchView[];
}) {
  const rounds = [...new Set(list.map((m) => m.round))].sort((a, b) => a - b);
  const played = list.filter((m) => m.winner_entry_id).length;
  const finalRound = rounds.at(-1);

  return (
    <section aria-labelledby={`bracket-${id}`} className="app-panel overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-ball/25 bg-ball/10 text-accent">
            <Trophy className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={`bracket-${id}`} className="text-base font-bold tracking-[-0.02em]">
              {title}
            </h2>
            <p className="text-xs text-line-dim">
              {rounds.length} {rounds.length === 1 ? "round" : "rounds"} · {played} of {list.length} matches
              played
            </p>
          </div>
        </div>
        <span className="text-2xs text-line-dim">Tap a match for details</span>
      </header>

      {/* Phones stack the rounds, one full-width column after another: a sideways
          strip would slice the next round off at the edge of the screen. The
          bracket only scrolls horizontally once two columns fit side by side. */}
      <div className="p-4 sm:overflow-x-auto sm:p-5">
        <ol className="flex flex-col gap-5 sm:flex-row sm:gap-4">
          {rounds.map((r) => {
            const inRound = list.filter((m) => m.round === r);
            const done = inRound.filter((m) => m.winner_entry_id).length;
            const isFinal = r === finalRound && id !== "winners" && id !== "losers";
            return (
              <li key={r} className="flex min-w-0 flex-col sm:w-60 sm:shrink-0">
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-2xs font-bold font-condensed tabular-nums",
                      isFinal
                        ? "border-ball/35 bg-ball/12 text-accent"
                        : "border-line/15 bg-court-deep/40 text-line-dim",
                    )}
                    aria-hidden
                  >
                    {r}
                  </span>
                  <h3 className="min-w-0 truncate text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
                    {inRound[0]!.round_name}
                  </h3>
                  <span className="ml-auto shrink-0 text-2xs font-condensed text-line-dim tabular-nums">
                    {done}/{inRound.length}
                  </span>
                </div>
                <ul className="grid gap-2 sm:flex sm:flex-1 sm:flex-col sm:justify-around">
                  {inRound.map((m) => (
                    <li key={m.id}>
                      <MatchBox m={m} t={t} awaiting={waitingFor(t.matches, m, 0)} final={isFinal} />
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** A draw slot. Once it has a match, it opens the match page for it. */
function MatchBox({
  m,
  t,
  awaiting,
  final,
}: {
  m: TournamentMatchView;
  t: TournamentDetail;
  awaiting: string;
  final?: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [scoring, setScoring] = useState(false);
  const games = m.match?.score ? m.match.score.split(", ") : [];
  const live = m.match?.status === "in_progress";
  const empty = !m.entries[0] && !m.entries[1];
  const matchStatus = m.match?.status.replaceAll("_", " ") ?? null;

  const side = (i: 0 | 1) => {
    const e = m.entries[i];
    const won = !!e && m.winner_entry_id === e.id;
    if (!e) {
      return (
        <div
          className={cn(
            "flex items-center gap-2 px-3 py-2.5 text-xs text-line-dim italic",
            i === 1 && "border-t border-line/8",
          )}
        >
          <Clock3 className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{m.bye ? "Bye" : waitingFor(t.matches, m, i)}</span>
        </div>
      );
    }
    return (
      <div
        className={cn(
          "flex items-center gap-2.5 px-3 py-2.5",
          i === 1 && "border-t border-line/8",
          won && "bg-field/8",
        )}
      >
        {e.seed ? (
          <span className="grid size-5 shrink-0 place-items-center rounded bg-court-deep/50 text-2xs font-bold font-condensed text-line-dim tabular-nums">
            {e.seed}
          </span>
        ) : (
          <span className="size-5 shrink-0" aria-hidden />
        )}
        <EntryAvatars entry={e} />
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm",
            won ? "font-semibold text-line" : "text-line/85",
            e.id === t.my_entry_id && "font-semibold text-accent",
          )}
        >
          {e.name}
        </span>
        {games.length > 0 && (
          <span className="flex shrink-0 items-center gap-1 font-condensed tabular-nums">
            {games.map((g, k) => (
              <span
                key={k}
                className={cn(
                  "min-w-4 rounded bg-court-deep/45 px-1 py-0.5 text-center text-2xs",
                  won ? "text-line" : "text-line-dim",
                )}
              >
                {g.split("-")[i]}
              </span>
            ))}
          </span>
        )}
        {won && <Check className="hidden size-3.5 shrink-0 text-success sm:block" aria-hidden />}
      </div>
    );
  };

  const body = (
    <>
      {side(0)}
      {side(1)}
      {m.match && (m.match.status === "scheduled" || live) && (
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-t border-line/10 px-3 py-1.5 text-2xs",
            live ? "bg-signal-red/5 text-signal-red" : "text-line-dim",
          )}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {live ? (
              <>
                <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-signal-red" />
                Live now
              </>
            ) : (
              "Up next"
            )}
          </span>
          {m.match.court && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{m.match.court}</span>
            </span>
          )}
        </div>
      )}
    </>
  );

  const cls = cn(
    "block overflow-hidden rounded-xl border bg-court-surface",
    live
      ? "border-signal-red/50 shadow-[0_0_0_1px_rgb(237_66_76/0.18)]"
      : final
        ? "border-ball/25"
        : "border-line/12",
    m.match && "transition-colors hover:border-line-dim",
  );

  if (empty) {
    return (
      <div className="flex h-[3.25rem] items-center justify-center gap-2 rounded-xl border border-dashed border-line/15 bg-court-deep/10 px-3 text-center text-xs text-line-dim">
        <Clock3 className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{awaiting}</span>
      </div>
    );
  }

  if (!m.match) return <div className={cls}>{body}</div>;

  const show = () => setOpen(true);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={show}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            show();
          }
        }}
        className={cn(cls, "w-full cursor-pointer text-left")}
        aria-label={`${m.round_name}: ${m.entries
          .map((e) => e?.name ?? "awaiting")
          .join(" vs ")}. Open match details.`}
      >
        {body}
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`${m.round_name} · Match ${m.slot}`}
        description={matchStatus ? `Status: ${matchStatus}` : awaiting}
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            {t.can_manage && m.match.status !== "completed" && m.entries[0] && m.entries[1] && (
              <Button
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => {
                  const teamA = m.entries[0]?.name ? [m.entries[0].name] : [];
                  const teamB = m.entries[1]?.name ? [m.entries[1].name] : [];
                  announceCall(m.match?.court ?? "the court", teamA, teamB);
                  toast({
                    tone: "info",
                    message: `Calling ${[...teamA, ...teamB].join(" vs ")}${m.match?.court ? ` to ${m.match.court}` : ""}.`,
                  });
                }}
              >
                <Megaphone className="size-4" aria-hidden />
                Call players
              </Button>
            )}
            <Button
              variant="primary"
              className="w-full sm:w-auto"
              onClick={() => {
                setOpen(false);
                setScoring(true);
              }}
            >
              {m.match.status === "completed" ? "View match" : "Open match"}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <ul className="overflow-hidden rounded-xl border border-line/12 bg-court-surface">
            {m.entries.map((entry, i) => (
              <li
                key={entry?.id ?? i}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2.5 text-sm",
                  i === 1 && "border-t border-line/8",
                  entry && m.winner_entry_id === entry.id && "bg-field/8",
                )}
              >
                {entry ? (
                  <>
                    {entry.seed ? (
                      <span className="grid size-5 shrink-0 place-items-center rounded bg-court-deep/50 text-2xs font-bold font-condensed text-line-dim tabular-nums">
                        {entry.seed}
                      </span>
                    ) : (
                      <span className="size-5 shrink-0" aria-hidden />
                    )}
                    <EntryAvatars entry={entry} />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        m.winner_entry_id === entry.id ? "font-semibold" : "text-line/85",
                        entry.id === t.my_entry_id && "text-accent",
                      )}
                    >
                      {entry.name}
                    </span>
                    {m.winner_entry_id === entry.id && (
                      <Check className="size-3.5 shrink-0 text-success" aria-hidden />
                    )}
                  </>
                ) : (
                  <span className="text-xs text-line-dim italic">
                    {m.bye ? "Bye" : waitingFor(t.matches, m, i === 0 ? 0 : 1)}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <dl className="divide-y divide-line/8 rounded-xl border border-line/12 bg-court-deep/20 px-3 text-sm">
            <DetailRow label="Score">{m.match.score || "Not played yet"}</DetailRow>
            <DetailRow label="Court">{m.match.court ?? "Not assigned"}</DetailRow>
            <DetailRow label="Status">
              <span className="capitalize">{matchStatus}</span>
            </DetailRow>
          </dl>
          <MatchCourtPicker key={m.match.court_id ?? ""} tournament={t} match={m} />
        </div>
      </Sheet>

      <Sheet
        open={scoring}
        onClose={() => {
          setScoring(false);
          void queryClient.invalidateQueries({ queryKey: ["tournaments"] });
        }}
        title={`${m.round_name} · Match ${m.slot}`}
        description="Watch and score without leaving the tournament."
        wide
      >
        <MatchPanel matchId={m.match.id} embedded />
      </Sheet>
    </>
  );
}

function TournamentSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <Skeleton className="h-5 w-28 rounded-full" />
      <Skeleton className="mt-3 h-64 rounded-2xl sm:h-72" />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div>
          <Skeleton className="h-12 w-64 rounded-full" />
          <Skeleton className="mt-5 h-80 rounded-2xl" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
