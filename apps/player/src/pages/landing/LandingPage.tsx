import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, NavLink, useLocation } from "react-router";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  CircleCheck,
  MapPin,
  MapPinned,
  Menu,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Trophy,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useMe, usePlatformSettings, useSessions } from "@courtflex/api";
import { LANDING_FAQS, SessionGrid } from "@courtflex/features";
import {
  cn,
  OfflineBanner,
  PageLoader,
  Reveal,
  Sheet,
  ThemeToggle,
  useScrolled,
  Wordmark,
} from "@courtflex/ui";
import {
  canOfferInstallDialog,
  hideInstallAlert,
  installGuide,
  isStandalone,
  useInstallApp,
  waitForInstallPrompt,
} from "../../app/install";
import { HeroBoard } from "./HeroBoard";

// Owners and staff sign in on the same page as players, then go to the owner portal.
const OWNER_SIGN_IN = "/login?next=%2Fowner%2F";

// Sections of the landing page. From other pages these open the landing page at that section.
const nav = [
  { to: "/#how", label: "How it works" },
  { to: "/sessions", label: "Open play" },
  { to: "/tournaments", label: "Tournaments" },
  { to: "/rankings", label: "Rankings" },
  { to: "/#owners", label: "For court owners" },
];

// Buttons respond to the hand: a soft glow on hover, a small press on click.
const press =
  "transition-[background-color,border-color,box-shadow,transform] duration-200 ease-out active:scale-[0.97]";
const gold = cn(
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ball px-6 font-bold text-ball-ink shadow-[0_12px_32px_-14px_rgb(5_150_105/0.7)] hover:bg-ball-bright hover:shadow-[0_16px_38px_-14px_rgb(5_150_105/0.8)]",
  press,
);
const outline = cn(
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/35 px-6 font-semibold text-line hover:border-line/40 hover:bg-court-raised/70",
  press,
);
const siteNavItem =
  "rounded-full px-2.5 py-2 text-sm font-semibold whitespace-nowrap text-line-dim transition-colors hover:bg-court-raised/60 hover:text-line";

/** Staggers the hero's first lines. */
const rise = (ms: number) => ({ className: "rise", style: { "--rise-delay": `${ms}ms` } as CSSProperties });

/**
 * The front door for people who aren't signed in. Signed-in players go
 * straight to their home screen.
 */
export function LandingPage() {
  const me = useMe();
  const { hash } = useLocation();

  // Deep links like /#how arrive before the landing sections have mounted. Scroll after the
  // landing content replaces the loader instead of relying on the browser's initial hash jump.
  useEffect(() => {
    if (me.isPending || hash === "") return;
    const id = decodeURIComponent(hash.slice(1));
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hash, me.isPending]);

  // Same look as the splash screen, so the page doesn't flicker while the session loads.
  if (me.isPending) return <PageLoader />;
  // A section link still opens the landing page for signed-in players instead of sending them home.
  if (me.data && hash === "") return <Navigate to="/home" replace />;
  // Installs created before the app started on sign-in still launch at "/":
  // open the app's sign-in screen instead of the website inside the app window.
  if (hash === "" && isStandalone()) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-dvh overflow-clip">
      <OfflineBanner />
      <SiteHeader />
      <main>
        <Hero />
        <HowItWorks />
        <OpenPlay />
        <Reveal>
          <PublicRankings />
        </Reveal>
        <Reveal>
          <Paying />
        </Reveal>
        <Reveal>
          <Owners />
        </Reveal>
        <Reveal>
          <FaqSection />
        </Reveal>
        <Reveal>
          <Closing />
        </Reveal>
      </main>
      <SiteFooter />
    </div>
  );
}

/** The header for visitors: on the landing page and on public pages like court search. */
export function SiteHeader() {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled(8);
  // Organizers and venue accounts browse these public pages while signed in: show their way back
  // instead of "Sign in" and "Join", which made them look logged out.
  const account = me.data
    ? {
        href: me.data.is_organizer ? "/organizer" : "/home",
        label: me.data.is_organizer ? "Organizer" : "Open app",
      }
    : null;
  return (
    <header className="sticky top-0 z-40 px-2 pt-2">
      {/* Scrolling lifts the bar into a floating card, so the hamburger stays in reach. */}
      <div
        className={cn(
          "mx-auto max-w-6xl rounded-2xl border backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300",
          scrolled || open
            ? "border-line/8 bg-court-deep/88 shadow-[0_18px_50px_-30px_rgb(0_0_0/0.95)]"
            : "border-transparent bg-court-deep/45",
        )}
      >
        <div className="flex h-18 items-center gap-5 px-5 sm:px-8">
          <Link to="/" aria-label="CourtFlex home" className="inline-flex min-h-11 shrink-0 items-center">
            <Wordmark size="md" />
          </Link>
          <nav aria-label="Site" className="hidden items-center gap-0 xl:flex">
            <NavLink
              to="/courts"
              className={({ isActive }) =>
                cn(
                  "rounded-full px-2.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-court-raised/60 hover:text-line",
                  isActive ? "text-accent" : "text-line-dim",
                )
              }
            >
              Discover courts
            </NavLink>
            <NavLink
              to="/find-booking"
              className={({ isActive }) =>
                cn(
                  "rounded-full px-2.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-court-raised/60 hover:text-line",
                  isActive ? "text-accent" : "text-line-dim",
                )
              }
            >
              View bookings
            </NavLink>
            {nav.map((n) =>
              n.to.startsWith("/#") ? (
                <a key={n.to} href={n.to} className={siteNavItem}>
                  {n.label}
                </a>
              ) : (
                // Route links light up while their page is open, like Discover courts above.
                <NavLink
                  key={n.to}
                  to={n.to}
                  className={({ isActive }) => cn(siteNavItem, isActive && "text-accent")}
                >
                  {n.label}
                </NavLink>
              ),
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {/* Visitors get the appearance switch too, before they have an account. */}
            <ThemeToggle variant="icon" />
            <Link
              to="/find-booking"
              className="hidden h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap text-line-dim transition-colors hover:bg-court-raised/60 hover:text-line md:inline-flex xl:hidden"
            >
              View bookings
            </Link>
            {account ? (
              <Link
                to={account.href}
                className={cn(
                  "inline-flex h-11 items-center rounded-full bg-ball px-4 text-sm font-bold whitespace-nowrap text-ball-ink hover:bg-ball-bright hover:shadow-[0_10px_30px_-10px_rgb(5_150_105/0.6)] sm:px-5",
                  press,
                )}
              >
                {account.label}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-court-raised/60 sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  to="/join"
                  className={cn(
                    "inline-flex h-11 items-center gap-1 rounded-full bg-ball px-4 text-sm font-bold whitespace-nowrap text-ball-ink hover:bg-ball-bright hover:shadow-[0_10px_30px_-10px_rgb(5_150_105/0.6)] sm:px-5",
                    press,
                  )}
                >
                  Join <span className="hidden sm:inline">CourtFlex</span>
                </Link>
              </>
            )}
            <button
              type="button"
              className="grid size-11 place-items-center rounded-full border border-line/15 bg-court-raised/35 transition-colors hover:bg-court-raised/70 xl:hidden"
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
        {/* Slides open: the row grows from 0 to its natural height. */}
        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-out xl:hidden",
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          inert={!open}
        >
          <nav id="site-menu" aria-label="Site" className="overflow-hidden px-5 sm:px-8">
            <ul className="flex flex-col border-t border-line/10 py-3">
              {[
                { to: "/courts", label: "Discover courts" },
                { to: "/find-booking", label: "View bookings" },
                ...nav.map((n) => ({ to: n.to, label: n.label })),
                account ? { to: account.href, label: account.label } : { to: "/login", label: "Sign in" },
              ].map((n) => (
                <li key={n.to}>
                  {n.to.startsWith("/#") ? (
                    <a
                      href={n.to}
                      onClick={() => setOpen(false)}
                      className="flex h-12 items-center justify-between rounded-xl px-2 font-semibold text-line-dim transition-colors hover:bg-court-raised/50 hover:text-line"
                    >
                      {n.label}
                      <ArrowRight className="size-4 opacity-50" aria-hidden />
                    </a>
                  ) : (
                    <Link
                      to={n.to}
                      onClick={() => setOpen(false)}
                      className="flex h-12 items-center justify-between rounded-xl px-2 font-semibold text-line-dim transition-colors hover:bg-court-raised/50 hover:text-line"
                    >
                      {n.label}
                      <ArrowRight className="size-4 opacity-50" aria-hidden />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const { installed, install } = useInstallApp();
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);
  const guide = guideOpen ? installGuide() : null;

  const handleInstall = async () => {
    hideInstallAlert();
    if (installing) return;
    setInstalling(true);
    try {
      // Most Android/desktop browsers show their own install dialog here.
      let result = await install();
      // Chrome can fire its install event just after the page loads. Wait for it
      // briefly so the tap opens the browser's dialog instead of the steps.
      if (result === "unavailable" && canOfferInstallDialog()) {
        await waitForInstallPrompt();
        result = await install();
      }
      if (result === "unavailable") setGuideOpen(true);
    } catch {
      // The browser can reject a prompt it already consumed; show the manual route.
      setGuideOpen(true);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <section className="relative isolate overflow-hidden">
      {/* Floodlight glow in the logo's green and gold, over a faint court grid. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-48 right-[-12%] size-[44rem] rounded-full bg-[radial-gradient(closest-side,rgb(13_148_136/0.14),transparent)] blur-2xl" />
        <div className="absolute top-44 left-[-18%] size-[38rem] rounded-full bg-[radial-gradient(closest-side,rgb(5_150_105/0.08),transparent)] blur-2xl" />
        <div className="absolute inset-0 bg-[linear-gradient(rgb(151_168_191/0.055)_1px,transparent_1px),linear-gradient(90deg,rgb(151_168_191/0.055)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_58%_28%,black,transparent_72%)] bg-[size:56px_56px]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-court-deep to-transparent" />
      </div>
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 sm:px-8 sm:pt-14 lg:grid-cols-[7fr_5fr] lg:gap-16 lg:pt-20 lg:pb-24">
        <div className="min-w-0">
          <p {...rise(60)} className="rise app-eyebrow">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-field opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-field" />
            </span>
            The court is waiting
          </p>
          <h1
            {...rise(100)}
            className="rise mt-5 max-w-[12ch] text-[2.95rem] leading-[0.94] font-expanded tracking-[-0.05em] min-[360px]:text-[3.35rem] sm:text-6xl lg:text-[4.7rem]"
          >
            Book a court near you <span className="text-accent">today.</span>
          </h1>
          <p {...rise(220)} className="rise mt-6 max-w-[34rem] text-lg leading-relaxed text-line-dim">
            See which courts are free, pick your time, and show one code at the door. Open play, clubs and
            tournaments are here too.
          </p>
          <div {...rise(320)} className="rise mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link to="/courts" className={cn(gold, "w-full sm:w-auto")}>
              <Search className="size-4" aria-hidden />
              Find a court
            </Link>
            <div className={cn("grid gap-2.5 sm:contents", !installed && "grid-cols-2")}>
              <Link to="/register" className={cn(outline, "w-full px-4 text-sm sm:w-auto sm:px-6 sm:text-base")}>
                <span className="truncate">Free account</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden />
              </Link>
              {!installed && (
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={installing}
                  className={cn(
                    outline,
                    "w-full px-4 text-sm disabled:opacity-70 sm:w-auto sm:px-6 sm:text-base",
                  )}
                >
                  <Download className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{installing ? "Installing…" : "Install app"}</span>
                </button>
              )}
            </div>
          </div>
          <Sheet
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
            title="Install CourtFlex"
            description="Keep the app one tap away, like any other app on your phone."
          >
            {guide && (
              <div>
                <p className="app-eyebrow">{guide.browser}</p>
                <ol className="mt-4 flex flex-col gap-3 text-sm leading-relaxed">
                  {guide.steps.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ball/15 text-xs font-bold text-accent">
                        {index + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
                {guide.note && (
                  <p className="mt-5 rounded-xl border border-line/15 bg-court-raised/40 p-3 text-xs leading-relaxed text-line-dim">
                    {guide.note}
                  </p>
                )}
                <button type="button" onClick={() => setGuideOpen(false)} className={cn(gold, "mt-6 w-full")}>
                  Got it
                </button>
              </div>
            )}
          </Sheet>
          <ul {...rise(420)} className="rise mt-7 flex flex-wrap gap-x-5 gap-y-2.5 text-sm text-line-dim">
            {["Free for players", "Pay at the venue", "Works in your browser"].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CircleCheck className="size-4 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div {...rise(280)} className="rise min-w-0">
          <HeroBoard />
        </div>
      </div>

      {/* Role-focused quick-jump strip so players, organizers, and venue owners find their workflow in one tap. */}
      <div className="mx-auto max-w-6xl px-5 pb-12 sm:px-8">
        <div className="grid gap-2.5 sm:grid-cols-3">
          {[
            {
              href: "#how",
              eyebrow: "For players",
              title: "Book courts & join open play",
              icon: MapPinned,
            },
            {
              href: "#open-play",
              eyebrow: "For clubs & organizers",
              title: "Auto-queues, live scoring & brackets",
              icon: Trophy,
            },
            {
              href: "#owners",
              eyebrow: "For venue owners",
              title: "One-screen desk & daily collections",
              icon: BarChart3,
            },
          ].map(({ href, eyebrow, title, icon: Icon }) => (
            <a
              key={href}
              href={href}
              className="group flex items-center gap-3.5 rounded-2xl border border-line/10 bg-court-surface/55 px-4 py-3.5 transition-[border-color,background-color,transform] duration-200 hover:border-ball/35 hover:bg-court-surface/85"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line/12 bg-court-raised/55 text-accent transition-colors group-hover:border-ball/30 group-hover:bg-ball/12">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.65rem] font-bold tracking-[0.14em] text-accent uppercase">
                  {eyebrow}
                </span>
                <span className="mt-0.5 block truncate text-sm font-semibold text-line">{title}</span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-line-dim transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-line"
                aria-hidden
              />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  {
    title: "Find a court",
    body: "Search by city, barangay or venue, or use your location. Every court shows its rates, hours and what's free.",
    icon: MapPinned,
    note: "Real availability",
  },
  {
    title: "Pick your time",
    body: "Choose 1, 1.5 or 2 hours. You see the total from the venue's own rates before you confirm.",
    icon: CalendarClock,
    note: "No hidden fees",
  },
  {
    title: "Show your code",
    body: "You get a booking code straight away. Show it at the front desk and pay there.",
    icon: QrCode,
    note: "Pay at the venue",
  },
];

function HowItWorks() {
  return (
    <section
      id="how"
      aria-labelledby="how-h"
      className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24"
    >
      <Reveal>
        <SectionIntro
          eyebrow="How booking works"
          title={
            <span id="how-h">
              Three taps from plans <br className="hidden sm:block" />
              to play.
            </span>
          }
          body="Book in the browser, pay at the desk. No app, no membership, no guessing which courts are free."
        />
      </Reveal>
      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {steps.map(({ title, body, icon: Icon, note }, i) => (
          <Reveal
            as="li"
            key={title}
            delay={i * 100}
            className="app-card app-card-hover group relative overflow-hidden p-6"
          >
            <span
              aria-hidden
              className="absolute -top-5 -right-2 text-[6.5rem] leading-none font-expanded text-line/[0.035]"
            >
              0{i + 1}
            </span>
            <div className="flex items-center justify-between gap-4">
              <span className="grid size-11 place-items-center rounded-2xl border border-ball/25 bg-ball/10 text-accent">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="rounded-full border border-field/25 bg-field/8 px-3 py-1 text-[0.68rem] font-semibold text-success">
                {note}
              </span>
            </div>
            <h3 className="mt-6 text-xl font-bold tracking-[-0.02em]">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-line-dim">{body}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function OpenPlay() {
  const sessions = useSessions({ scope: "upcoming" });

  return (
    <section
      id="open-play"
      aria-labelledby="op-h"
      className="relative border-y border-line/10 bg-court-surface/35"
    >
      <div className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24">
        <Reveal>
          <SectionIntro
            eyebrow="Pickup games, made easy"
            title={<span id="op-h">No group? Join one.</span>}
            body="Sign up for a session, check in when you arrive, and the queue puts four players on each court in turn."
          />
        </Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Reveal as="article" className="app-hero flex flex-col p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-11 place-items-center rounded-2xl bg-ball text-ball-ink shadow-[0_10px_26px_-12px_rgb(5_150_105/0.75)]">
                <Trophy className="size-5" aria-hidden />
              </span>
              <span className="rounded-full border border-field/25 bg-court-deep/25 px-3 py-1 text-[0.68rem] font-semibold text-success">
                Everyone gets games
              </span>
            </div>
            <h3 className="mt-6 text-2xl font-extrabold tracking-[-0.03em]">Open play</h3>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-line/75">
              Join a session, check in when you arrive, and the queue rotates players onto the next free
              court. No spreadsheets, no arguing over who's next.
            </p>
            <QueuePreview />
            <Link to="/sessions" className={cn(outline, "mt-auto w-fit border-line/30")}>
              Browse open play
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <Reveal as="article" delay={120} className="app-card flex flex-col p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-11 place-items-center rounded-2xl border border-field/30 bg-field/10 text-success">
                <Users className="size-5" aria-hidden />
              </span>
              <span className="app-kicker">Play together</span>
            </div>
            <h3 className="mt-6 text-2xl font-extrabold tracking-[-0.03em]">Clubs</h3>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-line-dim">
              Clubs are groups of players who play together. Join one for member rates and members-only
              nights, or start a club for your barkada.
            </p>
            <ul className="my-7 flex flex-col gap-3 text-sm">
              {[
                ["Members pay less per session", "set by each club"],
                ["Pay membership in the app or in person", "club checks it"],
                ["Host sessions at any venue that allows it", "with the queue ready"],
              ].map(([label, note]) => (
                <li
                  key={label}
                  className="flex items-center justify-between gap-4 border-b border-line/8 pb-3 last:border-0 last:pb-0"
                >
                  <span>{label}</span>
                  <span className="shrink-0 text-xs text-line-dim">{note}</span>
                </li>
              ))}
            </ul>
            <Link to="/clubs" className={cn(outline, "mt-auto w-fit")}>
              Browse clubs
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>

        <Reveal className="mt-4">
          <div className="app-card overflow-hidden p-4 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="app-eyebrow">
                  <span className="size-1.5 rounded-full bg-field" aria-hidden />
                  Live board
                </p>
                <h3 className="mt-2 text-2xl font-extrabold tracking-[-0.03em]">Next on court</h3>
              </div>
              <Link
                to="/sessions"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line/15 px-3.5 text-sm font-semibold text-line-dim transition-colors hover:border-line/30 hover:text-line"
              >
                All open play
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <div className="mt-5">
              <SessionGrid
                sessions={sessions.data?.slice(0, 3)}
                loading={sessions.isPending}
                error={sessions.error}
                onRetry={() => sessions.refetch()}
                linkTo={(s) => `/sessions/${s.id}`}
                empty={{
                  title: "No open sessions posted yet",
                  body: "Browse courts for your own game, or check back when hosts post the next night.",
                  action: (
                    <Link
                      to="/courts"
                      className="inline-flex h-10 items-center rounded-full border border-line/25 px-4 text-sm font-semibold transition-colors hover:border-line/40 hover:bg-court-raised/50"
                    >
                      Find a court
                    </Link>
                  ),
                }}
              />
            </div>
            <p className="mt-4 text-xs text-line-dim">
              Browsing is free. Sign in to reserve a spot; the host takes payment at check-in.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** Four names on court, the next four waiting: what the queue looks like on the night. */
function QueuePreview() {
  return (
    <div
      aria-hidden
      className="my-7 grid gap-3 rounded-2xl border border-line/10 bg-court-deep/25 p-3 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4"
    >
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line/25 bg-line/20">
        {["Bea", "Migs", "Ana", "Paolo"].map((n) => (
          <span key={n} className="bg-court-raised px-3 py-2 text-sm font-semibold">
            {n}
          </span>
        ))}
      </div>
      <ol className="flex flex-col gap-1.5 px-1 text-xs text-line/70">
        <li className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-ball" /> Next: Jo, Rica
        </li>
        <li className="flex items-center gap-2 text-line-dim">
          <span className="size-1.5 rounded-full bg-line-dim/50" /> Then: Den, Kat
        </li>
      </ol>
    </div>
  );
}

function PublicRankings() {
  const steps = [
    { rank: 2, height: "h-16", tone: "border-line/20 bg-court-raised/50" },
    { rank: 1, height: "h-24", tone: "border-ball/35 bg-ball/12" },
    { rank: 3, height: "h-12", tone: "border-line/15 bg-court-raised/35" },
  ];

  return (
    <section aria-labelledby="rankings-h" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="app-panel relative grid gap-8 overflow-hidden p-6 sm:p-10 lg:grid-cols-[1fr_20rem] lg:items-center lg:gap-14 lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 right-10 size-80 rounded-full bg-[radial-gradient(closest-side,rgb(5_150_105/0.1),transparent)]"
        />
        <div className="relative">
          <p className="app-eyebrow">
            <BarChart3 className="size-3.5" aria-hidden />
            The ladder
          </p>
          <h2
            id="rankings-h"
            className="mt-4 max-w-[15ch] text-4xl leading-[1.02] font-expanded tracking-[-0.04em] sm:text-5xl"
          >
            See where you stand.
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-line-dim">
            Rankings are open to everyone. One rating per player for singles and one for doubles, ranked by
            barangay, city, province and country after five confirmed competitive matches.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link to="/rankings" className={cn(gold, "w-full sm:w-auto")}>
              View public rankings
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link to="/register" className={cn(outline, "w-full sm:w-auto")}>
              Create a free account
            </Link>
          </div>
        </div>

        <div aria-hidden className="relative flex h-40 items-end justify-center gap-2 sm:gap-3">
          {steps.map(({ rank, height, tone }) => (
            <div
              key={rank}
              className={cn(
                "flex w-20 flex-col items-center justify-end rounded-t-2xl border border-b-0 px-2 sm:w-24",
                height,
                tone,
              )}
            >
              <span className="mb-2 text-[0.6rem] font-bold tracking-[0.16em] text-line-dim uppercase">
                Rank
              </span>
              <span
                className={cn(
                  "pb-3 font-expanded font-extrabold tabular-nums",
                  rank === 1 ? "text-3xl text-accent" : "text-2xl text-line/70",
                )}
              >
                {rank}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Paying() {
  return (
    <section aria-labelledby="pay-h" className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
      <div className="app-panel grid gap-10 p-6 sm:p-10 lg:grid-cols-[1fr_0.8fr] lg:items-center lg:gap-16 lg:p-12">
        <div>
          <p className="app-eyebrow">No surprises</p>
          <h2
            id="pay-h"
            className="mt-4 max-w-[14ch] text-4xl leading-[1.02] font-expanded tracking-[-0.04em] sm:text-5xl"
          >
            Pay the venue, not the app.
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-line-dim">
            Booking is free. Pay at the front desk with cash, GCash or Maya, and the venue marks your booking
            paid. Payment and booking status stay separate, so you always know what's still due.
          </p>
          <ul className="mt-7 grid gap-3 text-sm sm:grid-cols-2">
            {[
              "The court price before you confirm",
              "Cancel before the venue's deadline",
              "GCash, Maya or cash at the desk",
              "No booking fee added",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <ReceiptCard />
      </div>
    </section>
  );
}

function ReceiptCard() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-sm">
      <div className="rounded-[26px] border border-ball/20 bg-court-deep/65 p-5 shadow-[0_30px_70px_-32px_rgb(0_0_0/0.95)] backdrop-blur">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.65rem] font-bold tracking-[0.16em] text-accent uppercase">
              Booking confirmed
            </p>
            <p className="mt-2 text-lg font-bold">Court 2 · 7:00 PM</p>
            <p className="mt-0.5 text-sm text-line-dim">Mauban Pickleball Courts</p>
          </div>
          <span className="grid size-10 place-items-center rounded-full border border-field/30 bg-field/10 text-success">
            <Check className="size-5" />
          </span>
        </div>
        <div className="mt-5 rounded-2xl border border-line/10 bg-court-surface/40 p-4">
          <div className="flex items-center justify-between gap-3 border-b border-line/8 pb-3">
            <span className="flex items-center gap-2 text-sm text-line-dim">
              <CalendarCheck className="size-4" aria-hidden />
              Fri, Nov 13
            </span>
            <span className="text-sm font-semibold">1 hour</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <span className="text-sm text-line-dim">Court fee</span>
            <span className="text-3xl font-extrabold font-condensed tabular-nums">₱400</span>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-field/8 px-3 py-2 text-xs text-success">
            <Wallet className="size-4" aria-hidden />
            Pay ₱400 at the front desk
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-ball/25 bg-ball/6 px-3.5 py-3">
          <span className="flex items-center gap-2 text-xs text-line-dim">
            <QrCode className="size-4 text-accent" aria-hidden />
            Booking code
          </span>
          <span className="font-bold tracking-[0.12em] text-accent">CF-4127</span>
        </div>
      </div>
      <div className="absolute -right-3 -bottom-4 rounded-full border border-field/25 bg-court-deep/95 px-4 py-2 text-[0.68rem] font-semibold text-success shadow-lg sm:-right-6">
        Nothing charged in the app
      </div>
    </div>
  );
}

const ownerPoints = [
  {
    icon: CalendarCheck,
    title: "Every court, one board",
    body: "Bookings and walk-ins in a single day view.",
  },
  { icon: Wallet, title: "Payments at the desk", body: "Record cash, GCash or Maya with daily totals." },
  { icon: Users, title: "Run open play", body: "Sign-ups, check-in and fair court rotation." },
  { icon: BarChart3, title: "Know the night", body: "Collections, balances and what's coming next." },
];

function Owners() {
  const { settings } = usePlatformSettings();
  return (
    <section
      id="owners"
      aria-labelledby="owners-h"
      className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-20 sm:px-8 sm:pb-24"
    >
      <div className="app-hero p-6 sm:p-10 lg:p-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-16">
          <div>
            <p className="app-eyebrow">For court owners</p>
            <h2
              id="owners-h"
              className="mt-4 max-w-[15ch] text-4xl leading-[1.02] font-expanded tracking-[-0.04em] sm:text-5xl"
            >
              Run the whole night from one screen.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-line/75">
              A calmer front desk, a clearer court board and payments that reconcile themselves. Set up your
              venue in an afternoon.
            </p>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {ownerPoints.map(({ icon: Icon, title, body }) => (
                <li key={title} className="rounded-2xl border border-line/12 bg-court-deep/22 p-4">
                  <span className="grid size-8 place-items-center rounded-xl bg-field/10 text-success">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <p className="mt-3 text-sm font-semibold">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{body}</p>
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/join/owner" className={cn(gold, "w-full sm:w-auto")}>
                List your venue
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                to={OWNER_SIGN_IN}
                className="inline-flex h-12 items-center justify-center rounded-full px-4 text-sm font-semibold text-line/80 transition hover:bg-court-raised/40 hover:text-line"
              >
                Owner sign in
              </Link>
            </div>
            <p className="mt-3 text-xs text-line-dim">
              {settings.trial_days}-day free trial · Set up while you wait for approval
            </p>
          </div>
          <OwnerConsole />
        </div>
      </div>
    </section>
  );
}

function OwnerConsole() {
  return (
    <div aria-hidden className="relative">
      <div className="rounded-[26px] border border-line/18 bg-court-deep/60 p-4 shadow-[0_30px_70px_-30px_rgb(0_0_0/0.95)] backdrop-blur sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-line/8 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl border border-line/15 bg-court-raised/60 text-xs font-bold">
              MP
            </span>
            <div>
              <p className="text-sm font-bold">Metro Pickleball Club</p>
              <p className="text-[0.65rem] text-line-dim">Today at the venue</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-field/25 bg-field/8 px-2.5 py-1 text-[0.62rem] font-semibold text-success">
            <span className="size-1.5 rounded-full bg-field" />
            Open
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {[
            ["Bookings today", "12", "text-line"],
            ["Collected", "₱6,450", "text-success"],
          ].map(([label, value, tone]) => (
            <div key={label} className="rounded-xl border border-line/10 bg-court-surface/45 p-3">
              <p className="text-[0.58rem] font-semibold tracking-[0.1em] text-line-dim uppercase">{label}</p>
              <p className={cn("mt-1.5 text-2xl font-extrabold font-condensed tabular-nums", tone)}>
                {value}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1.5">
          {[
            ["6:00 PM", "Court 1", "Checked in", "field"],
            ["7:00 PM", "Court 2", "Paid", "field"],
            ["8:00 PM", "Court 3", "Walk-in", "ball"],
          ].map(([time, court, status, tone]) => (
            <div
              key={time}
              className="flex items-center justify-between gap-3 rounded-xl border border-line/8 bg-court-deep/25 px-3 py-2.5 text-xs"
            >
              <span className="font-condensed text-line-dim">{time}</span>
              <span className="font-semibold">{court}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[0.6rem] font-semibold",
                  tone === "field" ? "bg-field/10 text-success" : "bg-ball/10 text-accent",
                )}
              >
                {status}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-ball/20 bg-ball/6 px-3 py-2.5 text-[0.65rem]">
          <span className="flex items-center gap-2 text-line-dim">
            <Receipt className="size-3.5 text-accent" />
            Next payout
          </span>
          <span className="font-bold text-accent">₱4,200 · Friday</span>
        </div>
      </div>
      <div className="absolute -top-3 -right-2 hidden items-center gap-1.5 rounded-full border border-field/30 bg-court-deep/95 px-3 py-1.5 text-[0.65rem] font-semibold text-success shadow-lg sm:flex">
        <ShieldCheck className="size-3.5" />
        Full access after approval
      </div>
    </div>
  );
}

function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-h" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <SectionIntro
        eyebrow="Questions & answers"
        title={<span id="faq-h">Everything you need to know.</span>}
        body="Straightforward answers on booking courts, joining open play, tracking rankings, and running venues or tournaments on CourtFlex."
      />
      <div className="mt-10 grid gap-3 md:grid-cols-2 md:items-start">
        {LANDING_FAQS.map((item, index) => (
          <details
            key={item.question}
            open={index === 0}
            className="app-card group overflow-hidden transition-colors open:border-ball/25"
          >
            <summary className="flex min-h-14 list-none items-center justify-between gap-4 px-5 py-4 text-left text-base font-bold tracking-[-0.015em] text-line transition-colors hover:bg-court-raised/35 sm:px-6 [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <ChevronDown
                className="size-4 shrink-0 text-line-dim transition-transform duration-200 group-open:rotate-180 group-open:text-accent"
                aria-hidden
              />
            </summary>
            <p className="border-t border-line/8 px-5 pt-3.5 pb-5 text-sm leading-6 text-line-dim sm:px-6">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section aria-labelledby="close-h" className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
      <div className="app-panel relative isolate overflow-hidden px-6 py-12 text-center sm:px-12 sm:py-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(28rem_18rem_at_50%_0%,rgb(5_150_105/0.12),transparent_70%)]"
        />
        <p className="app-eyebrow justify-center">The night is young</p>
        <h2
          id="close-h"
          className="mx-auto mt-4 max-w-[16ch] text-5xl leading-[0.96] font-expanded tracking-[-0.05em] sm:text-6xl"
        >
          Your next game starts here.
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-line-dim">
          Find a court, join open play, or bring your club. The whole night fits in one place.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/courts" className={cn(gold, "w-full sm:w-auto")}>
            Find a court
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link to="/join" className={cn(outline, "w-full sm:w-auto")}>
            Join CourtFlex
          </Link>
        </div>
      </div>
    </section>
  );
}

function SectionIntro({ eyebrow, title, body }: { eyebrow: string; title: ReactNode; body?: string }) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="app-eyebrow">{eyebrow}</p>
        <h2 className="mt-3 max-w-[18ch] text-4xl leading-[1.02] font-expanded tracking-[-0.04em] sm:text-5xl">
          {title}
        </h2>
      </div>
      {body && <p className="max-w-md text-line-dim sm:pb-1">{body}</p>}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line/10 bg-court-deep/45">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.4fr_0.6fr_0.7fr_0.7fr]">
        <div>
          <Wordmark size="lg" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-line-dim">
            Court booking and open play in the Philippines. Find a court, join a game, bring your club.
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-line-dim">
            <MapPin className="size-3.5 text-success" aria-hidden />
            Quezon · Metro Manila · Cebu
          </p>
        </div>
        <FooterColumn
          title="Play"
          links={[
            ["Discover courts", "/courts"],
            ["Open play", "/sessions"],
            ["Rankings", "/rankings"],
            ["Clubs", "/clubs"],
            ["Tournaments", "/tournaments"],
          ]}
        />
        <FooterColumn
          title="Your account"
          links={[
            ["View bookings", "/find-booking"],
            ["Sign in", "/login"],
            ["Join CourtFlex", "/join"],
          ]}
        />
        <FooterColumn
          title="Venues"
          links={[
            ["List your venue", "/join/owner"],
            ["Owner sign in", OWNER_SIGN_IN],
            ["For court owners", "/#owners"],
          ]}
        />
      </div>
      <div className="border-t border-line/8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-line-dim sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© 2026 CourtFlex</p>
          <p>Made for the night session.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: Array<[string, string]> }) {
  return (
    <div>
      <p className="text-xs font-bold tracking-[0.14em] text-line-dim uppercase">{title}</p>
      <ul className="mt-4 flex flex-col gap-2.5 text-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link to={href} className="text-line/75 transition-colors hover:text-accent">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
