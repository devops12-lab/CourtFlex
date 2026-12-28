import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  BadgeCheck,
  Camera,
  Check,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import {
  ApiError,
  useChangePassword,
  useDeleteAccountAvatar,
  useLogout,
  useMe,
  useUpdateAccount,
  useUploadAccountAvatar,
} from "@courtflex/api";
import { TwoStepSection } from "./TwoStepSheet";
import {
  AvatarPreview,
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  Sheet,
  Skeleton,
  useOnline,
  useToast,
} from "@courtflex/ui";

const platformAccess = [
  "Every venue, club and organizer on CourtFlex",
  "Every account, role and access decision",
  "Billing, plans and subscription payments",
  "Announcements, advertisements, backups and platform settings",
];

const initials = (name: string | undefined) =>
  (name ?? "Admin")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** The Super Admin's own account: details they can change and the platform they control. */
export function ProfilePage() {
  const me = useMe();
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
  const providerLabel = person.auth_provider === "google" ? "Google Sign-In" : "Email & Password";
  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });

  const handleAvatarFile = (file: File | undefined) => {
    if (!file) return;
    uploadAvatar.mutate(file, {
      onSuccess: () => toast({ tone: "success", message: "Profile photo updated." }),
      onError: (err) => toast({ tone: "error", message: err.message }),
    });
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-2xs font-bold tracking-[0.16em] text-line-dim uppercase">Account</span>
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
            <ProfileAvatar name={person.name} src={person.avatar_url} onOpen={() => setAvatarOpen(true)} />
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
                <ShieldCheck className="size-3.5" aria-hidden />
                Super Admin
              </span>
              <span className="text-line-dim/50" aria-hidden>
                ·
              </span>
              <span className="truncate text-line-dim">Control room</span>
            </p>
            <h1
              id="profile-name"
              className="mt-2 text-3xl leading-tight font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere] sm:text-4xl"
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
              <HeroChip icon={KeyRound} label={providerLabel} />
              <HeroChip icon={ShieldCheck} label="Platform-wide access" />
            </div>
          </div>
        </div>
      </section>

      <AvatarPreview
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        name={person.name}
        src={person.avatar_url}
        label="Super Admin"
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
            email={person.email}
            emailVerified={person.email_verified}
          />

          <ProfileSection
            icon={ShieldCheck}
            title="Platform access"
            description="As Super Admin, you can reach every part of CourtFlex. The server enforces this."
          >
            <ul className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
              {platformAccess.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-field/10 text-success">
                    <Check className="size-3" aria-hidden />
                  </span>
                  <span className="min-w-0 text-line-dim">{item}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/audit-log"
              className="mt-4 tap inline-flex items-center gap-1.5 text-sm font-semibold text-line underline underline-offset-4"
            >
              Review admin activity
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </ProfileSection>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <ProfileSection icon={Mail} title="Sign-in">
            <dl className="flex flex-col gap-4">
              <div>
                <dt className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Email</dt>
                <dd className="mt-1 flex items-center gap-2 text-sm break-all">
                  <span className="min-w-0">{person.email}</span>
                  {person.email_verified && (
                    <BadgeCheck className="size-4 shrink-0 text-success" aria-label="Verified" />
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">
                  Sign-in method
                </dt>
                <dd className="mt-1 text-sm font-medium text-line">{providerLabel}</dd>
              </div>
              <div>
                <dt className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Password</dt>
                <dd className="mt-1.5">
                  <Button variant="secondary" size="sm" onClick={() => setPasswordOpen(true)}>
                    <KeyRound className="size-4" aria-hidden />
                    Change password
                  </Button>
                </dd>
              </div>
              <TwoStepSection enabled={person.two_step_enabled ?? false} />
            </dl>
          </ProfileSection>

          <ProfileSection
            icon={ShieldCheck}
            title="Account safety"
            description="Your account controls the whole platform, so keep these details private."
          >
            <ul className="flex flex-col gap-2.5 text-sm text-line-dim">
              <li className="flex gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-field" aria-hidden />
                Choose a unique password. This account can reach every venue on CourtFlex.
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-field" aria-hidden />
                Your email is also your sign-in name. Ask CourtFlex support to change it.
              </li>
            </ul>
          </ProfileSection>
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
    </div>
  );
}

function HeroChip({
  icon: Icon,
  label,
  tone = "neutral",
}: {
  icon: LucideIcon;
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

function ProfileSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="app-card overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line/10 px-4 py-4 sm:px-5 sm:py-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/10 text-success">
          <Icon className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold tracking-[-0.02em]">{title}</h2>
          {description && <p className="mt-1 text-sm leading-relaxed text-line-dim">{description}</p>}
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

function PersonalDetails({
  name: savedName,
  phone: savedPhone,
  email,
  emailVerified,
}: {
  name: string;
  phone: string | null;
  email: string;
  emailVerified: boolean;
}) {
  const update = useUpdateAccount();
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);

  const nameValue = name ?? savedName;
  const phoneValue = phone ?? savedPhone ?? "";
  const dirty = nameValue !== savedName || phoneValue.trim() !== (savedPhone ?? "");
  const error = update.error instanceof ApiError ? update.error : null;
  const fieldError = (field: string) => error?.field(field);
  const generalError = error && !fieldError("name") && !fieldError("phone") ? error : null;

  const reset = () => {
    setName(null);
    setPhone(null);
  };

  return (
    <ProfileSection
      icon={UserRound}
      title="Personal details"
      description="How your name appears on admin activity and messages you send."
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(
            { name: nameValue.trim(), phone: phoneValue.trim() || null },
            {
              onSuccess: () => {
                reset();
                toast({ tone: "success", message: "Profile updated." });
              },
            },
          );
        }}
      >
        <Field label="Full name" error={fieldError("name")}>
          {(p) => (
            <Input {...p} autoComplete="name" value={nameValue} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Field
          label="Phone number"
          hint="Optional. Used when CourtFlex support needs to reach you about the platform."
          error={fieldError("phone")}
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
        <Field
          label="Email"
          hint="Your sign-in and the address platform notices go to. Ask CourtFlex support to change it."
        >
          {(p) => (
            <div className="relative">
              <Input {...p} value={email} readOnly disabled className="pr-11" />
              <Mail
                className={cn(
                  "pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2",
                  emailVerified ? "text-success" : "text-line-dim",
                )}
                aria-label={emailVerified ? "Verified email" : "Email"}
              />
            </div>
          )}
        </Field>

        {generalError && (
          <p role="alert" className="text-sm text-signal-red">
            {generalError.message}
          </p>
        )}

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
    </ProfileSection>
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
  const error = change.error instanceof ApiError ? change.error : null;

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
          <Field label="Current password" error={error?.field("current_password")}>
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
            error={error?.field("password")}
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
          {error && !error.field("current_password") && !error.field("password") && (
            <p role="alert" className="text-sm text-signal-red">
              {error.message}
            </p>
          )}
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
