import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Check,
  LogOut,
  Medal,
  Megaphone,
  Pencil,
  Sparkles,
  Swords,
  Trophy,
  UserRound,
} from "lucide-react";
import type { AvatarFrame } from "@courtflex/api";
import {
  formatDateShort,
  useLogout,
  useMe,
  useMyClubs,
  usePlayerStats,
  useProfile,
  useSaveProfile,
  useSessions,
  pagePath,
} from "@courtflex/api";
import {
  AvatarPreview,
  Button,
  cn,
  ErrorState,
  PageHeader,
  SectionHeader,
  Sheet,
  Skeleton,
  useToast,
} from "@courtflex/ui";
import { ClubLogo, SessionGrid, memberStatusLabels } from "@courtflex/features";
import { AVATAR_FRAMES, PlayerAvatar } from "../components/PlayerAvatar";
import { portalEntry } from "../app/portal";

/** Your upcoming games and your clubs. */
export function MePage() {
  const me = useMe();
  const profile = useProfile();
  const logout = useLogout();
  const joined = useSessions({ scope: "joined" });
  const clubs = useMyClubs();
  const stats = usePlayerStats("me");
  const saveProfile = useSaveProfile();
  const toast = useToast();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  const [selectedFrame, setSelectedFrame] = useState<AvatarFrame>("classic");
  const avatarName = profile.data?.display_name ?? me.data?.name ?? "Player";
  const currentFrame: AvatarFrame = profile.data?.avatar_frame ?? "classic";

  const openFramePicker = () => {
    setSelectedFrame(currentFrame);
    setFrameOpen(true);
  };

  const applyFrame = () => {
    const p = profile.data;
    if (!p) return;
    saveProfile.mutate(
      {
        display_name: p.display_name,
        gender: p.gender!,
        avatar_frame: selectedFrame,
        skill_level: p.skill_level,
        bio: p.bio,
        play_formats: p.play_formats,
        preferred_times: p.preferred_times,
        visibility: p.visibility,
      },
      {
        onSuccess: () => {
          const chosen = AVATAR_FRAMES.find((f) => f.id === selectedFrame);
          toast({ tone: "success", message: `${chosen?.label ?? "Avatar"} frame applied.` });
          setFrameOpen(false);
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={
          <>
            <UserRound className="size-3.5" aria-hidden /> Your account
          </>
        }
        title="Profile & games"
        description="Your upcoming sessions, clubs and the shortcuts you use most."
        actions={
          <>
            <Link
              to="/me/profile"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-5 text-sm font-semibold transition hover:border-line/40 hover:bg-court-raised"
            >
              <Pencil className="size-4" aria-hidden />
              Edit profile
            </Link>
            <Link
              to="/me/notifications"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-5 text-sm font-semibold transition hover:border-line/40 hover:bg-court-raised"
            >
              <Bell className="size-4" aria-hidden />
              Notifications
            </Link>
            <Button
              variant="ghost"
              onClick={() => logout.mutate(undefined, { onSettled: () => window.location.assign("/") })}
            >
              <LogOut className="size-4" aria-hidden />
              Sign out
            </Button>
          </>
        }
      />

      <section className="app-panel relative mt-7 overflow-hidden p-5 sm:p-7" aria-label="Your profile">
        <CourtGlow />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => setAvatarOpen(true)}
            className="group relative shrink-0 cursor-zoom-in rounded-full transition-shadow hover:shadow-[0_0_0_3px_rgb(5_150_105/0.28)] focus-visible:ring-2 focus-visible:ring-ball/60 focus-visible:ring-offset-2 focus-visible:ring-offset-court-deep focus-visible:outline-none"
            aria-label={`View ${avatarName}'s avatar`}
            title="View avatar"
          >
            <PlayerAvatar
              name={avatarName}
              src={profile.data?.avatar_url}
              style={profile.data?.avatar_style}
              frame={profile.data?.avatar_frame}
              size="lg"
            />
          </button>
          <div className="min-w-0 flex-1">
            <p className="app-eyebrow">CourtFlex player</p>
            <h2 className="mt-1 text-2xl leading-tight font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere]">
              {me.data?.name}
            </h2>
            <p className="mt-0.5 truncate text-sm text-line-dim">{me.data?.email}</p>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-line-dim">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-field/10 px-2.5 py-1 font-semibold text-success">
                <span className="size-1.5 rounded-full bg-field" aria-hidden /> Ready to play
              </span>
              <span className="rounded-full bg-court-raised/70 px-2.5 py-1">
                {me.data?.memberships.length
                  ? `${me.data.memberships.length} venue ${me.data.memberships.length === 1 ? "role" : "roles"}`
                  : "Community player"}
              </span>
              <span className="rounded-full border border-line/15 bg-court-raised/60 px-2.5 py-1 font-semibold text-line">
                {me.data?.auth_provider === "google" ? "Google Sign-In" : "Email & Password"}
              </span>
            </p>
          </div>
          {profile.data && (
            <Button variant="secondary" onClick={openFramePicker} className="shrink-0">
              <Sparkles className="size-4 text-accent" aria-hidden />
              Avatar frame
            </Button>
          )}
          {!!me.data?.memberships.length && (
            <a
              href={portalEntry(me.data.memberships).href}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-ball/30 bg-ball/8 px-5 text-sm font-semibold text-accent transition hover:bg-ball/15"
            >
              <Building2 className="size-4" aria-hidden />
              {portalEntry(me.data.memberships).label}
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          )}
        </div>

        <dl className="relative z-10 mt-5 grid grid-cols-3 gap-2 border-t border-line/10 pt-4">
          <ProfileStat label="Upcoming" value={joined.data?.length ?? "–"} />
          <ProfileStat label="Clubs" value={clubs.data?.length ?? "–"} />
          <ProfileStat label="Doubles" value={stats.data?.ratings.doubles.rating ?? "–"} tone="gold" />
        </dl>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Player shortcuts">
        <Shortcut to="/tournaments" icon={Trophy} label="Tournaments" note="Compete for a title" />
        <Shortcut to="/rankings" icon={Medal} label="Rankings" note="See where you stand" />
        <Shortcut to="/players/me" icon={BarChart3} label="My stats" note="Rating and record" />
        <Shortcut to="/matches" icon={Swords} label="Matches" note="Live and recent games" />
        {me.data?.can_organize && (
          <Shortcut to="/organizer" icon={Megaphone} label="Organizer" note="Run your clubs" />
        )}
      </section>

      <section className="mt-10" aria-labelledby="up-h">
        <SectionHeader
          id="up-h"
          title="Coming up"
          description="Open play sessions you're registered for."
          action={
            <Link
              to="/sessions"
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line-dim transition hover:border-line/35 hover:text-line"
            >
              Find a session
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
        <SessionGrid
          sessions={joined.data}
          loading={joined.isPending}
          error={joined.error}
          onRetry={() => joined.refetch()}
          linkTo={(s) => pagePath("sessions", s.id)}
          empty={{
            title: "Nothing booked",
            body: "Open play is the easiest way to get a game today.",
            action: (
              <Link to="/sessions" className="font-semibold text-accent underline underline-offset-4">
                Find a session
              </Link>
            ),
          }}
        />
      </section>

      <section className="mt-12" aria-labelledby="clubs-h">
        <SectionHeader
          id="clubs-h"
          title="My clubs"
          action={
            <Link to="/clubs" className="text-sm font-semibold text-accent hover:underline">
              Browse clubs
            </Link>
          }
        />
        {clubs.isPending && <Skeleton className="h-32 rounded-md" />}
        {clubs.error && <ErrorState message={clubs.error.message} onRetry={() => clubs.refetch()} />}
        {clubs.data?.length === 0 && (
          <div className="app-card flex flex-col items-start gap-3 p-6">
            <CalendarDays className="size-5 text-accent" aria-hidden />
            <div>
              <h3 className="font-bold">You haven't joined a club</h3>
              <p className="mt-1 text-sm text-line-dim">
                Clubs post sessions for their members first, often for less.
              </p>
            </div>
            <Link to="/clubs" className="text-sm font-semibold text-accent underline underline-offset-4">
              Browse clubs
            </Link>
          </div>
        )}
        {clubs.data && clubs.data.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {clubs.data.map(({ club, membership }) => (
              <li key={`${club.type}-${club.id}`} className="min-w-0">
                <Link
                  to={`/clubs/${club.type}/${club.slug}`}
                  className="app-card app-card-hover group flex items-center gap-4 p-4"
                >
                  <ClubLogo name={club.name} url={club.logo_url} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block leading-snug font-semibold group-hover:text-accent">
                      {club.name}
                    </span>
                    <span className="block truncate text-sm text-line-dim">
                      {membership.plan?.name ?? "Member"}
                      {membership.expires_at
                        ? `, until ${formatDateShort(membership.expires_at, "Asia/Manila")}`
                        : ""}
                    </span>
                  </span>
                  <span
                    className={
                      membership.status === "active"
                        ? "rounded-full bg-field/10 px-2.5 py-1 text-xs font-semibold text-success"
                        : membership.status === "pending"
                          ? "rounded-full bg-signal-amber/10 px-2.5 py-1 text-xs font-semibold text-signal-amber"
                          : "rounded-full bg-signal-red/10 px-2.5 py-1 text-xs font-semibold text-signal-red"
                    }
                  >
                    {membership.role === "owner"
                      ? "Owner"
                      : membership.role === "admin"
                        ? "Admin"
                        : memberStatusLabels[membership.status]}
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-line-dim" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AvatarPreview
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        name={avatarName}
        src={profile.data?.avatar_url}
        label="Player profile"
        fallback={
          <PlayerAvatar
            name={avatarName}
            src={null}
            style={profile.data?.avatar_style}
            frame={currentFrame}
            size="xl"
            className="size-full border-0"
          />
        }
      />

      <Sheet
        open={frameOpen}
        onClose={() => setFrameOpen(false)}
        title="Choose your avatar frame"
        description="Pick one of 5 signature frames. It appears on your profile, stats, and rankings."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setFrameOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={saveProfile.isPending} onClick={applyFrame}>
              Use this frame
            </Button>
          </div>
        }
      >
        <div role="radiogroup" aria-label="Avatar frame" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {AVATAR_FRAMES.map((option) => {
            const active = selectedFrame === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedFrame(option.id)}
                className={cn(
                  "relative flex flex-col items-center gap-2.5 rounded-2xl border p-4 text-center transition-all duration-200",
                  active
                    ? "border-ball/60 bg-ball/10 shadow-[0_12px_28px_-16px_rgb(5_150_105/0.55)]"
                    : "border-line/12 bg-court-deep/30 hover:border-line/30 hover:bg-court-raised/50",
                )}
              >
                {active && (
                  <span className="absolute top-2.5 right-2.5 grid size-5 place-items-center rounded-full bg-ball text-ball-ink">
                    <Check className="size-3" aria-hidden />
                  </span>
                )}
                <PlayerAvatar
                  name={avatarName}
                  src={profile.data?.avatar_url}
                  style={profile.data?.avatar_style}
                  frame={option.id}
                  size="lg"
                />
                <span>
                  <span className={cn("block text-sm font-bold", active ? "text-accent" : "text-line")}>
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-tight text-line-dim">{option.tagline}</span>
                </span>
              </button>
            );
          })}
        </div>
        {saveProfile.error && (
          <p role="alert" className="mt-4 text-sm text-signal-red">
            {saveProfile.error.message}
          </p>
        )}
      </Sheet>
    </div>
  );
}

function ProfileStat({ label, value, tone }: { label: string; value: number | string; tone?: "gold" }) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-deep/25 px-3 py-2.5">
      <dt className="truncate text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 text-xl leading-none font-extrabold font-condensed tabular-nums",
          tone === "gold" && "text-accent",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function CourtGlow() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 30"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full text-line/[0.045]"
    >
      <rect x="1" y="1" width="58" height="28" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="19" y1="1" x2="19" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="1" x2="41" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="1" y1="15" x2="19" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="15" x2="59" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="30" y1="0" x2="30" y2="30" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function Shortcut({
  to,
  icon: Icon,
  label,
  note,
}: {
  to: string;
  icon: typeof Trophy;
  label: string;
  note: string;
}) {
  return (
    <Link to={to} className="app-card app-card-hover group flex min-h-28 flex-col justify-between p-4">
      <span className="grid size-9 place-items-center rounded-full border border-line/12 bg-court-raised/50 text-accent transition group-hover:border-ball/30 group-hover:bg-ball/10">
        <Icon className="size-[1.1rem]" aria-hidden />
      </span>
      <span className="mt-4">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs text-line-dim">{note}</span>
      </span>
    </Link>
  );
}
