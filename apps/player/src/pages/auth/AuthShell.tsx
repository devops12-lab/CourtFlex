import {
  useId,
  useState,
  type ComponentType,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import { CalendarCheck, Eye, EyeOff, Trophy, Users, Wallet } from "lucide-react";
import { loadPlayerGuides, PageGuide } from "@courtflex/features";
import { cn, OfflineBanner, Wordmark } from "@courtflex/ui";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

export interface AuthAside {
  eyebrow: string;
  title: string;
  intro: string;
  points: Array<{ icon: Icon; title: string; body: string }>;
}

/** What the left side says when a page doesn't bring its own. */
export const defaultAside: AuthAside = {
  eyebrow: "Welcome back",
  title: "Book courts and play more, in one place.",
  intro:
    "Players, court owners and their staff all sign in here. Owners and staff go straight to their venue.",
  points: [
    {
      icon: CalendarCheck,
      title: "Bookings at a glance",
      body: "Your courts, times and booking codes in one list.",
    },
    { icon: Wallet, title: "Pay your way", body: "GCash, Maya, or cash at the front desk." },
    { icon: Trophy, title: "Open play and clubs", body: "Join a session, get in the queue, find your club." },
  ],
};

export const joinAside: AuthAside = {
  eyebrow: "Join CourtFlex",
  title: "Your next game starts with one account.",
  intro: "Free for players. It works at every venue and club on CourtFlex.",
  points: [
    {
      icon: CalendarCheck,
      title: "Book a court in minutes",
      body: "See what's free, pick a time, get a booking code.",
    },
    { icon: Trophy, title: "Join open play", body: "Sign up for a session and the queue does the rest." },
    { icon: Users, title: "Find your club", body: "Join a club and pay your membership in the app." },
  ],
};

/**
 * The frame for sign-in, sign-up and recovery: what CourtFlex is on the left
 * (tablets and up), and the form on a card on the right.
 */
export function AuthShell({
  title,
  intro,
  aside = defaultAside,
  wide,
  cardClassName,
  fill,
  compact,
  below,
  children,
}: {
  title: string;
  intro?: ReactNode;
  aside?: AuthAside;
  /** Longer forms (onboarding) get a wider card. */
  wide?: boolean;
  /** A per-page width override for the card. */
  cardClassName?: string;
  /** A chat-style card that keeps one height while its conversation scrolls. */
  fill?: boolean;
  /** On phones, pulls the card in so a short sign-in screen never needs scrolling. */
  compact?: boolean;
  /** Anything that sits under the card, like the demo accounts. */
  below?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate min-h-dvh overflow-clip">
      <OfflineBanner />
      {/* Subtle court lines behind the auth layout. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute top-20 -left-40 size-[22rem] rounded-full border border-field/20" />
        <span className="absolute -right-44 -bottom-56 size-[32rem] rounded-full border border-line/10" />
      </div>

      <div
        className={cn(
          "mx-auto grid min-h-dvh max-w-6xl items-center gap-12 px-4 pt-[max(2.5rem,calc(env(safe-area-inset-top)+0.5rem))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+0.5rem))] sm:px-8",
          // The installed app draws under the status bar and home indicator. On phones every sign-in page
          // starts at the same height, so "How it works" doesn't move from one to the next.
          "max-sm:pt-[max(0.75rem,calc(env(safe-area-inset-top)+0.25rem))]",
          compact && "max-sm:pb-[max(0.75rem,calc(env(safe-area-inset-bottom)+0.25rem))]",
          wide ? "lg:grid-cols-[4fr_7fr]" : "lg:grid-cols-[5fr_4fr] lg:gap-20",
        )}
      >
        <AsideCopy aside={aside} />

        {/* The guide's button stays at the top, whatever the height of the card below it. */}
        <div
          className={cn(
            "page-enter mx-auto flex w-full max-w-[30rem] min-w-0 flex-col self-stretch lg:mr-0 lg:max-w-none",
            cardClassName,
          )}
        >
          <PageGuide load={loadPlayerGuides} role="guest" />
          <main
            className={cn(
              "mt-auto rounded-[24px] border border-line-faint bg-court-surface px-6 py-8 shadow-[0_20px_50px_-30px_rgb(0_0_0/0.55)] sm:px-8",
              compact && "max-sm:rounded-[20px] max-sm:px-4 max-sm:py-4",
              fill && "flex h-[58rem] flex-col overflow-hidden lg:h-[52rem]",
            )}
          >
            <div className="shrink-0 text-center">
              <Link to="/" aria-label="CourtFlex home" className="inline-block">
                <Wordmark size="lg" className={compact ? "max-sm:hidden" : undefined} />
                {compact && <Wordmark size="md" className="sm:hidden" />}
              </Link>
              <h1
                className={cn(
                  "mt-6 text-[1.85rem] leading-tight font-expanded",
                  compact && "max-sm:mt-2 max-sm:text-[1.65rem]",
                )}
              >
                {title}
              </h1>
              {intro && (
                <div className={cn("mt-2 text-line-dim", compact && "max-sm:mt-1 max-sm:text-sm")}>
                  {intro}
                </div>
              )}
            </div>
            <hr className={cn("my-7 shrink-0 border-line-faint", compact && "max-sm:my-1.5")} />
            {children}
            <p className="mt-8 text-center text-xs text-line-dim">
              By continuing you agree to our{" "}
              <Link
                to="/terms-and-conditions"
                className="font-semibold text-accent underline-offset-4 hover:underline"
              >
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                to="/privacy-policy"
                className="font-semibold text-accent underline-offset-4 hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </main>
          <div className="mb-auto">{below}</div>
        </div>
      </div>
    </div>
  );
}

function AsideCopy({ aside }: { aside: AuthAside }) {
  return (
    <section aria-label="About CourtFlex" className="hidden lg:block">
      <p className="rise text-sm font-bold tracking-[0.2em] text-accent uppercase">{aside.eyebrow}</p>
      <p
        className="rise mt-5 max-w-[13ch] text-5xl leading-[1.04] font-expanded xl:text-6xl"
        style={{ "--rise-delay": "80ms" } as CSSProperties}
      >
        {aside.title}
      </p>
      <p
        className="rise mt-6 max-w-[30rem] text-lg text-line-dim"
        style={{ "--rise-delay": "160ms" } as CSSProperties}
      >
        {aside.intro}
      </p>
      <ul
        className="rise mt-10 flex flex-col gap-6 border-l border-line-faint pl-6"
        style={{ "--rise-delay": "240ms" } as CSSProperties}
      >
        {aside.points.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-4">
            <Icon className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <div>
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm text-line-dim">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A labelled field with a small icon before the label, as on the sign-in card. */
export function AuthField({
  label,
  icon: Icon,
  hint,
  error,
  children,
}: {
  label: string;
  icon: Icon;
  hint?: ReactNode;
  error?: string;
  children: (p: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}) {
  const id = useId();
  const described =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4 text-line-dim" aria-hidden />
        {label}
      </label>
      {children({ id, "aria-describedby": described, "aria-invalid": error ? true : undefined })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-line-dim">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-signal-red">
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  "h-[3.25rem] w-full rounded-2xl border border-line-faint bg-court-deep/70 px-4 text-base text-line placeholder:text-line-dim transition-[border-color,box-shadow] duration-200 focus:border-ball/70 focus:shadow-[0_0_0_4px_rgb(5_150_105/0.12)] focus:outline-none focus-visible:outline-none aria-invalid:border-signal-red";

export function AuthInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...rest} />;
}

/** A password box with an eye to show what was typed. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input type={shown ? "text" : "password"} className={cn(inputClass, "pr-14")} {...props} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-pressed={shown}
        title={shown ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
      >
        {shown ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        <span className="sr-only">{shown ? "Hide what you typed" : "Show what you typed"}</span>
      </button>
    </div>
  );
}

/** Primary submit button on auth forms. */
export const authSubmit = "h-12 w-full rounded-2xl text-base sm:h-13";

/** "New to CourtFlex? Create an account" and "Back to CourtFlex", under the button. */
export function AuthFooter({ prompt, to, action }: { prompt: string; to: string; action: string }) {
  return (
    <div className="mt-3 flex flex-col items-center gap-2 text-center sm:mt-6 sm:gap-3">
      <p className="text-sm text-line-dim sm:text-base">
        {prompt}{" "}
        <Link to={to} className="tap font-semibold text-accent underline-offset-4 hover:underline">
          {action} →
        </Link>
      </p>
      {/* The logo above already goes home, so phones skip this extra row. */}
      <Link to="/" className="tap hidden text-sm text-line-dim hover:text-line sm:inline-flex">
        Back to CourtFlex
      </Link>
    </div>
  );
}
