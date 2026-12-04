import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CircleCheck,
  Rocket,
  ShieldCheck,
  Trophy,
  UsersRound,
} from "lucide-react";
import { useMe, usePlatformSettings } from "@courtflex/api";
import { cn } from "@courtflex/ui";

// Owners and staff sign in on the shared page, then go on to the owner portal.
const OWNER_SIGN_IN = "/login?next=%2Fowner%2F";

const press =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 font-semibold transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.97]";

/**
 * Join: pick a path. Players make a free account; court owners list their venue.
 * One account works for both, so someone who plays and runs a venue can do both.
 */
export function JoinPage() {
  const me = useMe();
  const signedIn = !!me.data;
  const { settings } = usePlatformSettings();

  return (
    <div className="mx-auto w-full max-w-6xl py-6 sm:py-10">
      <header className="rise text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-ball/40 bg-ball/10 px-4 py-1.5 text-xs font-bold tracking-[0.16em] text-accent uppercase">
          <span aria-hidden className="size-1.5 rounded-full bg-ball" />
          Join the CourtFlex community
        </p>
        <h1 className="mx-auto mt-5 max-w-[20ch] text-4xl leading-[1.05] font-expanded sm:max-w-none sm:text-6xl">
          <span className="sm:block">Built for Players.</span>{" "}
          <span className="sm:block">Designed for Court Owners.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-[42rem] text-lg text-line-dim">
          Book a court, manage your facility, or run the games for your own crew. CourtFlex makes it easy to
          find your place, connect with players, and get in the game.
        </p>
      </header>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <PathCard
          icon={Building2}
          eyebrow="For venues"
          title="I manage a court"
          body="List your venue, take bookings and walk-ins, and run open play from one place."
          points={[
            "Players find and book your courts online",
            "Pay at the court, GCash or Maya, checked by your staff",
            `${settings.trial_days}-day free trial for each venue`,
          ]}
          action={
            <Link
              to="/join/owner"
              className={cn(press, "border border-field/60 text-line hover:border-field hover:bg-field/10")}
            >
              Get started as an owner
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
          note={
            <>
              Already run a venue here?{" "}
              <Link
                to={OWNER_SIGN_IN}
                className="font-semibold text-line underline underline-offset-4 hover:text-accent"
              >
                Owner sign in
              </Link>
            </>
          }
        />
        <PathCard
          featured
          icon={Trophy}
          eyebrow="For players"
          title="I'm here to play"
          body="Find courts and games near you, book in a few taps, and join open play and clubs."
          points={[
            "Book courts at venues across the Philippines",
            "Join open play sessions and get in the queue",
            "Join clubs and play with your people",
          ]}
          action={
            signedIn ? (
              <Link
                to="/home"
                className={cn(
                  press,
                  "bg-ball text-ball-ink hover:bg-ball-bright hover:shadow-[0_12px_34px_-10px_rgb(252_191_14/0.6)]",
                )}
              >
                You're signed in: go to your home
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : (
              <Link
                to="/register"
                className={cn(
                  press,
                  "bg-ball text-ball-ink hover:bg-ball-bright hover:shadow-[0_12px_34px_-10px_rgb(252_191_14/0.6)]",
                )}
              >
                Create a free account
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )
          }
          note="Free for players. No app to install."
        />
      </div>

      <section
        aria-labelledby="organizers-h"
        className="rise mt-5 overflow-hidden rounded-[28px] border border-field/30 bg-linear-to-br from-field/12 via-court-surface to-court-surface"
        style={{ "--rise-delay": "240ms" } as CSSProperties}
      >
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-success uppercase">
              <UsersRound className="size-3.5" aria-hidden />
              For organizers
            </p>
            <h2
              id="organizers-h"
              className="mt-2 text-3xl leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-4xl"
            >
              I run the games
            </h2>
            <p className="mt-2 max-w-[46ch] text-line-dim">
              Turn your weekend crew into a proper club: a page players can find, sign-ups, dues, sessions and
              tournaments, without spreadsheets or group chats.
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {["Your own club page", "Sessions and tournaments", "Dues in GCash or Maya"].map((point) => (
                <li key={point} className="flex items-center gap-2 text-sm">
                  <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-line/12 bg-court-deep/40 p-4 sm:p-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden />
              Reviewed before it opens
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-line-dim">
              Apply in about three minutes. A Super Admin reads every application, then your account opens and
              you can sign in.
            </p>
            <Link
              to="/join/organizer"
              className={cn(press, "mt-4 bg-ball text-ball-ink hover:bg-ball-bright")}
            >
              <Rocket className="size-4" aria-hidden />
              Apply to organize
            </Link>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-line-dim">
              <CalendarCheck className="size-3.5 shrink-0" aria-hidden />
              Have an organizer account?{" "}
              <Link to="/login" className="font-semibold text-line underline underline-offset-4 hover:text-accent">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </section>

      {!signedIn && (
        <p className="mt-8 text-center text-line-dim">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-accent underline underline-offset-4">
            Sign in to your account
          </Link>
        </p>
      )}
      <p className="mt-3 text-center text-sm text-line-dim">
        <CalendarCheck className="mr-1.5 inline size-4 align-[-3px] text-success" aria-hidden />
        Just want to book once?{" "}
        <Link to="/courts" className="font-semibold text-line underline underline-offset-4 hover:text-accent">
          Book as a guest
        </Link>{" "}
        at venues that allow it.
      </p>
    </div>
  );
}

function PathCard({
  icon: Icon,
  eyebrow,
  title,
  body,
  points,
  action,
  note,
  featured,
}: {
  icon: typeof Trophy;
  eyebrow: string;
  title: string;
  body: string;
  points: string[];
  action: ReactNode;
  note: ReactNode;
  featured?: boolean;
}) {
  return (
    <section
      aria-labelledby={`${eyebrow.toLowerCase().replace(/\W+/g, "-")}-h`}
      className={cn(
        "rise relative flex flex-col overflow-hidden rounded-[28px] border p-6 sm:p-8",
        // Most people are here to play: on phones the player path comes first.
        featured && "max-md:order-first",
        featured
          ? "border-ball/50 bg-court-surface shadow-[0_40px_90px_-40px_rgb(252_191_14/0.35)]"
          : "border-line-faint bg-court-surface/70",
      )}
      style={{ "--rise-delay": featured ? "160ms" : "80ms" } as CSSProperties}
    >
      <span
        className={cn(
          "grid size-12 place-items-center rounded-2xl",
          featured ? "bg-ball text-ball-ink" : "bg-field/15 text-success",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <p
        className={cn(
          "mt-5 text-xs font-bold tracking-[0.16em] uppercase",
          featured ? "text-accent" : "text-success",
        )}
      >
        {eyebrow}
      </p>
      <h2
        id={`${eyebrow.toLowerCase().replace(/\W+/g, "-")}-h`}
        className="mt-1 text-3xl font-extrabold tracking-[-0.03em]"
      >
        {title}
      </h2>
      <p className="mt-2 text-line-dim">{body}</p>
      <ul className="mt-5 flex flex-col gap-2.5">
        {points.map((p) => (
          <li key={p} className="flex gap-2.5 text-sm">
            <CircleCheck
              className={cn("mt-0.5 size-4 shrink-0", featured ? "text-accent" : "text-success")}
              aria-hidden
            />
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-7">
        {action}
        <p className="mt-3 text-center text-xs text-line-dim">{note}</p>
      </div>
    </section>
  );
}
