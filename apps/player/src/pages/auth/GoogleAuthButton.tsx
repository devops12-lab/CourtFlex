import { Link, useSearchParams } from "react-router";
import { AlertCircle } from "lucide-react";
import {
  googleAuthRedirectUrl,
  usePlatformSettings,
  type GoogleAuthRole,
} from "@courtflex/api";
import { cn, useOnline } from "@courtflex/ui";

export interface GoogleAuthButtonProps {
  role: GoogleAuthRole;
  intent: "login" | "register";
  label: string;
  dividerLabel?: string;
  className?: string;
}

interface GoogleErrorCopy {
  message: string;
  actionTo?: string;
  actionLabel?: string;
}

const GOOGLE_AUTH_ERRORS: Record<string, GoogleErrorCopy> = {
  google_not_registered: {
    message: "This Google account is not yet registered. Please register first.",
    actionTo: "/join",
    actionLabel: "Register now",
  },
  google_already_exists: {
    message: "This email is already registered. Please sign in instead.",
    actionTo: "/login",
    actionLabel: "Sign in",
  },
  google_provider_mismatch: {
    message: "This account was registered with email and password. Please sign in with your email and password instead.",
  },
  auth_provider_google_only: {
    message: "This account was registered with Google. Please sign in with Google.",
  },
  google_admin_blocked: {
    message: "Admin and System Admin accounts must sign in with email and password.",
  },
  google_pending_approval: {
    message: "Your organizer account is waiting for admin approval.",
  },
  google_suspended: {
    message: "This account is suspended. Please contact support.",
  },
  google_unverified_email: {
    message: "Your Google account email must be verified to continue.",
  },
  google_denied: {
    message: "Google sign-in was cancelled. You can try again whenever you're ready.",
  },
  google_disabled: {
    message: "Google sign-in is currently disabled.",
  },
  google_failed: {
    message: "We couldn't complete Google sign-in. Please try again.",
  },
  google_unauthorized: {
    message: "We couldn't sign you in with Google. Please try again.",
  },
};

/**
 * Displays a clear error banner when Google OAuth redirects back with `?error=...`.
 */
export function GoogleAuthErrorBanner({ className }: { className?: string }) {
  const [searchParams] = useSearchParams();
  const code = searchParams.get("error");

  if (!code) return null;

  const copy = GOOGLE_AUTH_ERRORS[code];
  if (!copy) return null;

  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-400" aria-hidden />
      <div className="flex flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <span>{copy.message}</span>
        {copy.actionTo && copy.actionLabel && (
          <Link
            to={copy.actionTo}
            className="font-semibold text-accent underline underline-offset-4 hover:text-accent/80"
          >
            {copy.actionLabel}
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Renders a Google OAuth button only when the backend has `GOOGLE_AUTH=true`
 * in `.env` or `.env.docker` (exposed via `/api/v1/platform/settings`).
 */
export function GoogleAuthButton({
  role,
  intent,
  label,
  dividerLabel = "Or",
  className,
}: GoogleAuthButtonProps) {
  const { settings, isPending } = usePlatformSettings();
  const online = useOnline();

  // Hold the space until we know, so the form below doesn't move under someone's
  // click and send them to Google instead of the field they picked.
  if (isPending) {
    return (
      <div aria-hidden className={cn("flex flex-col gap-3", className)}>
        <div className="h-4" />
        <div className="h-12" />
      </div>
    );
  }
  if (!settings.google_auth_enabled) return null;

  const href = googleAuthRedirectUrl(role, intent);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-3 text-xs text-line-dim">
        <span className="h-px flex-1 bg-line/12" aria-hidden />
        <span>{dividerLabel}</span>
        <span className="h-px flex-1 bg-line/12" aria-hidden />
      </div>
      <a
        href={online ? href : undefined}
        aria-disabled={!online}
        onClick={(e) => {
          if (!online) e.preventDefault();
        }}
        className={cn(
          "inline-flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-line/18 bg-court-deep/60 px-5 text-sm font-semibold text-line transition-colors hover:border-line/35 hover:bg-court-raised",
          !online && "pointer-events-none opacity-50",
        )}
      >
        <svg viewBox="0 0 24 24" className="size-4.5 shrink-0" aria-hidden>
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.28A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28a12 12 0 0 0 0 10.76l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>{label}</span>
      </a>
    </div>
  );
}
