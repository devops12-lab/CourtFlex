import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ClipboardCheck,
  Clock3,
  Mail,
  MailCheck,
  Rocket,
  ShieldCheck,
  Sparkles,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { OrganizerSignupResult } from "@courtflex/api";
import {
  ApiError,
  useOrganizerApplicationStatus,
  useOrganizerSignup,
  useOrganizerSignupCode,
  useVerifyOrganizerCode,
} from "@courtflex/api";
import { Button, cn, Field, Input, useOnline } from "@courtflex/ui";
import { PageBack } from "../../components/PageBack";
import { GoogleAuthButton, GoogleAuthErrorBanner } from "../auth/GoogleAuthButton";

interface Form {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
  accept_terms: boolean;
}

const fresh: Form = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirm: "",
  accept_terms: false,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+?63|0)9\d{9}$/;

type Errors = Partial<Record<keyof Form | "verification_id", string>>;

function problems(f: Form): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name.";
  if (!EMAIL_RE.test(f.email.trim())) e.email = "Enter a valid email. We reply there.";
  if (!PHONE_RE.test(f.phone.replace(/[\s-]/g, ""))) e.phone = "Use a mobile number like 0917 123 4567.";
  if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password))
    e.password = "Use at least 8 characters with a letter and a number.";
  if (f.confirm !== f.password) e.confirm = "The passwords don't match.";
  if (!f.accept_terms) e.accept_terms = "Agree to the organizer terms to apply.";
  return e;
}

/**
 * Apply to organize. One short form: the account is created when it is sent, but
 * it stays locked until a Super Admin approves the application.
 */
export function OrganizerSignupPage() {
  const [searchParams] = useSearchParams();
  const googlePending = searchParams.get("google_status") === "pending";
  const online = useOnline();
  const signup = useOrganizerSignup();
  const sendCode = useOrganizerSignupCode();
  const verify = useVerifyOrganizerCode();
  const [f, setF] = useState<Form>(fresh);
  const [errors, setErrors] = useState<Errors>({});
  const [code, setCode] = useState("");
  const [done, setDone] = useState<OrganizerSignupResult | null>(null);

  // The code is bound to the address it was sent to, so editing the email drops it.
  const verified = verify.isSuccess && sendCode.data?.email === f.email.trim().toLowerCase();
  const sendErr =
    sendCode.error instanceof ApiError
      ? (sendCode.error.field("email") ?? sendCode.error.field("name") ?? sendCode.error.message)
      : undefined;
  const codeErr =
    verify.error instanceof ApiError ? (verify.error.field("code") ?? verify.error.message) : undefined;

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setF((x) => ({ ...x, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, verification_id: undefined }));
    if (key === "email") {
      sendCode.reset();
      verify.reset();
      setCode("");
    }
  };

  const requestCode = () => {
    const e: Errors = {};
    if (f.name.trim().length < 2) e.name = "Enter your full name.";
    if (!EMAIL_RE.test(f.email.trim())) e.email = "Enter a valid email. The code goes there.";
    setErrors((x) => ({ ...x, name: e.name, email: e.email ?? x.email }));
    if (Object.keys(e).length) return;
    sendCode.mutate({ name: f.name.trim(), email: f.email.trim().toLowerCase() });
  };

  const confirmEmail = () => {
    if (!sendCode.data || code.length !== 6) return;
    verify.mutate({ verification_id: sendCode.data.verification_id, code: code.trim() });
  };

  const submit = () => {
    const e = problems(f);
    if (!verified) e.verification_id = "Confirm your email with the code we sent before applying.";
    setErrors(e);
    if (Object.keys(e).length) return;

    signup.mutate(
      {
        name: f.name.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        password: f.password,
        password_confirmation: f.confirm,
        verification_id: sendCode.data!.verification_id,
        accept_terms: true,
      },
      {
        onSuccess: (result) => {
          setDone(result);
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
        onError: (error) => {
          if (!(error instanceof ApiError) || error.status !== 422) return;
          const mapped: Errors = {};
          for (const field of Object.keys(error.errors)) {
            const message = error.field(field);
            if (message) mapped[field as keyof Errors] = message;
          }
          setErrors(mapped);
        },
      },
    );
  };

  if (done) return <Sent result={done} />;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageBack to="/join">Join CourtFlex</PageBack>

      <header className="app-hero mt-3 overflow-hidden">
        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-7 lg:p-8">
          <div className="max-w-2xl">
            <p className="app-eyebrow">
              <Sparkles className="size-3.5" aria-hidden />
              For organizers
            </p>
            <h1 className="app-page-title mt-3">Run the games, not the admin</h1>
            <div className="app-page-lede">
              Apply for an organizer account and get one place for your club, sessions, dues and
              tournaments. Every organizer is reviewed before the account opens.
            </div>
          </div>

          <ul className="flex flex-wrap gap-2">
            <Fact icon={UsersRound}>Your own club page</Fact>
            <Fact icon={Rocket}>Sessions and tournaments</Fact>
            <Fact icon={ShieldCheck}>Approved by CourtFlex</Fact>
          </ul>
        </div>
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <section className="app-panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-line/10 bg-court-deep/35 px-5 py-4 sm:px-7">
            <div>
              <p className="text-[0.6rem] font-bold tracking-[0.16em] text-line-dim uppercase">
                Your account
              </p>
              <p className="mt-1 text-sm font-semibold text-line">Three minutes, one form</p>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full border border-ball/20 bg-ball/[0.06] px-2.5 py-1 text-[0.65rem] font-semibold text-accent sm:inline-flex">
              <Clock3 className="size-3" aria-hidden />
              Reviewed first
            </span>
          </div>

          <form
            noValidate
            className="flex flex-col gap-5 p-5 sm:p-7"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-ball/12 text-accent">
                <BadgeCheck className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-xl leading-tight font-extrabold tracking-[-0.03em]">First, you</h2>
                <p className="mt-1 text-sm leading-relaxed text-line-dim">
                  This becomes your organizer account. You will add your club details after approval.
                </p>
              </div>
            </div>

            {googlePending && (
              <div
                role="status"
                className="rounded-2xl border border-field/40 bg-field/10 p-4 text-sm text-line"
              >
                <p className="font-semibold text-success">Google organizer application received</p>
                <p className="mt-1 text-line-dim">
                  Your organizer account is pending Admin approval. You will be able to sign in as soon as it
                  is approved.
                </p>
              </div>
            )}

            <GoogleAuthErrorBanner />
            <GoogleAuthButton
              role="organizer"
              intent="register"
              label="Apply as Organizer with Google"
              dividerLabel="Or apply with email"
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" error={errors.name} className="sm:col-span-2">
                {(p) => (
                  <Input
                    {...p}
                    value={f.name}
                    onChange={(e) => set("name", e.target.value)}
                    autoComplete="name"
                    placeholder="Liza Fernandez"
                  />
                )}
              </Field>
              <Field
                label="Email"
                hint="Your sign-in. We send a code here to confirm it."
                error={errors.email ?? sendErr}
              >
                {(p) => (
                  <Input
                    {...p}
                    type="email"
                    inputMode="email"
                    value={f.email}
                    onChange={(e) => set("email", e.target.value)}
                    autoComplete="email"
                    placeholder="you@email.com"
                  />
                )}
              </Field>
              <Field label="Mobile number" error={errors.phone}>
                {(p) => (
                  <Input
                    {...p}
                    type="tel"
                    inputMode="tel"
                    value={f.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    autoComplete="tel"
                    placeholder="0917 123 4567"
                  />
                )}
              </Field>
              <Field
                label="Password"
                error={errors.password}
                hint="At least 8 characters, with a letter and a number."
              >
                {(p) => (
                  <Input
                    {...p}
                    type="password"
                    value={f.password}
                    onChange={(e) => set("password", e.target.value)}
                    autoComplete="new-password"
                    placeholder="••••••••"
                  />
                )}
              </Field>
              <Field label="Confirm password" error={errors.confirm}>
                {(p) => (
                  <Input
                    {...p}
                    type="password"
                    value={f.confirm}
                    onChange={(e) => set("confirm", e.target.value)}
                    autoComplete="new-password"
                    placeholder="••••••••"
                  />
                )}
              </Field>
            </div>

            <div className="rounded-2xl border border-line/15 bg-court-deep/25 p-4">
              {verified ? (
                <p className="flex items-center gap-2 text-sm font-semibold text-success">
                  <MailCheck className="size-4 shrink-0" aria-hidden />
                  Email confirmed: {sendCode.data?.email}
                </p>
              ) : sendCode.data ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <Field
                    label={`Code sent to ${sendCode.data.email}`}
                    error={codeErr ?? errors.verification_id}
                    className="flex-1"
                  >
                    {(p) => (
                      <Input
                        {...p}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        className="font-condensed tracking-[0.4em]"
                        value={code}
                        onChange={(e) => {
                          setCode(e.target.value.replace(/\D/g, ""));
                          if (verify.error) verify.reset();
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter") return;
                          // Enter confirms the code; it never sends the application.
                          e.preventDefault();
                          confirmEmail();
                        }}
                      />
                    )}
                  </Field>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      loading={verify.isPending}
                      disabled={code.length !== 6}
                      onClick={confirmEmail}
                    >
                      Confirm email
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      loading={sendCode.isPending}
                      disabled={!online}
                      onClick={requestCode}
                    >
                      Resend
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm">
                    <span className="font-semibold">Confirm your email.</span>{" "}
                    <span className="text-line-dim">
                      We send a 6-digit code to it, so only a real person can apply.
                    </span>
                  </p>
                  <Button
                    type="button"
                    loading={sendCode.isPending}
                    disabled={!online}
                    onClick={requestCode}
                    className="shrink-0"
                  >
                    Send code
                  </Button>
                </div>
              )}
              {!verified && sendCode.data && errors.verification_id && (
                <p className="mt-2 text-sm text-signal-red">{errors.verification_id}</p>
              )}
            </div>

            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors",
                f.accept_terms
                  ? "border-field/40 bg-field/8"
                  : errors.accept_terms
                    ? "border-signal-red/50 bg-signal-red/5"
                    : "border-line/15 bg-court-deep/25 hover:border-line/30",
              )}
            >
              <input
                type="checkbox"
                checked={f.accept_terms}
                onChange={(e) => set("accept_terms", e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-ball,#fcbf0e)]"
              />
              <span className="text-sm leading-relaxed text-line/90">
                I agree to the CourtFlex organizer terms: honest listings, fair play and the rules of the
                venues we use.
                {errors.accept_terms && (
                  <span className="mt-1 block text-signal-red">{errors.accept_terms}</span>
                )}
              </span>
            </label>

            {signup.error && !(signup.error instanceof ApiError && signup.error.status === 422) && (
              <p
                role="alert"
                className="rounded-2xl border border-signal-red/40 bg-signal-red/10 px-4 py-3 text-sm text-signal-red"
              >
                {signup.error.message}
              </p>
            )}

            <div className="flex flex-col gap-2 border-t border-line/10 pt-5 sm:flex-row-reverse sm:items-center sm:justify-between">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={signup.isPending}
                disabled={!online || !verified}
                className="w-full sm:w-auto"
              >
                Send my application
                <Rocket className="size-4" aria-hidden />
              </Button>
              <p className="text-center text-xs leading-relaxed text-line-dim sm:text-left">
                {verified ? "It opens only after we approve it." : "Confirm your email above first."}
              </p>
            </div>
          </form>
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <section aria-labelledby="check-h" className="app-panel p-4 sm:p-5">
            <h2 id="check-h" className="text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
              What we check
            </h2>
            <ul className="mt-3 flex flex-col gap-3">
              {[
                ["You're a real organizer", "A person who runs games, not a duplicate account."],
                ["One account per person", "Your email is your sign-in and where we reply."],
                ["Fair play", "Honest sessions, honest fees and venue rules."],
              ].map(([title, body]) => (
                <li key={title} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="after-h" className="app-card p-4 sm:p-5">
            <h2 id="after-h" className="text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
              After you send it
            </h2>
            <ol className="mt-3 flex flex-col gap-3">
              {[
                [Clock3, "We review it", "Usually within one working day."],
                [Mail, "You get an email", "Approved or declined with a reason."],
                [Rocket, "Sign in and start", "Set up your club and first session."],
              ].map(([Icon, title, body], i) => {
                const ItemIcon = Icon as LucideIcon;
                return (
                  <li key={title as string} className="flex gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/40 text-[0.65rem] font-bold text-line-dim tabular-nums">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold">
                        <ItemIcon className="size-3.5 text-accent" aria-hidden />
                        {title as string}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{body as string}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <p className="px-1 text-xs leading-relaxed text-line-dim">
            Already approved?{" "}
            <Link to="/login" className="font-semibold text-accent underline underline-offset-4">
              Sign in to your organizer account
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-deep/40 px-3 py-1.5 text-xs font-semibold text-line-dim">
      <Icon className="size-3.5 shrink-0 text-accent" aria-hidden />
      {children}
    </li>
  );
}

/** The receipt after sending: pending, what happens next, and a status check. */
function Sent({ result }: { result: OrganizerSignupResult }) {
  const [email, setEmail] = useState(result.email);
  const status = useOrganizerApplicationStatus(email.trim() || undefined);
  const current = status.data?.status ?? null;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageBack to="/join">Join CourtFlex</PageBack>

      <section className="app-hero mt-3 overflow-hidden">
        <div className="relative z-10 p-5 sm:p-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-field/30 bg-field/10 px-3 py-1.5 text-[0.65rem] font-bold tracking-[0.14em] text-success uppercase">
            <Clock3 className="size-3.5" aria-hidden />
            Waiting for review
          </span>
          <h1 className="mt-4 text-3xl leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-4xl">
            Your application is in
          </h1>
          <p className="mt-3 max-w-[46ch] text-line-dim">
            Thanks, {result.name.split(" ")[0]}. An Admin reviews every organizer application before the
            account opens. We sent a confirmation to{" "}
            <span className="font-semibold text-line">{result.email}</span>.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line/15 bg-court-deep/40 px-3 py-1.5 text-xs font-semibold text-line-dim">
            <ClipboardCheck className="size-3.5 text-accent" aria-hidden />
            Reference {result.application_id.padStart(6, "0")}
          </p>
        </div>
      </section>

      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="app-panel p-5 sm:p-6">
          <h2 className="text-lg font-extrabold tracking-[-0.02em]">What happens next</h2>
          <ol className="mt-4 flex flex-col gap-4">
            {[
              ["We review your application", "Usually within one working day. Nothing else to do right now."],
              ["You get an email", "Approved, or declined with a clear reason you can act on."],
              ["Sign in and set up", "Start your club, host a session and invite your players."],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/40 text-[0.65rem] font-bold text-line-dim tabular-nums">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Link
              to="/login"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink transition hover:bg-ball-bright"
            >
              Go to sign in
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              to="/join"
              className="inline-flex h-11 items-center justify-center rounded-full border border-field/60 px-5 text-sm font-semibold text-line transition hover:bg-field/10"
            >
              Back to Join CourtFlex
            </Link>
          </div>
        </section>

        <aside className="app-card h-fit p-4 sm:p-5">
          <h2 className="text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
            Check your status
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-line-dim">
            Come back any time. Enter the email you applied with.
          </p>
          <Field label="Email">
            {(p) => (
              <Input
                {...p}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@email.com"
              />
            )}
          </Field>
          <div aria-live="polite" className="mt-3">
            {status.isFetching && <p className="text-sm text-line-dim">Checking…</p>}
            {!status.isFetching && current === null && status.isSuccess && (
              <p className="text-sm text-line-dim">No application with that email yet.</p>
            )}
            {current === "pending" && (
              <p className="flex items-center gap-2 rounded-xl border border-ball/25 bg-ball/8 px-3 py-2 text-sm font-semibold text-accent">
                <Clock3 className="size-4 shrink-0" aria-hidden />
                Still in review
              </p>
            )}
            {current === "approved" && (
              <div className="rounded-xl border border-field/30 bg-field/10 px-3 py-2">
                <p className="flex items-center gap-2 text-sm font-semibold text-success">
                  <BadgeCheck className="size-4 shrink-0" aria-hidden />
                  Approved: sign in now
                </p>
                <Link
                  to="/login"
                  className="mt-1 inline-flex text-xs font-semibold text-accent underline underline-offset-4"
                >
                  Open the sign-in page
                </Link>
              </div>
            )}
            {current === "rejected" && (
              <div className="rounded-xl border border-signal-red/30 bg-signal-red/8 px-3 py-2 text-sm">
                <p className="font-semibold text-signal-red">Not approved</p>
                <p className="mt-1 text-xs leading-relaxed text-line-dim">
                  {status.data?.review_note ?? "Apply again any time with more detail."}
                </p>
              </div>
            )}
            {status.isError && (
              <p className="text-sm text-signal-red">
                {status.error instanceof ApiError ? status.error.message : "Couldn't check just now."}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
