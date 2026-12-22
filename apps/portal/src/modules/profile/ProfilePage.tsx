import { useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import type { Permission, UserGender } from "@courtflex/api";
import {
  useChangePassword,
  useDeleteAccountAvatar,
  useLogout,
  useMe,
  useUpdateAccount,
  useUploadAccountAvatar,
} from "@courtflex/api";
import {
  AvatarPreview,
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
  Sheet,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { DEFAULT_AVATARS } from "@courtflex/features";
import { membershipRoleLabel, useClubContext } from "../../app/club-context";
import { FormError, fieldError } from "../../shared/FormFeedback";
import { PortalPage, PortalSection } from "../../shared/PageChrome";

/** What each permission actually lets someone do, in the words staff use. */
const permissionLabels: Record<Permission, string> = {
  viewClub: "See the venue and its schedule",
  updateClub: "Edit venue details, hours and photos",
  manageCourts: "Add and edit courts",
  manageCourtSchedules: "Set court hours and block closures",
  viewBookings: "See bookings and the day's schedule",
  createWalkInBooking: "Book walk-ins at the counter",
  recordOnsitePayment: "Record cash and e-wallet payments",
  adjustOnsitePayment: "Refund and correct payments",
  cancelBooking: "Cancel bookings",
  manageOpenPlay: "Create and edit open play sessions",
  approvePlayerOpenPlay: "Approve players joining open play",
  checkInOpenPlay: "Check players in and run the queue",
  manageClubMembers: "Approve and renew venue members",
  manageClubStaff: "Create staff accounts and change roles",
  viewClubReports: "See revenue and daily reports",
  manageClubSubscription: "Choose the plan and pay invoices",
};

const initials = (name: string | undefined) =>
  (name ?? "You")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Your account: the details you can change yourself, and the venue you work in. */
export function ProfilePage() {
  const me = useMe();
  const { club, membership } = useClubContext();
  const logout = useLogout();
  const uploadAvatar = useUploadAccountAvatar();
  const deleteAvatar = useDeleteAccountAvatar();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  if (me.isPending) return <ProfileSkeleton />;
  if (me.error || !me.data) {
    return (
      <div className="mx-auto w-full max-w-3xl pt-8">
        <ErrorState
          message={me.error?.message ?? "Couldn't load your account."}
          onRetry={() => me.refetch()}
        />
      </div>
    );
  }

  const person = me.data;
  const isGoogle = person.auth_provider === "google";
  const providerLabel = isGoogle ? "Google Sign-In" : "Email & Password";
  const role = membershipRoleLabel(membership);
  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });

  const handleAvatarFile = (file: File | undefined) => {
    if (!file) return;
    uploadAvatar.mutate(file, {
      onSuccess: () => toast({ tone: "success", message: "Profile photo updated." }),
      onError: (err) => toast({ tone: "error", message: err.message }),
    });
  };

  return (
    <PortalPage>
      {/* The same top-right sign-out as the player portal's account page. */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-[0.68rem] font-bold tracking-[0.16em] text-line-dim/70 uppercase">Account</span>
        <Button
          variant="ghost"
          size="md"
          className="-mr-2 text-line-dim hover:text-line"
          loading={logout.isPending}
          onClick={signOut}
        >
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
      </div>

      <section className="app-hero p-5 sm:p-7" aria-labelledby="profile-name">
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="flex flex-col items-start gap-2.5 sm:items-center">
            <ProfileAvatar
              name={person.name}
              src={person.avatar_url ?? (person.gender ? DEFAULT_AVATARS[person.gender] : null)}
              onOpen={() => setAvatarOpen(true)}
            />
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
                {person.avatar_url ? "Change photo" : "Add photo"}
              </Button>
              {person.avatar_url && (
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
          <div className="min-w-0 flex-1">
            <p className="app-eyebrow flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-field" aria-hidden />
                {role}
              </span>
              <span className="text-line-dim/50" aria-hidden>
                ·
              </span>
              <span className="truncate text-line-dim">{club.name}</span>
            </p>
            <h1
              id="profile-name"
              className="mt-2 truncate text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl"
            >
              {person.name}
            </h1>
            <p className="mt-1 truncate text-sm text-line-dim">{person.email}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <HeroChip
                icon={BadgeCheck}
                tone={person.email_verified ? "field" : "amber"}
                label={person.email_verified ? "Email verified" : "Email not verified"}
              />
              <HeroChip icon={KeyRound} tone={isGoogle ? "field" : "neutral"} label={providerLabel} />
              <HeroChip icon={Building2} label={club.city} />
              <HeroChip icon={ShieldCheck} label={`${membership.permissions.length} access rules`} />
            </div>
          </div>
        </div>
      </section>

      <AvatarPreview
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        name={person.name}
        src={person.avatar_url ?? (person.gender ? DEFAULT_AVATARS[person.gender] : null)}
        label={role}
        fallback={
          <span className="grid size-full place-items-center rounded-full bg-linear-to-br from-court-raised to-court-outer text-5xl font-extrabold tracking-tight text-line">
            {initials(person.name)}
          </span>
        }
      />

      <div className="mt-5 grid items-start gap-5 sm:mt-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <PersonalDetails
            name={person.name}
            phone={person.phone}
            gender={person.gender ?? null}
            showGender={!person.global_roles.includes("admin") && !person.global_roles.includes("sysadmin")}
            email={person.email}
            emailVerified={person.email_verified}
          />

          <PortalSection
            icon={ShieldCheck}
            title="Your access"
            description={`What ${role.toLowerCase() === "super admin" ? "a Super Admin" : `a ${role.toLowerCase()}`} can do at ${club.name}. The server enforces these.`}
          >
            <ul className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
              {membership.permissions.map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-field/10 text-success">
                    <Check className="size-3" aria-hidden />
                  </span>
                  <span className="min-w-0 text-line-dim">{permissionLabels[p]}</span>
                </li>
              ))}
            </ul>
          </PortalSection>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <PortalSection icon={Mail} title="Sign-in">
            <dl className="flex flex-col gap-4">
              <div>
                <dt className="text-[0.68rem] font-bold tracking-[0.14em] text-line-dim uppercase">Email</dt>
                <dd className="mt-1 flex items-center gap-2 text-sm break-all">
                  <span className="min-w-0">{person.email}</span>
                  {person.email_verified && (
                    <BadgeCheck className="size-4 shrink-0 text-success" aria-label="Verified" />
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                  Sign-in method
                </dt>
                <dd className="mt-1 text-sm font-medium text-line">{providerLabel}</dd>
              </div>
              <div>
                <dt className="text-[0.68rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                  Password
                </dt>
                <dd className="mt-1.5">
                  {isGoogle ? (
                    <span className="text-sm text-line-dim">
                      Managed by Google. Sign in with Google whenever you return.
                    </span>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => setPasswordOpen(true)}>
                      <KeyRound className="size-4" aria-hidden />
                      Change password
                    </Button>
                  )}
                </dd>
              </div>
            </dl>
          </PortalSection>

          <PortalSection
            icon={Building2}
            title="Where you work"
            description={
              me.data.memberships.length > 1
                ? "Every venue you have access to. Switching opens it without signing out."
                : "Your venue. Your role is set by its owner."
            }
          >
            <ul className="flex flex-col gap-2">
              {me.data.memberships.map((m) => {
                const current = m.club_id === club.id;
                const venueName = current ? club.name : m.club_name;
                return (
                  <li key={m.club_id}>
                    {" "}
                    <Link
                      to={current ? "" : `/v/${m.club_slug}`}
                      className={cn(
                        "group flex items-center gap-3 rounded-md border px-3 py-3 transition-colors",
                        current
                          ? "border-ball/30 bg-ball/8"
                          : "border-line/12 bg-court-raised/25 hover:border-line/25 hover:bg-court-raised/45",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-xl border text-[0.65rem] font-extrabold tracking-wide",
                          current
                            ? "border-ball/30 bg-ball/12 text-accent"
                            : "border-line/15 bg-court-deep/40 text-line-dim",
                        )}
                      >
                        {initials(venueName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{venueName}</span>
                        <span className="block truncate text-xs text-line-dim">{membershipRoleLabel(m)}</span>
                      </span>
                      {current ? (
                        <span className="shrink-0 rounded-full bg-field/10 px-2.5 py-1 text-[0.68rem] font-semibold text-success">
                          Here
                        </span>
                      ) : (
                        <ArrowUpRight
                          className="size-4 shrink-0 text-line-dim transition-colors group-hover:text-line"
                          aria-hidden
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </PortalSection>
        </div>
      </div>

      <PasswordSheet
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        onSaved={() => {
          toast({ tone: "success", message: "Password changed." });
          setPasswordOpen(false);
        }}
      />
    </PortalPage>
  );
}

function HeroChip({
  icon: Icon,
  label,
  tone = "neutral",
}: {
  icon: typeof BadgeCheck;
  label: string;
  tone?: "neutral" | "field" | "amber";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold",
        tone === "field" && "border-field/25 bg-field/10 text-success",
        tone === "amber" && "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
        tone === "neutral" && "border-line/15 bg-court-raised/35 text-line-dim",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}

function ProfileAvatar({ name, src, onOpen }: { name: string; src: string | null; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`View ${name}'s avatar`}
      title="View avatar"
      className="relative grid size-20 shrink-0 cursor-zoom-in place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ball/60 focus-visible:ring-offset-2 focus-visible:ring-offset-court-deep focus-visible:outline-none sm:size-24"
    >
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-[conic-gradient(from_150deg,rgb(5_150_105/0.55),rgb(13_148_136/0.35),transparent_70%)] opacity-70 blur-[1px]"
      />
      <span className="relative grid size-[calc(100%-5px)] place-items-center overflow-hidden rounded-full border border-line/25 bg-linear-to-br from-court-raised to-court-outer text-2xl font-extrabold tracking-tight sm:text-3xl">
        {src ? (
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <span aria-hidden>{initials(name)}</span>
        )}
      </span>
    </button>
  );
}

function PersonalDetails({
  name: savedName,
  phone: savedPhone,
  gender: savedGender,
  showGender,
  email,
  emailVerified,
}: {
  name: string;
  phone: string | null;
  gender: UserGender | null;
  showGender: boolean;
  email: string;
  emailVerified: boolean;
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
    (showGender && genderValue !== (savedGender ?? ""));

  const reset = () => {
    setName(null);
    setPhone(null);
    setGender(null);
  };

  return (
    <PortalSection
      icon={UserRound}
      title="Personal details"
      description="How your name appears on bookings and payments you record."
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(
            {
              name: nameValue.trim(),
              phone: phoneValue.trim() || null,
              // Only send a real choice: the server never clears a gender, so
              // "Not specified" just leaves the saved one untouched.
              ...(showGender && (genderValue === "male" || genderValue === "female")
                ? { gender: genderValue }
                : {}),
            },
            {
              onSuccess: () => {
                reset();
                toast({ tone: "success", message: "Profile updated." });
              },
            },
          );
        }}
      >
        <Field label="Full name" error={fieldError(update.error, "name")}>
          {(p) => (
            <Input {...p} autoComplete="name" value={nameValue} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Field
          label="Phone number"
          hint="Optional. Your venue owner sees this, so they can reach you about a shift."
          error={fieldError(update.error, "phone")}
        >
          {(p) => (
            <Input
              {...p}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0917 123 4567"
              value={phoneValue}
              onChange={(e) => setPhone(e.target.value)}
            />
          )}
        </Field>
        {showGender && (
          <Field label="Gender" hint="Optional." error={fieldError(update.error, "gender")}>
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
        )}
        <Field
          label="Email"
          hint={
            emailVerified
              ? "Your sign-in and verified. Ask CourtFlex support to change it."
              : "Your sign-in. Ask CourtFlex support to change it."
          }
        >
          {(p) => (
            <div className="relative">
              <Input {...p} value={email} readOnly disabled className="pr-11" />
              <MessageIcon verified={emailVerified} />
            </div>
          )}
        </Field>

        <FormError error={update.error} fields={["name", "phone"]} />

        <div className="flex flex-wrap items-center gap-2.5 max-sm:[&>*]:flex-1">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={update.isPending}
            disabled={!dirty || !online}
          >
            Save changes
          </Button>
          {dirty && (
            <Button variant="ghost" size="lg" onClick={reset} disabled={update.isPending}>
              Discard
            </Button>
          )}
        </div>
        {!online && (
          <p className="-mt-2 text-sm text-line-dim">You're offline. Changes can't be saved yet.</p>
        )}
      </form>
    </PortalSection>
  );
}

function MessageIcon({ verified }: { verified: boolean }) {
  return verified ? (
    <BadgeCheck
      className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-success"
      aria-label="Verified email"
    />
  ) : (
    <Mail
      className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-line-dim"
      aria-hidden
    />
  );
}

function PasswordSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const change = useChangePassword();
  const online = useOnline();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const close = () => {
    change.reset();
    setCurrent("");
    setNext("");
    setConfirm("");
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Change password"
      description="You stay signed in on this device. Other devices keep their existing sessions."
    >
      {open && (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            change.mutate(
              { current_password: current, password: next, password_confirmation: confirm },
              { onSuccess: onSaved },
            );
          }}
        >
          <Field label="Current password" error={fieldError(change.error, "current_password")}>
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            )}
          </Field>
          <Field
            label="New password"
            hint="At least 8 characters. Longer is stronger."
            error={fieldError(change.error, "password")}
          >
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            )}
          </Field>
          <Field label="Confirm new password">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            )}
          </Field>
          <FormError error={change.error} fields={["current_password", "password"]} />
          <div className="flex flex-wrap gap-2.5 max-sm:[&>*]:flex-1">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={change.isPending}
              disabled={!online || !current || !next || !confirm}
            >
              Update password
            </Button>
            <Button variant="ghost" size="lg" onClick={close} disabled={change.isPending}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl" aria-busy="true" aria-label="Loading your profile">
      <Skeleton className="h-56 rounded-lg" />
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Skeleton className="h-96 rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    </div>
  );
}
