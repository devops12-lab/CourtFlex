import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  Check,
  ChevronDown,
  CircleCheck,
  Download,
  MapPinned,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Trophy,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import { hadSession, useMe, usePlatformSettings } from "@courtflex/api";
import { LANDING_FAQS } from "@courtflex/features";
import { cn, OfflineBanner, PageLoader, Sheet } from "@courtflex/ui";
import {
  canOfferInstallDialog,
  hideInstallAlert,
  installGuide,
  isStandalone,
  useInstallApp,
  waitForInstallPrompt,
} from "../../app/install";
import { HeroBoard } from "./HeroBoard";
import { CourtsPreview, LiveNow, OpenPlayPreview, TournamentsPreview } from "./LandingEvents";
import { OWNER_SIGN_IN, press, SiteFooter, SiteHeader, SkipLink } from "./SiteChrome";

const gold = cn(
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ball px-6 font-bold text-ball-ink shadow-[0_12px_32px_-14px_rgb(5_150_105/0.7)] hover:bg-ball-bright hover:shadow-[0_16px_38px_-14px_rgb(5_150_105/0.8)]",
  press,
);
const outline = cn(
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/35 px-6 font-semibold text-line hover:border-line/40 hover:bg-court-raised/70",
  press,
);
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
  // Visitors get the page at once; only someone who was signed in here waits to be sent home.
  if (me.isPending && (hadSession() || isStandalone())) return <PageLoader />;
  // A section link still opens the landing page for signed-in players instead of sending them home.
  if (me.data && hash === "") return <Navigate to="/home" replace />;
  // Installs created before the app started on sign-in still launch at "/":
  // open the app's sign-in screen instead of the website inside the app window.
  if (hash === "" && isStandalone()) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-dvh overflow-clip">
      <SkipLink />
      <OfflineBanner />
      <SiteHeader />
      <main id="main-content">
        <Hero />
        <CourtsPreview />
        <LiveNow />
        <OpenPlayPreview />
        <TournamentsPreview />
        <HowItWorks />
        <Features />
        <Paying />
        <Owners />
        <FaqSection />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}

function Hero() {
  const navigate = useNavigate();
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
          <p className="app-eyebrow">Pickleball in the Philippines</p>
          <h1 className="mt-5 max-w-[12ch] text-[2.95rem] leading-[0.94] font-expanded tracking-[-0.05em] min-[360px]:text-[3.35rem] sm:text-6xl lg:text-[4.7rem]">
            Book a court near you <span className="text-accent">today.</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-line-dim">
            See which pickleball courts are free, pick your time, and show one code at the door. Open play,
            clubs and tournaments are here too.
          </p>
          <form
            role="search"
            aria-label="Find a court"
            className="mt-8 flex max-w-[34rem] flex-col gap-2.5 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              const place = String(new FormData(event.currentTarget).get("q") ?? "").trim();
              navigate(place ? `/courts?q=${encodeURIComponent(place)}` : "/courts");
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">City or venue</span>
              <input
                name="q"
                type="search"
                autoComplete="off"
                placeholder="City or venue"
                className="h-12 w-full rounded-full border border-line/25 bg-court-raised/35 px-5 text-base text-line placeholder:text-line-dim focus:border-ball/60 focus:outline-none"
              />
            </label>
            <button type="submit" className={gold}>
              <Search className="size-4" aria-hidden />
              Find a court
            </button>
          </form>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <div className={cn("grid gap-2.5 sm:contents", !installed && "grid-cols-2")}>
              <Link
                to="/register"
                className={cn(outline, "w-full px-4 text-sm sm:w-auto sm:px-6 sm:text-base")}
              >
                <span className="truncate">Register free</span>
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
          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2.5 text-sm text-line-dim">
            {["Free for players", "Pay the venue directly", "Works in your browser"].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CircleCheck className="size-4 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <HeroBoard />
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
      <SectionIntro
        eyebrow="How booking works"
        title={
          <span id="how-h">
            Three taps from plans <br className="hidden sm:block" />
            to play.
          </span>
        }
        body="Book in your browser and pay the venue. No membership, and no guessing which courts are free."
      />
      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {steps.map(({ title, body, icon: Icon, note }, i) => (
          <li key={title} className="app-card relative overflow-hidden p-6">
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
              <span className="rounded-full border border-field/25 bg-field/8 px-3 py-1 text-2xs font-semibold text-success">
                {note}
              </span>
            </div>
            <h3 className="mt-6 text-xl font-bold tracking-[-0.02em]">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-line-dim">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const features = [
  {
    title: "A fair queue",
    body: "Check in at open play and the queue rotates players onto the next free court.",
    icon: Users,
    link: { to: "/sessions", label: "Browse open play" },
  },
  {
    title: "Live scores and draws",
    body: "Follow matches and tournament brackets from your phone while they're being played.",
    icon: Trophy,
    link: { to: "/tournaments", label: "Browse tournaments" },
  },
  {
    title: "Rankings by area",
    body: "One rating for singles and one for doubles, from your barangay up to the whole country.",
    icon: BarChart3,
    link: { to: "/rankings", label: "See the rankings" },
  },
  {
    title: "Clubs",
    body: "Join a group that plays together, pay your dues, and get into members-only sessions.",
    icon: UsersRound,
    link: { to: "/register", label: "Register to join one" },
  },
];

function Features() {
  return (
    <section aria-labelledby="features-h" className="border-y border-line/10 bg-court-surface/35">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <SectionIntro
          eyebrow="More than booking"
          title={<span id="features-h">Everything around the game.</span>}
        />
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ title, body, icon: Icon, link }) => (
            <li key={title} className="app-card flex flex-col p-5">
              <Icon className="size-6 text-accent" aria-hidden />
              <h3 className="mt-4 text-lg font-bold tracking-[-0.02em]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-line-dim">{body}</p>
              <Link
                to={link.to}
                className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-3 text-sm font-semibold text-accent hover:underline"
              >
                {link.label}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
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
            CourtFlex adds no booking fee and never holds your money. You pay the venue directly, by the
            methods it accepts, and it marks your booking paid. You can always see what's still due.
          </p>
          <ul className="mt-7 grid gap-3 text-sm sm:grid-cols-2">
            {[
              "The court price before you confirm",
              "Cancel before the venue's deadline",
              "Cash, GCash or Maya, set by the venue",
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
            <p className="text-2xs font-bold tracking-[0.16em] text-accent uppercase">Booking confirmed</p>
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
      <div className="absolute -right-3 -bottom-4 rounded-full border border-field/25 bg-court-deep/95 px-4 py-2 text-2xs font-semibold text-success shadow-lg sm:-right-6">
        Example booking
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
              One court board for bookings, walk-ins and open play, with every payment recorded in the same
              place.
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
              YV
            </span>
            <div>
              <p className="text-sm font-bold">Your venue</p>
              <p className="text-2xs text-line-dim">Today at the venue</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-field/25 bg-field/8 px-2.5 py-1 text-2xs font-semibold text-success">
            Example
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {[
            ["Bookings today", "12", "text-line"],
            ["Collected", "₱6,450", "text-success"],
          ].map(([label, value, tone]) => (
            <div key={label} className="rounded-xl border border-line/10 bg-court-surface/45 p-3">
              <p className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">{label}</p>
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
                  "rounded-full px-2 py-0.5 text-2xs font-semibold",
                  tone === "field" ? "bg-field/10 text-success" : "bg-ball/10 text-accent",
                )}
              >
                {status}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-ball/20 bg-ball/6 px-3 py-2.5 text-2xs">
          <span className="flex items-center gap-2 text-line-dim">
            <Receipt className="size-3.5 text-accent" />
            Still to collect
          </span>
          <span className="font-bold text-accent">₱850</span>
        </div>
      </div>
      <div className="absolute -top-3 -right-2 hidden items-center gap-1.5 rounded-full border border-field/30 bg-court-deep/95 px-3 py-1.5 text-2xs font-semibold text-success shadow-lg sm:flex">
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
        <h2
          id="close-h"
          className="mx-auto mt-4 max-w-[16ch] text-5xl leading-[0.96] font-expanded tracking-[-0.05em] sm:text-6xl"
        >
          Your next game starts here.
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-line-dim">
          Find a court, join open play, or bring your club.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/courts" className={cn(gold, "w-full sm:w-auto")}>
            Find a court
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link to="/join" className={cn(outline, "w-full sm:w-auto")}>
            Register free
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
