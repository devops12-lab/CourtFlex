import { useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarPlus,
  Camera,
  House,
  KeyRound,
  LogOut,
  Mail,
  Trash2,
  Trophy,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";
import {
  ApiError,
  type UserGender,
  useDeleteAccountAvatar,
  useHostedTournaments,
  useLogout,
  useMe,
  useOrganizerClubs,
  useSessions,
  useUpdateAccount,
  useUploadAccountAvatar,
} from "@courtflex/api";
import { AvatarPreview, Button, Field, Input, Select, useOnline, useToast } from "@courtflex/ui";
import { DEFAULT_AVATARS } from "@courtflex/features";

const initials = (name: string | undefined) =>
  (name ?? "Organizer")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "O";

/** The organizer's account at /organizer/profile: who they organize as and where their work is. */
export function OrganizerProfilePage() {
  const me = useMe();
  const logout = useLogout();
  const uploadAvatar = useUploadAccountAvatar();
  const deleteAvatar = useDeleteAccountAvatar();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const clubs = useOrganizerClubs();
  const sessions = useSessions({ scope: "hosted" });
  const tournaments = useHostedTournaments();
  const running = (clubs.data ?? []).filter((c) => c.can_manage);
  const isOrganizer = !!me.data?.is_organizer;
  const isGoogle = me.data?.auth_provider === "google";
  const providerLabel = isGoogle ? "Google Sign-In" : "Email & Password";
  const [avatarOpen, setAvatarOpen] = useState(false);

  const handleAvatarFile = (file: File | undefined) => {
    if (!file) return;
    uploadAvatar.mutate(file, {
      onSuccess: () => toast({ tone: "success", message: "Profile photo updated." }),
      onError: (err) => toast({ tone: "error", message: err.message }),
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <section className="app-hero" aria-labelledby="profile-h">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-[0.62rem] font-bold tracking-[0.12em] text-accent uppercase">
              <UserRound className="size-3.5" aria-hidden />
              Account
            </span>
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:flex-nowrap">
              {!isOrganizer && (
                <Link
                  to="/home"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/20 bg-court-raised/40 px-5 text-sm font-semibold text-line transition hover:border-line/35 hover:bg-court-raised/60"
                >
                  <House className="size-4" aria-hidden />
                  Player app
                </Link>
              )}
              <Button
                variant="ghost"
                onClick={() =>
                  logout.mutate(undefined, { onSettled: () => window.location.assign("/login") })
                }
                className="justify-center"
              >
                <LogOut className="size-4" aria-hidden />
                Sign out
              </Button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-4 sm:gap-5">
            <div className="flex flex-col items-start gap-2 sm:items-center">
              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                aria-label={`View ${me.data?.name ?? "your"} avatar`}
                title="View avatar"
                className="grid size-20 shrink-0 cursor-zoom-in place-items-center overflow-hidden rounded-2xl border border-ball/25 bg-linear-to-br from-court-raised to-court-outer text-2xl font-extrabold text-accent focus-visible:ring-2 focus-visible:ring-ball/60 focus-visible:ring-offset-2 focus-visible:ring-offset-court-deep focus-visible:outline-none sm:size-24"
              >
                {me.data?.avatar_url ? (
                  <img src={me.data.avatar_url} alt="" className="size-full object-cover" />
                ) : me.data?.gender ? (
                  <img src={DEFAULT_AVATARS[me.data.gender]} alt="" className="size-full object-cover" />
                ) : (
                  initials(me.data?.name)
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleAvatarFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={uploadAvatar.isPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="size-3.5" aria-hidden />
                  {me.data?.avatar_url ? "Change photo" : "Add photo"}
                </Button>
                {me.data?.avatar_url && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    loading={deleteAvatar.isPending}
                    aria-label="Remove profile photo"
                    onClick={() =>
                      deleteAvatar.mutate(undefined, {
                        onSuccess: () => toast({ tone: "success", message: "Profile photo removed." }),
                        onError: (err) => toast({ tone: "error", message: err.message }),
                      })
                    }
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </Button>
                )}
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-[0.62rem] font-bold tracking-[0.14em] text-accent uppercase">
                {isOrganizer ? "Organizer account" : "Club owner access"}
              </p>
              <h1
                id="profile-h"
                className="mt-1 text-2xl leading-tight font-extrabold tracking-[-0.035em] text-balance sm:text-3xl"
              >
                {me.data?.name}
              </h1>
              <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-line-dim">
                <Mail className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{me.data?.email}</span>
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 py-1 font-semibold text-accent">
              <span className="size-1.5 rounded-full bg-ball" aria-hidden />
              {isOrganizer ? "Organizer" : "Player who runs a club"}
            </span>
            {me.data?.email_verified && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-surface/35 px-2.5 py-1 font-semibold text-line">
                <BadgeCheck className="size-3.5 text-success" aria-hidden />
                Email verified
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-surface/35 px-2.5 py-1 font-semibold text-line">
              <KeyRound className="size-3.5 text-accent" aria-hidden />
              {providerLabel}
            </span>
            {isOrganizer ? (
              <span className="rounded-full border border-line/12 bg-court-surface/35 px-2.5 py-1 text-line-dim">
                No player app
              </span>
            ) : (
              <Link
                to="/me"
                className="rounded-full border border-line/12 bg-court-surface/35 px-2.5 py-1 text-line-dim transition hover:text-line"
              >
                Player profile
              </Link>
            )}
          </div>

          <dl className="mt-6 grid gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2 sm:grid-cols-3">
            <HeroStat
              icon={UsersRound}
              label="Clubs"
              value={clubs.isPending ? "–" : running.length}
              note="You run"
            />
            <HeroStat
              icon={CalendarPlus}
              label="Open play"
              value={sessions.isPending ? "–" : (sessions.data?.length ?? 0)}
              note="Hosted"
            />
            <HeroStat
              icon={Award}
              label="Tournaments"
              value={tournaments.isPending ? "–" : (tournaments.data?.length ?? 0)}
              note="You run"
            />
          </dl>
        </div>
      </section>

      {me.data && !me.data.global_roles.includes("admin") && !me.data.global_roles.includes("sysadmin") && (
        <OrganizerPersonalDetails name={me.data.name} phone={me.data.phone} gender={me.data.gender ?? null} />
      )}

      <section className="mt-5 sm:mt-6" aria-labelledby="work-h">
        <div className="flex items-end justify-between gap-3">
          <h2 id="work-h" className="app-eyebrow">
            <Trophy className="size-3.5" aria-hidden /> Your work
          </h2>
          <p className="text-xs text-line-dim">Everything your account runs</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <WorkCard
            to="/organizer/clubs"
            icon={UsersRound}
            label="Clubs"
            note={`${running.length} ${running.length === 1 ? "club" : "clubs"} you run`}
          />
          <WorkCard
            to="/organizer/sessions"
            icon={CalendarPlus}
            label="Open Play"
            note={`${sessions.data?.length ?? 0} hosted ${sessions.data?.length === 1 ? "session" : "sessions"}`}
          />
          <WorkCard
            to="/organizer/tournaments"
            icon={Award}
            label="Tournaments"
            note={`${tournaments.data?.length ?? 0} tournaments`}
          />
          <WorkCard to="/organizer/payments" icon={Wallet} label="Payments" note="Where your fees go" />
        </div>
      </section>

      <AvatarPreview
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        name={me.data?.name ?? "Your account"}
        src={me.data?.avatar_url ?? (me.data?.gender ? DEFAULT_AVATARS[me.data.gender] : null)}
        label={isOrganizer ? "Organizer account" : "Club owner access"}
        fallback={
          <span className="grid size-full place-items-center rounded-full bg-linear-to-br from-court-raised to-court-outer text-5xl font-extrabold text-accent">
            {initials(me.data?.name)}
          </span>
        }
      />
    </div>
  );
}

function OrganizerPersonalDetails({
  name: savedName,
  phone: savedPhone,
  gender: savedGender,
}: {
  name: string;
  phone: string | null;
  gender: UserGender | null;
}) {
  const update = useUpdateAccount();
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [gender, setGender] = useState<UserGender | "" | null>(null);

  const nameValue = name ?? savedName;
  const phoneValue = phone ?? savedPhone ?? "";
  const genderValue = gender ?? savedGender ?? "";
  const dirty =
    nameValue !== savedName ||
    phoneValue.trim() !== (savedPhone ?? "") ||
    genderValue !== (savedGender ?? "");
  const err = (field: string) => (update.error instanceof ApiError ? update.error.field(field) : undefined);

  return (
    <section className="mt-5 sm:mt-6" aria-labelledby="org-details-h">
      <div className="app-card p-5 sm:p-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="org-details-h" className="app-eyebrow">
              <UserRound className="size-3.5" aria-hidden /> Personal details
            </h2>
            <p className="mt-1 text-sm text-line-dim">
              Update your name, optional contact number, and optional gender identification.
            </p>
          </div>
        </div>
        <form
          noValidate
          className="mt-4 grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate(
              {
                name: nameValue.trim(),
                phone: phoneValue.trim() || null,
                // Only send a real choice: the server never clears a gender.
                ...(genderValue === "male" || genderValue === "female" ? { gender: genderValue } : {}),
              },
              {
                onSuccess: () => {
                  setName(null);
                  setPhone(null);
                  setGender(null);
                  toast({ tone: "success", message: "Profile updated." });
                },
              },
            );
          }}
        >
          <Field label="Full name" error={err("name")}>
            {(p) => <Input {...p} value={nameValue} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Phone number" hint="Optional." error={err("phone")}>
            {(p) => (
              <Input
                {...p}
                type="tel"
                inputMode="tel"
                placeholder="0917 123 4567"
                value={phoneValue}
                onChange={(e) => setPhone(e.target.value)}
              />
            )}
          </Field>
          <Field label="Gender" hint="Optional." error={err("gender")}>
            {(p) => (
              <Select
                {...p}
                value={genderValue}
                onChange={(e) => setGender(e.target.value as UserGender | "")}
              >
                <option value="">Not specified</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </Select>
            )}
          </Field>
          <div className="flex items-center justify-end gap-2 sm:col-span-3">
            {dirty && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setName(null);
                  setPhone(null);
                  setGender(null);
                  update.reset();
                }}
              >
                Reset
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={!dirty || !online} loading={update.isPending}>
              Save details
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

function HeroStat({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof UsersRound;
  label: string;
  value: number | string;
  note: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-surface/35 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3 sm:block">
        <dt className="flex min-h-6 items-start gap-1.5 text-[0.56rem] leading-[1.3] font-bold tracking-[0.12em] text-line-dim uppercase">
          <Icon className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
          <span>{label}</span>
        </dt>
        <dd className="flex shrink-0 items-baseline gap-x-1.5 sm:mt-1.5">
          <span className="text-2xl leading-none font-extrabold font-condensed tabular-nums">{value}</span>
          <span className="text-[0.58rem] text-line-dim">{note}</span>
        </dd>
      </div>
    </div>
  );
}

function WorkCard({
  to,
  icon: Icon,
  label,
  note,
}: {
  to: string;
  icon: typeof UsersRound;
  label: string;
  note: string;
}) {
  return (
    <Link
      to={to}
      className="app-card app-card-hover group flex h-full items-center gap-3 p-4 transition hover:border-line/30"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line/12 bg-court-raised/45 text-accent">
        <Icon className="size-[1.15rem]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{label}</span>
        <span className="block truncate text-xs text-line-dim">{note}</span>
      </span>
      <ArrowRight
        className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
