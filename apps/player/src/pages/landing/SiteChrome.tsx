import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { ChevronRight, Menu, X } from "lucide-react";
import { useMe } from "@courtflex/api";
import { cn, ThemeToggle, useScrolled, Wordmark } from "@courtflex/ui";
import { workspaceFor } from "../../app/portal";

// Owners and staff sign in on the same page as players, then go to the owner portal.
export const OWNER_SIGN_IN = "/login?next=%2Fowner%2F";

/** The public pages, with the same names the signed-in menus use. */
const siteNav = [
  { to: "/", label: "Home" },
  { to: "/courts", label: "Find courts" },
  { to: "/sessions", label: "Open play" },
  { to: "/tournaments", label: "Tournaments" },
  { to: "/rankings", label: "Rankings" },
  { to: "/feed", label: "Community feed" },
] as const;

// Buttons respond to the hand: a soft glow on hover, a small press on click.
export const press =
  "transition-[background-color,border-color,box-shadow,transform] duration-200 ease-out active:scale-[0.97]";

const headerButton = cn(
  "h-11 items-center rounded-full bg-ball px-4 text-sm font-bold whitespace-nowrap text-ball-ink hover:bg-ball-bright hover:shadow-[0_10px_30px_-10px_rgb(5_150_105/0.6)] sm:px-5",
  press,
);
const menuRow =
  "flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 font-semibold transition-colors hover:bg-court-raised/50 hover:text-line";

/** Lets keyboard users jump past the site menu. The page needs `id="main-content"`. */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ball focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-ball-ink"
    >
      Skip to main content
    </a>
  );
}

/** Someone signed in who is looking at the public site: the way back to where they work. */
function useAccountLink() {
  const me = useMe();
  if (!me.data) return null;
  const workspace = workspaceFor(me.data);
  // The venue and admin portals are separate apps, so those links load a new page.
  if (workspace) return { ...workspace, external: true };
  return me.data.is_organizer
    ? { href: "/organizer", label: "Organizer", external: false }
    : { href: "/home", label: "My home", external: false };
}

/** The header for visitors: on the landing page and on public pages like court search. */
export function SiteHeader() {
  const account = useAccountLink();
  const { key } = useLocation();
  // The menu belongs to the page it was opened on, so going anywhere else closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === key;
  const scrolled = useScrolled(8);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      menuButton.current?.focus();
    };
    const onPress = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open]);

  const accountLink = (className: string) =>
    account &&
    (account.external ? (
      <a href={account.href} className={className}>
        {account.label}
      </a>
    ) : (
      <Link to={account.href} className={className}>
        {account.label}
      </Link>
    ));

  return (
    // An open menu sits above the install banner, so its last buttons stay in reach.
    <header ref={header} className={cn("sticky top-0 px-2 pt-2", open ? "z-[70]" : "z-40")}>
      {/* Scrolling lifts the bar into a floating card, so the menu stays in reach. */}
      <div
        className={cn(
          "mx-auto max-w-6xl rounded-2xl border backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300",
          scrolled || open
            ? "border-line/8 bg-court-deep/95 shadow-[0_18px_50px_-30px_rgb(0_0_0/0.95)]"
            : "border-transparent bg-court-deep/45",
        )}
      >
        <div className="flex h-16 items-center gap-4 px-3 sm:h-18 sm:px-6 lg:gap-2 lg:px-4 xl:gap-4 xl:px-6">
          <Link to="/" aria-label="CourtFlex home" className="inline-flex min-h-11 shrink-0 items-center">
            <Wordmark size="md" />
          </Link>
          <nav aria-label="Site" className="hidden items-center lg:flex">
            {siteNav.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-court-raised/60 hover:text-line xl:px-3",
                    isActive ? "text-accent" : "text-line-dim",
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {/* Narrower phones find the appearance switch inside the menu. */}
            <span className="hidden min-[26rem]:inline-flex">
              <ThemeToggle variant="icon" />
            </span>
            {account ? (
              accountLink(cn("inline-flex", headerButton))
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-court-raised/60 sm:inline-flex"
                >
                  Sign in
                </Link>
                {/* The smallest phones only have room for the menu, which has it too. */}
                <Link to="/join" className={cn("hidden min-[22.5rem]:inline-flex", headerButton)}>
                  Register
                </Link>
              </>
            )}
            <button
              ref={menuButton}
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/35 transition-colors hover:bg-court-raised/70 lg:hidden"
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpenOn(open ? null : key)}
            >
              {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
        {/* Slides open: the row grows from 0 to its natural height, and scrolls on short screens. */}
        <div
          id="site-menu"
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-200 ease-out lg:hidden",
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          inert={!open}
        >
          <div className="max-h-[calc(100dvh-6rem)] min-h-0 overflow-y-auto overscroll-contain px-2 sm:px-4">
            <nav aria-label="Site menu" className="border-t border-line/10 py-2">
              <ul>
                {siteNav.map(({ to, label }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={to === "/"}
                      onClick={() => setOpenOn(null)}
                      className={({ isActive }) =>
                        cn(menuRow, isActive ? "bg-ball/10 text-accent" : "text-line")
                      }
                    >
                      {label}
                      <ChevronRight className="size-4 opacity-50" aria-hidden />
                    </NavLink>
                  </li>
                ))}
              </ul>
              <ul className="mt-2 border-t border-line/10 pt-2">
                {[
                  ["Look up a booking", "/find-booking"],
                  ["List your venue", "/join/owner"],
                ].map(([label, to]) => (
                  <li key={to}>
                    <NavLink
                      to={to!}
                      onClick={() => setOpenOn(null)}
                      className={({ isActive }) =>
                        cn(menuRow, "text-sm", isActive ? "bg-ball/10 text-accent" : "text-line-dim")
                      }
                    >
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
              {!account && (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line/10 px-1 pt-3 pb-1 sm:hidden">
                  <Link
                    to="/login"
                    className={cn(
                      "inline-flex h-12 items-center justify-center rounded-full border border-line/25 text-sm font-semibold",
                      press,
                    )}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/join"
                    className={cn(
                      "inline-flex h-12 items-center justify-center rounded-full bg-ball text-sm font-bold text-ball-ink",
                      press,
                    )}
                  >
                    Register
                  </Link>
                </div>
              )}
              <div className="mt-1 flex min-h-12 items-center justify-between px-3 text-sm font-semibold text-line-dim min-[26rem]:hidden">
                Light or dark
                <ThemeToggle variant="icon" />
              </div>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line/10 bg-court-deep/45">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-5 py-12 sm:px-8 md:grid-cols-3 lg:grid-cols-[1.4fr_0.6fr_0.7fr_0.7fr]">
        <div className="col-span-full lg:col-span-1">
          <Wordmark size="lg" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-line-dim">
            Pickleball court booking, open play and tournaments in the Philippines.
          </p>
        </div>
        <FooterColumn
          title="Play"
          links={[
            ["Find courts", "/courts"],
            ["Open play", "/sessions"],
            ["Tournaments", "/tournaments"],
            ["Rankings", "/rankings"],
            ["Community feed", "/feed"],
          ]}
        />
        <FooterColumn
          title="Your account"
          links={[
            ["Sign in", "/login"],
            ["Register", "/join"],
            ["Look up a booking", "/find-booking"],
          ]}
        />
        <FooterColumn
          title="Venues and organizers"
          links={[
            ["List your venue", "/join/owner"],
            ["Host games", "/join/organizer"],
            ["Owner sign in", OWNER_SIGN_IN],
          ]}
        />
      </div>
      <div className="border-t border-line/8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-line-dim sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} CourtFlex</p>
          <div className="flex flex-wrap items-center gap-x-5">
            <Link to="/privacy-policy" className="tap transition-colors hover:text-accent">
              Privacy Policy
            </Link>
            <Link to="/terms-and-conditions" className="tap transition-colors hover:text-accent">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: Array<[string, string]> }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-xs font-bold tracking-[0.14em] text-line-dim uppercase">{title}</h2>
      <ul className="mt-3 flex flex-col text-sm lg:gap-2.5">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link to={href} className="tap text-line/75 transition-colors hover:text-accent">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
