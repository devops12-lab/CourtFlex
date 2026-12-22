import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import {
  ApiError,
  type UserGender,
  useCheckRegistrationEmail,
  useCompleteRegistration,
  useMe,
  useResendRegistrationCode,
  useStartRegistration,
  useVerifyRegistrationCode,
} from "@courtflex/api";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button, cn, useOnline } from "@courtflex/ui";
import { AuthField, AuthInput, AuthShell, PasswordInput, authSubmit, joinAside } from "./AuthShell";
import { GoogleAuthButton, GoogleAuthErrorBanner } from "./GoogleAuthButton";

type Step = "details" | "verify" | "review" | "success";

const emailLooksValid = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
/** Keep post-registration sign-in on this site, never another address. */
const safeNext = (next: string | null) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;

function firstError(error: unknown, field: string) {
  return error instanceof ApiError ? (error.field(field) ?? error.message) : undefined;
}

function messageFor(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "CourtFlex couldn't finish that step. Check your connection and try again.";
}

/** The account is only created once the emailed code is confirmed. */
export function RegisterPage() {
  const me = useMe();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const online = useOnline();
  const checkEmail = useCheckRegistrationEmail();
  const startRegistration = useStartRegistration();
  const verifyCode = useVerifyRegistrationCode();
  const resendCode = useResendRegistrationCode();
  const completeRegistration = useCompleteRegistration();

  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<UserGender | "">("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [code, setCode] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [registrationToken, setRegistrationToken] = useState("");
  const [verificationRequired, setVerificationRequired] = useState<boolean | null>(null);
  const [codeWasSent, setCodeWasSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [confirmationError, setConfirmationError] = useState<string>();
  const [genderError, setGenderError] = useState<string>();
  const [codeError, setCodeError] = useState<string>();
  const [termsError, setTermsError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [resendNotice, setResendNotice] = useState<string>();
  const [resendIn, setResendIn] = useState(0);

  const stepHeading = useRef<HTMLHeadingElement>(null);
  const firstName = name.trim().split(/\s+/)[0] || "there";
  const passwordReady = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const passwordMismatch = confirmation.length > 0 && password !== confirmation;

  const labels =
    verificationRequired === false
      ? ["Your details", "Finish up"]
      : ["Your details", "Verify email", "Finish up"];
  const current = step === "details" ? 0 : step === "verify" ? 1 : labels.length - 1;

  // Each step starts at the top of the card, so the title and progress stay in
  // view on phones. The heading still takes focus for screen readers.
  useEffect(() => {
    if (step !== "details") stepHeading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  if (me.data) return <Navigate to={next ?? "/home"} replace />;

  const submitDetails = async (event: FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, " ");
    const cleanEmail = email.trim().toLowerCase();

    setNameError(cleanName.length < 2 ? "Enter your full name as other players should see it." : undefined);
    setEmailError(emailLooksValid(cleanEmail) ? undefined : "That doesn't look like a valid email address.");
    setPasswordError(passwordReady ? undefined : "Use at least 8 characters with a letter and a number.");
    setConfirmationError(password === confirmation ? undefined : "The passwords don't match.");
    setGenderError(gender ? undefined : "Choose male or female.");

    if (
      cleanName.length < 2 ||
      !emailLooksValid(cleanEmail) ||
      !passwordReady ||
      password !== confirmation ||
      !gender
    ) {
      return;
    }

    setBusy(true);
    setFormError(undefined);
    try {
      const availability = await checkEmail.mutateAsync({ email: cleanEmail });

      if (!availability.available) {
        setEmailError("An account already uses this email. Sign in instead, or use another one.");
        setBusy(false);
        return;
      }

      const result = await startRegistration.mutateAsync({
        name: cleanName,
        email: cleanEmail,
        phone: "",
        gender,
        password,
        password_confirmation: confirmation,
      });

      setName(cleanName);
      setEmail(cleanEmail);
      setRegistrationToken(result.registration_token);
      setPassword("");
      setConfirmation("");
      setVerificationRequired(result.verification_required);

      if (result.verification_required) {
        setCode("");
        setCodeWasSent(true);
        setResendIn(result.resend_after_seconds);
        setStep("verify");
      } else {
        setStep("review");
      }
    } catch (error) {
      const emailProblem = firstError(error, "email");
      const passwordProblem = firstError(error, "password");

      if (emailProblem) {
        setEmailError(emailProblem);
      } else if (passwordProblem) {
        setPasswordError(passwordProblem);
      } else {
        setFormError(messageFor(error));
      }
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    setCodeError(undefined);

    if (code.length !== 6) {
      setCodeError("Enter the six-digit code from your email.");
      return;
    }

    setBusy(true);
    setFormError(undefined);

    try {
      await verifyCode.mutateAsync({ registration_token: registrationToken, code });
      setStep("review");
    } catch (error) {
      setCodeError(firstError(error, "code") ?? messageFor(error));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setCodeError(undefined);
    setResendNotice(undefined);
    setBusy(true);

    try {
      const result = await resendCode.mutateAsync({ registration_token: registrationToken });
      setCode("");
      setResendIn(result.resend_after_seconds || 60);
      setResendNotice("A new code is on its way. It may take a minute to arrive.");
    } catch (error) {
      setCodeError(messageFor(error));
    } finally {
      setBusy(false);
    }
  };

  const submitAccount = async (event: FormEvent) => {
    event.preventDefault();
    setTermsError(undefined);

    if (!acceptedTerms) {
      setTermsError("Accept the terms to create your account.");
      return;
    }

    setBusy(true);
    setFormError(undefined);

    try {
      await completeRegistration.mutateAsync({
        registration_token: registrationToken,
        accept_terms: true,
      });
      setStep("success");
    } catch (error) {
      setTermsError(
        firstError(error, "registration_token") ?? firstError(error, "accept_terms") ?? messageFor(error),
      );
    } finally {
      setBusy(false);
    }
  };

  if (step === "success") {
    return (
      <AuthShell
        wide
        cardClassName="lg:max-w-[34rem]"
        aside={joinAside}
        title="Welcome to CourtFlex"
        intro="Your account is ready for your next game."
      >
        <div className="relative isolate overflow-hidden rounded-3xl border border-field/25 bg-court-deep/45 px-5 py-8 text-center">
          <div className="register-confetti" aria-hidden>
            {Array.from({ length: 28 }, (_, index) => (
              <span
                key={index}
                style={{
                  left: `${(index * 37) % 100}%`,
                  backgroundColor: ["#059669", "#0d9488", "#34d399", "#2563eb"][index % 4],
                  animationDelay: `${(index % 9) * 120}ms`,
                  animationDuration: `${2200 + (index % 6) * 180}ms`,
                  ["--cf-drift" as string]: `${(index % 2 === 0 ? 1 : -1) * (18 + (index % 5) * 12)}px`,
                  ["--cf-spin" as string]: `${(index % 2 === 0 ? 1 : -1) * (220 + (index % 4) * 90)}deg`,
                }}
              />
            ))}
          </div>

          <div className="register-check mx-auto grid size-24 place-items-center rounded-full border border-field/40 bg-field/10">
            <svg viewBox="0 0 52 52" className="size-14 text-success" aria-hidden>
              <circle
                className="register-check-ring"
                cx="26"
                cy="26"
                r="23"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <path
                className="register-check-mark"
                d="M15 27.5l7.2 7.2L38 19"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="mt-6 text-xs font-bold tracking-[0.2em] text-success uppercase">
            Registration complete
          </p>
          <h2
            ref={stepHeading}
            tabIndex={-1}
            className="mt-2 text-2xl leading-tight font-expanded focus:outline-none sm:text-3xl"
          >
            Account created
          </h2>
          <p className="mt-4 text-lg">
            Welcome to CourtFlex, <strong className="text-accent">{firstName}</strong>.
          </p>
          <p className="mx-auto mt-2 max-w-sm text-line-dim">
            You're all set. You can now sign in to your account with this email:
          </p>
          <p className="mx-auto mt-1 max-w-full text-sm font-semibold break-all text-line">{email}</p>

          <Link
            to={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ball px-5 font-semibold text-ball-ink transition-[background-color,box-shadow,transform] duration-200 hover:bg-ball-bright hover:shadow-[0_14px_36px_-12px_rgb(5_150_105/0.6)] active:scale-[0.98]"
          >
            Sign in
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <p className="mt-4 text-sm text-line-dim">Use the email and password you just created.</p>
        </div>
      </AuthShell>
    );
  }

  const intro =
    step === "details"
      ? "One account for courts, open play and your clubs."
      : step === "verify"
        ? "Enter the code we emailed you to confirm it's you."
        : "Check everything over, then create your account.";

  return (
    <AuthShell
      wide
      cardClassName="lg:max-w-[36rem]"
      aside={joinAside}
      title="Create your account"
      intro={intro}
    >
      <div className="flex flex-col gap-6">
        {/* Phones get a progress bar; the full rail needs the width. */}
        <div className="sm:hidden">
          <div className="flex items-baseline justify-between gap-2 text-xs font-semibold">
            <span className="text-line">{labels[current]}</span>
            <span className="text-line-dim tabular-nums">
              Step {current + 1} of {labels.length}
            </span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-court-deep/70">
            <div
              className="h-full rounded-full bg-ball transition-[width] duration-300"
              style={{ width: `${((current + 1) / labels.length) * 100}%` }}
            />
          </div>
        </div>

        <ol aria-label="Registration steps" className="hidden items-center gap-3 sm:flex">
          {labels.map((label, index) => {
            const done = index < current;
            const active = index === current;
            return (
              <li key={label} className="flex min-w-0 flex-1 items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold tabular-nums",
                    done && "border-field/40 bg-field/15 text-success",
                    active && "border-ball bg-ball text-ball-ink",
                    !done && !active && "border-line-faint bg-court-deep/60 text-line-dim",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : index + 1}
                </span>
                <span
                  className={cn(
                    "hidden truncate text-xs font-semibold sm:inline",
                    active ? "text-line" : "text-line-dim",
                    done && "text-success",
                  )}
                >
                  {label}
                </span>
                {index < labels.length - 1 && (
                  <span aria-hidden className="hidden h-px flex-1 bg-line-faint sm:block" />
                )}
              </li>
            );
          })}
        </ol>

        {step === "details" && (
          <form noValidate onSubmit={submitDetails} className="flex flex-col gap-5">
            <GoogleAuthErrorBanner />
            <GoogleAuthButton
              role="player"
              intent="register"
              label="Register as Player with Google"
              dividerLabel="Or register with email"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <AuthField label="Full name" icon={UserRound} error={nameError}>
                {(p) => (
                  <AuthInput
                    {...p}
                    type="text"
                    autoComplete="name"
                    placeholder="Juan Dela Cruz"
                    value={name}
                    disabled={busy}
                    onChange={(event) => {
                      setName(event.target.value);
                      setNameError(undefined);
                    }}
                  />
                )}
              </AuthField>

              <AuthField
                label="Email address"
                icon={Mail}
                error={emailError}
                hint="For booking confirmations and sign-in."
              >
                {(p) => (
                  <AuthInput
                    {...p}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    disabled={busy}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setEmailError(undefined);
                    }}
                  />
                )}
              </AuthField>

              <div className="sm:col-span-2">
                <AuthField
                  label="Gender"
                  icon={UserRound}
                  hint="Sets your default avatar. You can change it later."
                  error={genderError}
                >
                  {(p) => (
                    <select
                      {...p}
                      value={gender}
                      disabled={busy}
                      onChange={(event) => {
                        setGender(event.target.value as UserGender | "");
                        setGenderError(undefined);
                      }}
                      className="h-12 w-full rounded-xl border border-line/16 bg-court-deep/75 px-3.5 text-sm text-line transition focus:border-ball/60 focus:ring-2 focus:ring-ball/20 focus:outline-none disabled:opacity-50"
                    >
                      <option value="" disabled>
                        Choose male or female
                      </option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  )}
                </AuthField>
              </div>

              <AuthField
                label="Password"
                icon={LockKeyhole}
                error={passwordError}
                hint="At least 8 characters, with a letter and a number."
              >
                {(p) => (
                  <PasswordInput
                    {...p}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={password}
                    disabled={busy}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setPasswordError(undefined);
                    }}
                  />
                )}
              </AuthField>

              <AuthField label="Confirm password" icon={ShieldCheck} error={confirmationError}>
                {(p) => (
                  <PasswordInput
                    {...p}
                    autoComplete="new-password"
                    placeholder="Type it again"
                    value={confirmation}
                    disabled={busy}
                    onChange={(event) => {
                      setConfirmation(event.target.value);
                      setConfirmationError(undefined);
                    }}
                  />
                )}
              </AuthField>
            </div>

            {passwordMismatch && !confirmationError && (
              <p className="-mt-3 flex items-center gap-1.5 text-sm text-signal-red">
                <Check className="size-4 rotate-45" aria-hidden />
                The passwords don't match yet.
              </p>
            )}

            <FormAlert message={formError} />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className={authSubmit}
              loading={busy}
              disabled={!online}
            >
              Continue
              <ArrowRight className="size-4" aria-hidden />
            </Button>

            <p className="text-center text-sm text-line-dim">
              Already have an account?{" "}
              <Link to="/login" className="tap font-semibold text-accent underline-offset-4 hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        )}

        {step === "verify" && (
          <form noValidate onSubmit={submitCode} className="flex flex-col gap-5">
            <div>
              <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">
                Check your inbox
              </h2>
              <p className="mt-1 text-sm text-line-dim">Six digits, sent to:</p>
              <p className="mt-0.5 text-sm font-semibold break-all text-line">{email}</p>
              <p className="mt-1 text-sm text-line-dim">It expires in 15 minutes.</p>
            </div>

            <AuthField label="Verification code" icon={ShieldCheck} error={codeError}>
              {(p) => (
                <AuthInput
                  {...p}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  disabled={busy}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, ""));
                    setCodeError(undefined);
                  }}
                  className="h-[3.9rem] text-center text-3xl font-condensed tracking-[0.3em] placeholder:text-line-dim/35"
                />
              )}
            </AuthField>

            <FormAlert message={formError} />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className={authSubmit}
              loading={busy}
              disabled={!online || code.length !== 6}
            >
              Verify my email
              <ArrowRight className="size-4" aria-hidden />
            </Button>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <button
                type="button"
                onClick={resend}
                disabled={busy || resendIn > 0}
                className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-accent underline-offset-4 hover:underline disabled:text-line-dim disabled:no-underline"
              >
                <RefreshCw className="size-3.5" aria-hidden />
                {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("details");
                  setCode("");
                  setCodeError(undefined);
                  setResendNotice(undefined);
                }}
                className="tap self-start text-sm text-line-dim hover:text-line"
              >
                Use a different email
              </button>
            </div>
            {resendNotice && <p className="text-sm text-success">{resendNotice}</p>}
            {codeWasSent && (
              <p className="text-xs text-line-dim">Can't find it? Check your spam folder too.</p>
            )}
          </form>
        )}

        {step === "review" && (
          <form noValidate onSubmit={submitAccount} className="flex flex-col gap-5">
            <div>
              <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">
                Ready when you are
              </h2>
              <p className="mt-1 text-sm text-line-dim">Here's what we'll use for your account.</p>
            </div>

            <dl className="rounded-2xl border border-line-faint bg-court-deep/50 p-4">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-xs font-semibold tracking-wide text-line-dim uppercase">Name</dt>
                <dd className="min-w-0 text-right text-sm font-semibold break-words">{name}</dd>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4">
                <dt className="text-xs font-semibold tracking-wide text-line-dim uppercase">Gender</dt>
                <dd className="text-sm font-semibold capitalize">{gender}</dd>
              </div>
              {/* The address gets its own line on phones so it is never cut off. */}
              <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <dt className="text-xs font-semibold tracking-wide text-line-dim uppercase">Email</dt>
                <dd className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                  <span className="break-all">{email}</span>
                  {verificationRequired && (
                    <Check className="size-4 shrink-0 text-success" aria-label="Email verified" />
                  )}
                </dd>
              </div>
            </dl>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-line-dim">
              <input
                type="checkbox"
                checked={acceptedTerms}
                disabled={busy}
                onChange={(event) => {
                  setAcceptedTerms(event.target.checked);
                  setTermsError(undefined);
                }}
                className="size-4 shrink-0 accent-[var(--color-ball)]"
              />
              <span>I agree to the CourtFlex terms of service and privacy policy.</span>
            </label>
            {termsError && <p className="text-sm text-signal-red">{termsError}</p>}

            <FormAlert message={formError} />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className={authSubmit}
              loading={busy}
              disabled={!online || !acceptedTerms}
            >
              Create my account
              <ArrowRight className="size-4" aria-hidden />
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep(verificationRequired ? "verify" : "details")}
                className="tap inline-flex items-center gap-1.5 text-sm text-line-dim hover:text-line"
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                Back
              </button>
              <p className="text-xs text-line-dim">You'll sign in after this step.</p>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}

function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-signal-red/35 bg-signal-red/10 px-3 py-2.5 text-sm text-signal-red"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">{message}</span>
    </p>
  );
}
