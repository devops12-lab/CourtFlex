import { useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowRight, MapPin, Search, Settings } from "lucide-react";
import type { ClubProfile, OrganizerType } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  useClubProfile,
  useLeaveClub,
  useMe,
  useMembers,
  useMyClubs,
  useOrganizerSessions,
  usePlatformSettings,
  usesClubSlot,
  formatPlace,
} from "@courtflex/api";
import { Button, cn, EmptyState, ErrorState, Input, Skeleton, Tabs, useToast } from "@courtflex/ui";
import {
  ClubCover,
  ClubLogo,
  SessionGrid,
  breadcrumbSchema,
  durationLabel,
  memberStatusLabels,
  pesos,
  skillLabels,
  sportsVenueSchema,
  useSeo,
} from "@courtflex/features";
import { PageBack } from "../components/PageBack";
import { PlayerAvatar } from "../components/PlayerAvatar";
import { NotFound } from "./NotFound";

type Tab = "sessions" | "members" | "about" | "stats";

/** A club (player community) at /clubs/community/:slug, or a venue's page at /venues/:slug. */
export function ClubPage({ venue }: { venue?: boolean }) {
  const params = useParams();
  const type = (venue ? "venue" : params.type) as OrganizerType;
  const profile = useClubProfile(type, params.slug);
  if (profile.isPending) return <Skeleton className="mx-auto h-96 max-w-6xl" />;
  if (profile.error) {
    return profile.error instanceof ApiError && profile.error.status === 404 ? (
      <NotFound
        message={
          venue ? "This venue isn't listed on CourtFlex." : "This club doesn't exist, or it isn't public yet."
        }
      />
    ) : (
      <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} />
    );
  }
  return <ClubView club={profile.data} />;
}

function ClubView({ club }: { club: ClubProfile }) {
  const me = useMe();
  const [tab, setTab] = useState<Tab>("sessions");
  const location = useLocation();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const sessions = useOrganizerSessions(club.type, club.id, when);
  // Venues have courts and sessions, but no members: only clubs do.
  const isVenue = club.type === "venue";
  const isPlayerAccount =
    !!me.data &&
    !me.data.is_organizer &&
    me.data.memberships.length === 0 &&
    !me.data.global_roles.includes("admin") &&
    !me.data.global_roles.includes("sysadmin");
  const place = [club.city, club.province].filter(Boolean).join(", ");
  useSeo({
    title: place ? `${club.name} — ${place}` : club.name,
    description:
      club.description?.trim() ||
      club.tagline?.trim() ||
      (isVenue
        ? `Book pickleball courts and view upcoming open play sessions at ${club.name}${place ? ` in ${place}` : ""} on CourtFlex.`
        : `Pickleball club ${club.name}${place ? ` in ${place}` : ""} on CourtFlex.`),
    canonicalPath: isVenue ? `/venues/${club.slug}` : `/clubs/${club.type}/${club.slug}`,
    noIndex: !isVenue,
    image: club.cover_url || club.logo_url,
    imageAlt: `${club.name} pickleball ${isVenue ? "venue" : "club"}`,
    jsonLd: isVenue
      ? [
          sportsVenueSchema({
            name: club.name,
            description: club.description || club.tagline,
            path: `/venues/${club.slug}`,
            image: club.cover_url || club.logo_url,
            city: club.city,
            province: club.province,
            telephone: club.contact_phone,
            email: club.contact_email,
          }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Courts", path: "/courts" },
            { name: club.name, path: `/venues/${club.slug}` },
          ]),
        ]
      : undefined,
  });
  const canSeeMembers =
    !isVenue && (club.me.can_manage || club.me.membership?.status === "active");
  const tabItems: Array<{ value: Tab; label: string; count?: number }> = [
    { value: "sessions", label: "Sessions", count: club.upcoming_session_count },
    ...(canSeeMembers ? [{ value: "members" as const, label: "Members", count: club.member_count }] : []),
    { value: "about", label: "About" },
    { value: "stats", label: "Statistics" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to={isVenue ? "/courts" : "/clubs"}>{isVenue ? "All courts" : "All clubs"}</PageBack>

      <header className="app-panel overflow-hidden">
        <div className="relative">
          <ClubCover name={club.name} url={club.cover_url} className="h-40 sm:h-60" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-court-deep via-court-deep/25 to-transparent"
          />
          <div className="absolute top-4 right-4 left-4 flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/30 bg-court-deep/75 px-3 py-1.5 text-2xs font-bold tracking-[0.14em] text-accent uppercase backdrop-blur">
              <span className="size-1.5 rounded-full bg-ball" aria-hidden />
              {isVenue ? "Pickleball venue" : "Player club"}
            </span>
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line/15 bg-court-deep/65 px-3 py-1.5 text-xs font-semibold backdrop-blur">
              <MapPin className="size-3.5 shrink-0 text-success" aria-hidden />
              <span className="truncate">
                {formatPlace(club.city, club.province) || "Location not set"}
              </span>
            </span>
          </div>
        </div>

        <div className="px-5 pt-0 pb-5 sm:px-6 sm:pb-6">
          <div className="flex items-start gap-4 max-sm:flex-col max-sm:gap-0">
            <ClubLogo
              name={club.name}
              url={club.logo_url}
              size="lg"
              className="relative z-10 -mt-10 shrink-0 bg-court-deep shadow-[0_18px_38px_-18px_rgb(0_0_0/0.95)] sm:-mt-12"
            />
            <div className="min-w-0 flex-1 pt-3">
              <h1 className="text-[1.85rem] leading-[1.08] font-extrabold tracking-[-0.035em] text-balance [overflow-wrap:anywhere] sm:text-4xl sm:leading-tight">
                {club.name}
              </h1>
              <p className="mt-2 max-w-[34rem] text-sm leading-6 text-pretty text-line-dim sm:text-base">
                {club.home_venue ? (
                  <>
                    Plays at{" "}
                    <Link
                      to={`/venues/${club.home_venue.slug}`}
                      className="font-semibold text-line underline underline-offset-4 hover:text-accent"
                    >
                      {club.home_venue.name}
                    </Link>
                  </>
                ) : isVenue ? (
                  "Book a court, join open play, or see what's on."
                ) : (
                  "A local group of players who play together."
                )}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-start gap-2.5 sm:mt-6 sm:items-center sm:pl-24">
            {isVenue && (
              <Link
                to={`/venues/${club.slug}/book`}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.65)] transition hover:brightness-105 sm:h-11 sm:w-auto"
              >
                Book a court
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
            {club.me.can_manage && club.type === "community" && (
              <Link
                to={`/organizer/clubs/${club.type}/${club.slug}/manage`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/35 px-4 text-sm font-semibold transition hover:border-line/40 hover:bg-court-raised"
              >
                <Settings className="size-4" aria-hidden />
                Manage club
              </Link>
            )}
            {!isVenue && (!me.data || isPlayerAccount) && <MembershipAction club={club} />}
          </div>

          <dl
            className={cn(
              "mt-5 grid grid-cols-2 gap-2 border-t border-line/10 pt-4 sm:mt-6",
              isVenue ? "sm:grid-cols-3" : "sm:grid-cols-4",
            )}
          >
            {!isVenue && <HeroStat label="Members" value={club.member_count} />}
            <HeroStat label="Upcoming" value={club.upcoming_session_count} />
            <HeroStat label="Sessions held" value={club.stats.sessions_held} />
            <HeroStat label="Games played" value={club.stats.games_played} />
          </dl>
        </div>

        {club.status === "pending_review" && (
          <p className="border-t border-signal-amber/50 bg-signal-amber/10 px-5 py-3 text-sm">
            <strong className="font-semibold">Waiting for CourtFlex review.</strong> Only you can see this
            club for now. Once it's approved it appears in the directory and you can host sessions.
          </p>
        )}
      </header>

      <Tabs
        className="mt-6"
        label={club.name}
        value={tab}
        onChange={setTab}
        items={tabItems}
      >
        {(t) =>
          t === "sessions" ? (
            <div className="flex flex-col gap-4">
              <div role="group" aria-label="When" className="flex gap-2">
                {(["upcoming", "past"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={when === w}
                    onClick={() => setWhen(w)}
                    className={cn(
                      "h-9 rounded-full border px-4 text-sm font-semibold",
                      when === w
                        ? "border-ball/40 bg-ball text-ball-ink"
                        : "border-line-faint bg-court-deep/25 text-line-dim hover:border-line/30 hover:text-line",
                    )}
                  >
                    {w === "upcoming" ? "Current and upcoming" : "Past"}
                  </button>
                ))}
              </div>
              {sessions.error instanceof ApiError && sessions.error.isUnauthenticated ? (
                <EmptyState
                  title="Sign in to see this club's sessions"
                  body="Club sessions are shown to people with a CourtFlex account. It's free to join."
                  action={
                    <Link
                      to="/login"
                      state={{ from: location.pathname + location.search }}
                      className="tap font-semibold text-accent underline underline-offset-4"
                    >
                      Sign in
                    </Link>
                  }
                />
              ) : (
                <SessionGrid
                  sessions={sessions.data}
                  loading={sessions.isPending}
                  error={sessions.error}
                  onRetry={() => sessions.refetch()}
                  linkTo={(s) => `/sessions/${s.id}`}
                  empty={{ title: when === "upcoming" ? "Nothing scheduled yet" : "No past sessions" }}
                />
              )}
            </div>
          ) : t === "members" && canSeeMembers ? (
            <ClubMembersTab club={club} linkProfiles={isPlayerAccount} />
          ) : t === "about" ? (
            <About club={club} linkProfiles={isPlayerAccount} />
          ) : (
            <dl className="grid gap-3 sm:grid-cols-4">
              {!isVenue && <Stat label="Members" value={club.member_count} />}
              <Stat label="Sessions held" value={club.stats.sessions_held} />
              <Stat label="Players hosted" value={club.stats.players_hosted} />
              <Stat label="Games played" value={club.stats.games_played} />
            </dl>
          )
        }
      </Tabs>
    </div>
  );
}

function ClubMembersTab({ club, linkProfiles }: { club: ClubProfile; linkProfiles: boolean }) {
  const [search, setSearch] = useState("");
  const me = useMe();
  const members = useMembers("community", club.id, { status: "active", search: search.trim() || undefined }, true);

  const roleBadge = (role: "owner" | "admin" | "member") => {
    if (role === "owner")
      return "border-ball/35 bg-ball/15 text-accent";
    if (role === "admin")
      return "border-field/35 bg-field/12 text-success";
    return "border-line/15 bg-court-raised/50 text-line-dim";
  };

  const roleLabel = (role: "owner" | "admin" | "member") =>
    role === "owner" ? "Owner" : role === "admin" ? "Admin" : "Member";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search club members…"
            aria-label="Search club members"
            className="pl-10"
          />
        </div>
        {members.data && (
          <p className="text-xs font-semibold text-line-dim">
            {members.data.length} active {members.data.length === 1 ? "member" : "members"}
          </p>
        )}
      </div>

      {members.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : members.error ? (
        <ErrorState message={members.error.message} onRetry={() => members.refetch()} />
      ) : members.data.length === 0 ? (
        <EmptyState
          title={search.trim() ? "No matching members" : "No active members yet"}
          body={
            search.trim()
              ? `No active club member matches “${search.trim()}”.`
              : "Active members of this club will appear here."
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {members.data.map((m) => {
            const isMe = me.data?.id === m.player.id;
            const isClubOrganizer = Boolean(
              m.player.is_organizer || (club.organizer && club.organizer.id === m.player.id),
            );
            const cardClass = cn(
              "group flex items-center gap-3.5 rounded-2xl border p-3.5 transition-all duration-150",
              isMe
                ? "border-ball/40 bg-ball/8 hover:border-ball/60"
                : "border-line/12 bg-court-deep/30 hover:border-line/25 hover:bg-court-raised/50",
            );
            const content = (
              <>
                <PlayerAvatar
                  name={m.player.name}
                  src={m.player.avatar_url}
                  style={m.player.avatar_style}
                  frame={m.player.avatar_frame}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-line transition-colors group-hover:text-accent">
                      {m.player.name}
                    </span>
                    {isMe && (
                      <span className="shrink-0 rounded-full bg-ball/20 px-2 py-0.5 text-2xs font-bold text-accent uppercase">
                        You
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-line-dim">
                    {isClubOrganizer
                      ? "Club organizer"
                      : (skillLabels[m.player.skill_level] ?? m.player.skill_level)}
                    {m.player.home_city ? ` · ${m.player.home_city.replace(/^City of /, "")}` : ""}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wide",
                    roleBadge(m.role),
                  )}
                >
                  {roleLabel(m.role)}
                </span>
              </>
            );
            return (
              <li key={m.id}>
                {linkProfiles ? (
                  <Link
                    to={`/players/${m.player.id}`}
                    state={{
                      fromClub: {
                        name: club.name,
                        to: `/clubs/${club.type}/${club.slug}`,
                      },
                    }}
                    className={cardClass}
                  >
                    {content}
                  </Link>
                ) : (
                  <div className={cardClass}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="app-stat">
      <dt className="text-xs font-semibold tracking-[0.1em] text-line-dim uppercase">{label}</dt>
      <dd className="mt-2 text-4xl font-extrabold font-condensed tabular-nums">{value}</dd>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-deep/25 px-3 py-2.5">
      <dt className="truncate text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">{label}</dt>
      <dd className="mt-0.5 text-xl leading-none font-extrabold font-condensed tabular-nums">{value}</dd>
    </div>
  );
}

function About({ club, linkProfiles }: { club: ClubProfile; linkProfiles: boolean }) {
  const organizer = club.type === "community" ? club.organizer : null;
  const organizerContact = organizer
    ? [organizer.contact_phone, organizer.contact_email].filter(Boolean).join(" · ")
    : "";
  const organizerCardClass =
    "group mt-3 flex items-center gap-3.5 rounded-2xl border border-line/12 bg-court-deep/30 p-3.5 transition-all duration-150 hover:border-line/25 hover:bg-court-raised/50";
  const organizerCardBody = organizer ? (
    <>
      <PlayerAvatar
        name={organizer.name}
        src={organizer.avatar_url}
        style={organizer.avatar_style}
        frame={organizer.avatar_frame}
        size="md"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="truncate font-semibold text-line transition-colors group-hover:text-accent">
            {organizer.name}
          </span>
          <span className="shrink-0 rounded-full border border-ball/35 bg-ball/15 px-2 py-0.5 text-2xs font-bold tracking-wide text-accent uppercase">
            Organizer
          </span>
        </div>
        {organizerContact && <p className="mt-0.5 truncate text-xs text-line-dim">{organizerContact}</p>}
      </div>
      {linkProfiles && (
        <ArrowRight className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
      )}
    </>
  ) : null;

  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-6">
        {club.description && <p className="max-w-prose text-lg">{club.description}</p>}
        {organizer && (
          <section aria-labelledby="club-organizer-h">
            <h3 id="club-organizer-h" className="font-semibold">
              Club organizer
            </h3>
            {linkProfiles ? (
              <Link
                to={`/players/${organizer.id}`}
                state={{
                  fromClub: {
                    name: club.name,
                    to: `/clubs/${club.type}/${club.slug}`,
                  },
                }}
                className={organizerCardClass}
              >
                {organizerCardBody}
              </Link>
            ) : (
              <div className={organizerCardClass}>{organizerCardBody}</div>
            )}
          </section>
        )}
        {club.rules && (
          <section>
            <h3 className="font-semibold">Club rules</h3>
            <p className="mt-1 max-w-prose text-line-dim">{club.rules}</p>
          </section>
        )}
        {club.courts.length > 0 && (
          <section>
            <h3 className="font-semibold">Courts</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {club.courts.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/courts/${c.id}`}
                    className="group block overflow-hidden rounded-2xl border border-line-faint bg-court-deep/25 transition hover:border-line/40"
                  >
                    {c.image_url && (
                      <img
                        src={c.image_url}
                        alt={c.name}
                        loading="lazy"
                        decoding="async"
                        className="h-36 w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                      />
                    )}
                    <span className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <span className="truncate font-semibold">{c.name}</span>
                      <span className="shrink-0 text-xs text-line-dim capitalize">{c.indoor_outdoor}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3 className="font-semibold">Contact</h3>
          <p className="mt-1 text-line-dim">
            {[club.contact_phone, club.contact_email].filter(Boolean).join(", ") || "No contact details yet."}
          </p>
        </section>
      </div>
      {club.type === "community" && (
        <section aria-labelledby="plans-h">
          <h3 id="plans-h" className="font-semibold">
            Membership
          </h3>
          <p className="mt-1 text-sm text-line-dim">
            {club.join_policy === "approval"
              ? "New members are approved by the club."
              : "Join straight away."}{" "}
            Session cancellations are free until {club.cancellation_hours} hours before the start.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {club.plans.map((p) => (
              <li key={p.id} className="rounded-2xl border border-line-faint bg-court-deep/25 p-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-bold">{p.name}</span>
                  <span className="text-lg font-bold font-condensed">{pesos(p.price)}</span>
                </div>
                <p className="mt-1 text-sm text-line-dim">{p.description}</p>
                <p className="mt-2 text-sm">
                  {durationLabel(p.duration_days)}
                  {p.session_discount_percent > 0 ? `, ${p.session_discount_percent}% off sessions` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Join (opens the join form), see where your application stands, or leave. */
function MembershipAction({ club }: { club: ClubProfile }) {
  const leave = useLeaveClub(club.type, club.id);
  const toast = useToast();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const me = useMe();
  const isPlayerAccount =
    !!me.data &&
    !me.data.is_organizer &&
    !me.data.global_roles.includes("admin") &&
    !me.data.global_roles.includes("sysadmin") &&
    me.data.memberships.length === 0;
  const myClubs = useMyClubs(isPlayerAccount);
  const { settings } = usePlatformSettings();
  const maxClubs = settings.max_player_clubs;
  const clubsUsed = (myClubs.data ?? []).filter((c) => usesClubSlot(c.membership.status)).length;
  const m = club.me.membership;
  const statusLink = `/clubs/community/${club.slug}/membership`;

  if (club.me.role === "staff") return <span className="text-sm text-line-dim">You work here</span>;
  if (club.status !== "active") return null;

  if (m && m.status !== "rejected") {
    const owesReceipt = m.payment?.status === "awaiting_receipt" || m.payment?.status === "rejected";
    return (
      <div className="flex min-w-0 flex-col items-start gap-1 text-left sm:items-end sm:text-right">
        {owesReceipt ? (
          <Link
            to={statusLink}
            className="inline-flex h-11 w-full items-center justify-center rounded-full bg-ball px-5 font-semibold text-ball-ink hover:bg-ball-bright sm:w-auto"
          >
            {m.payment?.status === "rejected" ? "Send a new receipt" : "Pay and send receipt"}
          </Link>
        ) : (
          <Link
            to={statusLink}
            className={cn(
              "inline-flex h-9 items-center rounded-full border px-3 text-sm font-semibold",
              m.status === "active"
                ? "border-court-outer-bright text-success"
                : m.status === "pending"
                  ? "border-dashed border-signal-amber text-signal-amber"
                  : "border-signal-red/60 text-signal-red",
            )}
          >
            {m.role === "owner"
              ? "Owner"
              : m.role === "admin"
                ? "Admin"
                : m.payment?.status === "in_review"
                  ? "Receipt being checked"
                  : memberStatusLabels[m.status]}
          </Link>
        )}
        {m.expires_at && m.status === "active" && (
          <span className="text-xs text-line-dim">Until {formatDateShort(m.expires_at, "Asia/Manila")}</span>
        )}
        {m.role !== "owner" &&
          (confirmLeave ? (
            <span className="flex gap-2">
              <Button
                size="sm"
                variant="danger"
                loading={leave.isPending}
                onClick={() =>
                  leave.mutate(undefined, {
                    onSuccess: () => toast({ tone: "success", message: `You left ${club.name}.` }),
                  })
                }
              >
                Leave {club.name}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmLeave(false)}>
                Stay
              </Button>
            </span>
          ) : (
            <button
              type="button"
              className="tap text-xs text-line-dim underline underline-offset-4 hover:text-line"
              onClick={() => setConfirmLeave(true)}
            >
              {m.status === "pending" ? "Withdraw request" : "Leave club"}
            </button>
          ))}
      </div>
    );
  }

  if (clubsUsed >= maxClubs) {
    return (
      <div className="flex min-w-0 flex-col items-start gap-1 text-left sm:items-end sm:text-right">
        <span className="inline-flex h-11 items-center rounded-full border border-line/20 bg-court-raised/30 px-4 text-sm font-semibold text-line-dim">
          Club limit reached
        </span>
        <span className="text-xs leading-relaxed text-line-dim">
          You're in {maxClubs} {maxClubs === 1 ? "club" : "clubs"}. Leave one of your clubs to join this one.
        </span>
      </div>
    );
  }

  return (
    <Link
      to={`/clubs/community/${club.slug}/join`}
      className="inline-flex h-12 w-full items-center justify-center rounded-full bg-ball px-6 font-bold text-ball-ink shadow-[0_10px_28px_-10px_rgb(5_150_105/0.65)] hover:bg-ball-bright sm:w-auto"
    >
      {club.join_policy === "approval" ? "Apply to join" : "Join club"}
    </Link>
  );
}
