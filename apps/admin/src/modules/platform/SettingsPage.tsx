import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  LifeBuoy,
  Mail,
  MailCheck,
  RotateCcw,
  Save,
  Send,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { EmailSettings, EmailSettingsInput, PlatformSettings } from "@courtflex/api";
import {
  ApiError,
  useEmailSettings,
  usePlatformSettings,
  useSaveEmailSettings,
  useSavePlatformSettings,
  useSendTestEmail,
} from "@courtflex/api";
import { Button, cn, Field, Input, Segmented, Select, Skeleton, useToast } from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";

const sectionLinks = [
  { href: "#venues", label: "New venues" },
  { href: "#players", label: "Players" },
  { href: "#bookings", label: "Court booking" },
  { href: "#support", label: "Support" },
  { href: "#email", label: "Email delivery" },
];

export function SettingsPage() {
  const q = usePlatformSettings();
  const email = useEmailSettings();

  return (
    <div className="flex flex-col gap-6">
      <SettingsHero
        settings={q.settings}
        pending={q.isPending}
        email={email.data}
        emailPending={email.isPending}
        emailError={email.isError}
      />

      <nav aria-label="Settings sections" className="-mt-1 flex gap-2 overflow-x-auto pb-1">
        {sectionLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="rounded-full border border-line/15 bg-court-deep/40 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-line-dim transition-[border-color,background-color,color] duration-200 hover:border-line/30 hover:bg-court-raised/45 hover:text-line"
          >
            {link.label}
          </a>
        ))}
      </nav>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {q.isPending ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-52" />
              <Skeleton className="h-40" />
              <Skeleton className="h-56" />
            </div>
          ) : q.isError ? (
            <div className="app-card flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <p className="font-semibold">Platform rules could not be loaded</p>
                <p className="mt-1 text-sm text-line-dim">{q.error.message}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => q.refetch()}>
                Try again
              </Button>
            </div>
          ) : (
            <SettingsForm key={JSON.stringify(q.settings)} initial={q.settings} />
          )}
          <EmailSettingsSection query={email} />
        </div>
        <SettingsGuide />
      </div>
    </div>
  );
}

function SettingsHero({
  settings,
  pending,
  email,
  emailPending,
  emailError,
}: {
  settings: PlatformSettings;
  pending: boolean;
  email: EmailSettings | undefined;
  emailPending: boolean;
  emailError: boolean;
}) {
  const emailState = emailPending ? "—" : emailError ? "Check" : email?.enabled ? "On" : "Off";

  return (
    <section className="app-hero rise p-5 sm:p-7">
      <div className="relative z-10 flex flex-col gap-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="app-eyebrow">
              <SlidersHorizontal className="size-3.5" aria-hidden />
              Platform rules
            </p>
            <h1 className="app-page-title mt-2">Settings</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-line-dim">
              The defaults that shape how venues join, how players join clubs, and what people see when they
              need help. Changes apply platform-wide.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-field/25 bg-field/10 px-2.5 py-1 text-xs font-semibold text-success">
                <ShieldCheck className="size-3.5" aria-hidden />
                Every change is audit-logged
              </span>
              <span className="app-kicker">
                <SlidersHorizontal className="size-3.5" aria-hidden />
                Super Admin only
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
          <HeroStat label="Trial length" value={pending ? "—" : `${settings.trial_days} days`} />
          <HeroStat label="Clubs per player" value={pending ? "—" : settings.max_player_clubs} />
          <HeroStat
            label="Owner sign-ups"
            value={pending ? "—" : settings.venue_signups_open ? "Open" : "Paused"}
          />
          <HeroStat label="Email delivery" value={emailState} />
        </dl>
      </div>
    </section>
  );
}

function SettingsSection({
  id,
  icon: Icon,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="app-card scroll-mt-24 overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line/10 px-4 py-4 sm:px-5 sm:py-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/10 text-success">
          <Icon className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold tracking-[0.12em] text-line-dim uppercase">{eyebrow}</p>
          <h2 id={`${id}-h`} className="mt-0.5 text-lg font-extrabold tracking-[-0.02em] sm:text-xl">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">{description}</p>
        </div>
      </div>
      <div className="flex flex-col gap-5 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const save = useSavePlatformSettings();
  const toast = useToast();
  const baseline = {
    ...initial,
    trial_days: String(initial.trial_days),
    booking_hold_minutes: String(initial.booking_hold_minutes),
    max_player_clubs: String(initial.max_player_clubs),
  };
  const [v, setV] = useState(baseline);
  const err = save.error instanceof ApiError ? save.error : null;
  const dirty = (Object.keys(baseline) as Array<keyof typeof baseline>).some(
    (key) => v[key] !== baseline[key],
  );
  const fieldKeys = [
    "trial_days",
    "booking_hold_minutes",
    "max_player_clubs",
    "support_email",
    "support_phone",
    "support_facebook_url",
  ];
  const generalError = err && !fieldKeys.some((key) => err.field(key)) ? err : null;

  const update = (patch: Partial<typeof v>) => {
    setV((current) => ({ ...current, ...patch }));
    if (save.error) save.reset();
  };
  const discard = () => {
    setV(baseline);
    save.reset();
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty) return;
        save.mutate(
          {
            ...v,
            trial_days: Number(v.trial_days),
            booking_hold_minutes: Number(v.booking_hold_minutes),
            max_player_clubs: Number(v.max_player_clubs),
          },
          { onSuccess: () => toast({ tone: "success", message: "Settings saved." }) },
        );
      }}
    >
      <SettingsSection
        id="venues"
        icon={Building2}
        eyebrow="Growth"
        title="New venues"
        description="How a new owner starts and whether they can sign up at all."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Free trial length"
            hint="7 to 60 days. Applies to venues approved from now on; trials already running keep their dates."
            error={err?.field("trial_days")}
          >
            {(p) => (
              <div className="relative max-w-44">
                <Input
                  {...p}
                  inputMode="numeric"
                  className="pr-16 font-condensed"
                  value={v.trial_days}
                  onChange={(e) => update({ trial_days: e.target.value.replace(/\D/g, "") })}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-semibold text-line-dim">
                  days
                </span>
              </div>
            )}
          </Field>
          <div className="flex flex-col gap-2">
            <Segmented<"open" | "closed">
              label="Owner sign-up"
              value={v.venue_signups_open ? "open" : "closed"}
              onChange={(x) => update({ venue_signups_open: x === "open" })}
              options={[
                { value: "open", label: "Open" },
                { value: "closed", label: "Paused" },
              ]}
            />
            <p className="text-sm leading-relaxed text-line-dim">
              {v.venue_signups_open
                ? "Owners can create a venue and start a free trial."
                : "The owner sign-up page says CourtFlex isn't taking new venues, with your support contact."}
            </p>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        id="players"
        icon={Users}
        eyebrow="Community"
        title="Players"
        description="Keep club membership focused without removing anyone already in a club."
      >
        <Field
          label="Clubs one player can join"
          hint="1 to 20. Counted across every club, including requests still waiting for approval. Lowering it doesn't remove anyone from a club they're already in; it stops them joining another."
          error={err?.field("max_player_clubs")}
        >
          {(p) => (
            <div className="relative max-w-44">
              <Input
                {...p}
                inputMode="numeric"
                className="pr-16 font-condensed"
                value={v.max_player_clubs}
                onChange={(e) => update({ max_player_clubs: e.target.value.replace(/\D/g, "") })}
              />
              <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-semibold text-line-dim">
                clubs
              </span>
            </div>
          )}
        </Field>
      </SettingsSection>

      <SettingsSection
        id="bookings"
        icon={Timer}
        eyebrow="Court bookings"
        title="Online payment window"
        description="When a player pays by GCash or Maya, the court is held while they send the receipt. If the receipt doesn't arrive in time, the court is released for someone else."
      >
        <Field
          label="Payment window"
          hint="1 to 60 minutes. Applies to bookings made from now on; holds already running keep their end time."
          error={err?.field("booking_hold_minutes")}
        >
          {(p) => (
            <div className="relative max-w-44">
              <Input
                {...p}
                inputMode="numeric"
                className="pr-20 font-condensed"
                value={v.booking_hold_minutes}
                onChange={(e) => update({ booking_hold_minutes: e.target.value.replace(/\D/g, "") })}
              />
              <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-semibold text-line-dim">
                minutes
              </span>
            </div>
          )}
        </Field>
        <p className="text-sm leading-relaxed text-line-dim">
          Players see the time left counting down on the booking page, and pay-at-court bookings are confirmed
          without a hold.
        </p>
      </SettingsSection>

      <SettingsSection
        id="support"
        icon={LifeBuoy}
        eyebrow="Help"
        title="Support contact"
        description="Shown to suspended players and owners of suspended or declined venues, and when owner sign-up is paused."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Support email" error={err?.field("support_email")}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={v.support_email}
                onChange={(e) => update({ support_email: e.target.value })}
              />
            )}
          </Field>
          <Field label="Support phone" error={err?.field("support_phone")}>
            {(p) => (
              <Input
                {...p}
                type="tel"
                value={v.support_phone}
                onChange={(e) => update({ support_phone: e.target.value })}
              />
            )}
          </Field>
          <div className="sm:col-span-2">
            <Field
              label="Facebook Page link"
              hint="Optional. Shown with the support contact. Leave blank to hide it."
              error={err?.field("support_facebook_url")}
            >
              {(p) => (
                <Input
                  {...p}
                  type="url"
                  inputMode="url"
                  placeholder="https://facebook.com/yourpage"
                  value={v.support_facebook_url}
                  onChange={(e) => update({ support_facebook_url: e.target.value })}
                />
              )}
            </Field>
          </div>
        </div>
      </SettingsSection>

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
            Save changes
          </Button>
        </div>
      </div>
    </form>
  );
}

function EmailSettingsSection({ query }: { query: ReturnType<typeof useEmailSettings> }) {
  return (
    <section id="email" aria-labelledby="email-h" className="app-card scroll-mt-24 overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line/10 px-4 py-4 sm:px-5 sm:py-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent">
          <Mail className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold tracking-[0.12em] text-line-dim uppercase">Delivery</p>
          <h2 id="email-h" className="mt-0.5 text-lg font-extrabold tracking-[-0.02em] sm:text-xl">
            Email delivery
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">
            SMTP used for verification codes, password resets and guest booking codes. The password is stored
            encrypted and never shown again.
          </p>
        </div>
      </div>
      <div className="p-4 sm:p-5">
        {query.isPending ? (
          <Skeleton className="h-96 rounded-2xl" />
        ) : query.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/10 bg-court-deep/30 px-4 py-3">
            <p role="alert" className="text-sm text-signal-red">
              Email settings could not be loaded.
            </p>
            <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <EmailSettingsForm key={JSON.stringify(query.data)} initial={query.data} />
        )}
      </div>
    </section>
  );
}

function EmailSettingsForm({ initial }: { initial: EmailSettings }) {
  const save = useSaveEmailSettings();
  const test = useSendTestEmail();
  const toast = useToast();
  const { password_set, ...saved } = initial;
  const baseline = { ...saved, port: String(saved.port) };
  const [v, setV] = useState(baseline);
  const [password, setPassword] = useState("");
  const [testEmail, setTestEmail] = useState(initial.from_address);
  const err = save.error instanceof ApiError ? save.error : null;
  const testErr = test.error instanceof ApiError ? test.error : null;
  const dirty =
    password !== "" ||
    (Object.keys(baseline) as Array<keyof typeof baseline>).some((key) => v[key] !== baseline[key]);
  const fieldKeys = [
    "host",
    "port",
    "username",
    "password",
    "encryption",
    "from_name",
    "from_address",
    "verification_required",
  ];
  const generalError = err && !fieldKeys.some((key) => err.field(key)) ? err : null;

  const update = (patch: Partial<typeof v>) => {
    setV((current) => ({ ...current, ...patch }));
    if (save.error) save.reset();
  };
  const discard = () => {
    setV(baseline);
    setPassword("");
    save.reset();
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
            v.enabled
              ? "border-field/30 bg-field/10 text-success"
              : "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
          )}
        >
          <span className={cn("size-1.5 rounded-full", v.enabled ? "bg-field" : "bg-signal-amber")} />
          Delivery {v.enabled ? "on" : "off"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-raised/35 px-2.5 py-1 text-xs text-line-dim">
          <Server className="size-3.5" aria-hidden />
          {v.host ? `${v.host}:${v.port || "—"}` : "No SMTP host yet"}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-raised/35 px-2.5 py-1 text-xs text-line-dim">
          <CheckCircle2 className="size-3.5" aria-hidden />
          {v.verification_required ? "Verification required" : "Verification skipped"}
        </span>
      </div>

      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!dirty) return;
          const input: EmailSettingsInput = {
            ...v,
            port: Number(v.port),
            ...(password === "" ? {} : { password }),
          };
          save.mutate(input, {
            onSuccess: () => {
              setPassword("");
              toast({ tone: "success", message: "Email settings saved." });
            },
          });
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Segmented<"on" | "off">
              label="Email delivery"
              value={v.enabled ? "on" : "off"}
              onChange={(x) => update({ enabled: x === "on" })}
              options={[
                { value: "on", label: "On" },
                { value: "off", label: "Off" },
              ]}
            />
            <p className="text-xs leading-relaxed text-line-dim">
              Turn off only when SMTP is unavailable. Verification and reset emails stop immediately.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Segmented<"on" | "off">
              label="Verify new player emails"
              value={v.verification_required ? "on" : "off"}
              onChange={(x) => update({ verification_required: x === "on" })}
              options={[
                { value: "on", label: "Required" },
                { value: "off", label: "Skip" },
              ]}
            />
            <p className="text-xs leading-relaxed text-line-dim">
              When skipped, a player account is ready immediately after sign-up. Venue owner sign-up still
              confirms its email.
            </p>
          </div>
        </div>

        <div className="grid gap-4 border-t border-line/10 pt-5 sm:grid-cols-2">
          <Field label="SMTP host" error={err?.field("host")}>
            {(p) => (
              <Input
                {...p}
                placeholder="smtp.example.com"
                value={v.host}
                onChange={(e) => update({ host: e.target.value })}
              />
            )}
          </Field>
          <Field label="Port" error={err?.field("port")}>
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                className="font-condensed"
                value={v.port}
                onChange={(e) => update({ port: e.target.value.replace(/\D/g, "") })}
              />
            )}
          </Field>
          <Field label="Username" error={err?.field("username")}>
            {(p) => (
              <Input
                {...p}
                autoComplete="off"
                value={v.username}
                onChange={(e) => update({ username: e.target.value })}
              />
            )}
          </Field>
          <Field
            label="Password"
            hint={password_set ? "A password is saved. Leave blank to keep it." : undefined}
            error={err?.field("password")}
          >
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (save.error) save.reset();
                }}
              />
            )}
          </Field>
          <Field label="Encryption" error={err?.field("encryption")}>
            {(p) => (
              <Select
                {...p}
                value={v.encryption}
                onChange={(e) => update({ encryption: e.target.value as EmailSettings["encryption"] })}
              >
                <option value="tls">TLS (usually port 587)</option>
                <option value="ssl">SSL (usually port 465)</option>
                <option value="none">None</option>
              </Select>
            )}
          </Field>
          <Field label="From name" error={err?.field("from_name")}>
            {(p) => (
              <Input {...p} value={v.from_name} onChange={(e) => update({ from_name: e.target.value })} />
            )}
          </Field>
          <Field label="From address" className="sm:col-span-2" error={err?.field("from_address")}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={v.from_address}
                onChange={(e) => update({ from_address: e.target.value })}
              />
            )}
          </Field>
        </div>

        {generalError && (
          <p role="alert" className="text-sm text-signal-red">
            {generalError.message}
          </p>
        )}

        <div className="flex flex-col gap-3 border-t border-line/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="flex items-center gap-2 text-xs font-semibold">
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
              Save email settings
            </Button>
          </div>
        </div>
      </form>

      <div className="rounded-2xl border border-dashed border-line/15 bg-court-deep/25 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/20 bg-ball/8 text-accent">
            <Send className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="font-bold">Send a test email</h3>
            <p className="mt-1 text-sm leading-relaxed text-line-dim">
              Save the SMTP settings first. This uses the same delivery path as the real codes.
            </p>
          </div>
        </div>
        <form
          noValidate
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
          onSubmit={(e) => {
            e.preventDefault();
            test.mutate(testEmail, {
              onSuccess: () => toast({ tone: "success", message: `Test email sent to ${testEmail}.` }),
            });
          }}
        >
          <Field label="Send to" error={testErr?.field("email")} className="flex-1">
            {(p) => (
              <Input {...p} type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
            )}
          </Field>
          <Button
            type="submit"
            variant="secondary"
            className="mt-7 w-full shrink-0 sm:w-auto"
            loading={test.isPending}
          >
            <MailCheck className="size-4" aria-hidden />
            Send test
          </Button>
        </form>
        {testErr && !testErr.field("email") && (
          <p role="alert" className="mt-3 text-sm text-signal-red">
            {testErr.field("smtp") ?? testErr.message}
          </p>
        )}
      </div>
    </div>
  );
}

function SettingsGuide() {
  const guardrails: Array<{ icon: LucideIcon; title: string; body: string }> = [
    {
      icon: Timer,
      title: "Trials only move forward",
      body: "Changing the trial length updates new venues. Trials already running keep their original dates.",
    },
    {
      icon: UserRound,
      title: "Lowering the club cap is safe",
      body: "Nobody is removed from a club they already joined. It only stops their next request.",
    },
    {
      icon: LifeBuoy,
      title: "Keep support reachable",
      body: "Suspended players and owners see this contact instead of the app. Make sure it is current.",
    },
  ];

  return (
    <aside aria-label="Settings guidance" className="flex flex-col gap-3 xl:sticky xl:top-8 xl:self-start">
      <section className="app-panel p-5">
        <p className="app-eyebrow">
          <ShieldCheck className="size-3.5" aria-hidden />
          Guardrails
        </p>
        <h2 className="mt-2 text-lg font-extrabold tracking-[-0.02em]">Change with confidence</h2>
        <p className="mt-1 text-sm text-line-dim">
          These rules are visible across every venue and player account.
        </p>
        <ul className="mt-4 flex flex-col gap-4">
          {guardrails.map((item) => (
            <li key={item.title} className="flex gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-line/12 bg-court-raised/35 text-line-dim">
                <item.icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="app-card p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/10 text-success">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Every save is recorded</p>
            <p className="mt-1 text-xs leading-relaxed text-line-dim">
              Settings changes appear in the audit log with who changed them and when.
            </p>
            <Link
              to="/audit-log"
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-accent-strong"
            >
              Open audit log
              <ArrowRight className="size-3" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </aside>
  );
}
