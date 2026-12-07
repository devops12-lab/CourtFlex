import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { ApiError, useLogin, useMe, type Me } from "@courtflex/api";
import { LockKeyhole, Mail } from "lucide-react";
import { Button, useOnline } from "@courtflex/ui";
import { AuthField, AuthFooter, AuthInput, AuthShell, authSubmit, PasswordInput } from "./auth/AuthShell";
import { GoogleAuthButton, GoogleAuthErrorBanner } from "./auth/GoogleAuthButton";
import { portalEntry } from "../app/portal";

/** Only paths on this site, never another address. */
const safeNext = (next: string | null) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;

/** The owner, staff, admin and sysadmin portals are separate apps: going there is a full page load. */
const isPortal = (path: string) => /^\/(owner|staff|admin|sysadmin)(\/|$)/.test(path);

/**
 * Where someone goes when no page asked for sign-in. System Admin goes to the
 * sysadmin panel; Admin goes to the admin portal; an organizer account goes
 * straight to its organizer dashboard; owners and staff go to their venue portal.
 */
const homeFor = (me: Me) =>
  me.global_roles.includes("sysadmin")
    ? "/sysadmin/panel"
    : me.global_roles.includes("admin")
      ? "/admin/"
      : me.is_organizer
        ? "/organizer"
        : me.memberships.length > 0
          ? portalEntry(me.memberships).href
          : "/home";

/**
 * Where to go after signing in. Venue and platform accounts belong in their own portal, so
 * a player page that asked for sign-in can't pull them into the player app.
 */
const destinationFor = (me: Me, asked: string | null) => {
  const home = homeFor(me);
  // An organizer stays in the organizer app: a player page can't pull them in.
  if (me.is_organizer) return asked && asked.startsWith("/organizer") ? asked : home;
  if (!isPortal(home)) return asked ?? home;
  return asked && isPortal(asked) ? asked : home;
};

/**
 * The one sign-in page for everyone: players, court owners and their staff.
 * The owner portal (/owner) is a separate app, so going there is a full page load.
 */
export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const online = useOnline();
  const location = useLocation();
  const asked =
    safeNext(new URLSearchParams(location.search).get("next")) ??
    (location.state as { from?: string } | null)?.from ??
    null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const go = (who: Me) => {
    const to = destinationFor(who, asked);
    if (isPortal(to)) window.location.replace(to);
    else navigate(to, { replace: true });
  };

  if (me.data) {
    const to = destinationFor(me.data, asked);
    if (isPortal(to)) {
      window.location.replace(to);
      return null;
    }
    return <Navigate to={to} replace />;
  }
  const error =
    login.error instanceof ApiError
      ? (login.error.field("email") ?? login.error.message)
      : login.error?.message;

  const portalNext = !!asked && isPortal(asked);

  return (
    <AuthShell
      compact
      title="Welcome back"
      intro={
        portalNext
          ? "Court owners and staff: you'll go straight to your venue."
          : "Sign in to your CourtFlex account."
      }
    >
      <GoogleAuthErrorBanner className="mb-4" />
      <form
        noValidate
        className="flex flex-col gap-5 max-sm:gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          login.mutate({ email, password }, { onSuccess: go });
        }}
      >
        <AuthField label="Email address" icon={Mail}>
          {(p) => (
            <AuthInput
              {...p}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </AuthField>
        <div className="flex flex-col gap-3">
          <AuthField label="Password" icon={LockKeyhole} error={error}>
            {(p) => (
              <PasswordInput
                {...p}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </AuthField>
          <Link
            to="/forgot-password"
            className="tap self-end text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className={authSubmit}
          loading={login.isPending}
          disabled={!online}
        >
          Sign in
        </Button>
      </form>
      <GoogleAuthButton
        role="player"
        intent="login"
        label="Continue with Google"
        className="mt-4"
      />
      <AuthFooter prompt="New to CourtFlex?" to="/join" action="Join CourtFlex" />
    </AuthShell>
  );
}
