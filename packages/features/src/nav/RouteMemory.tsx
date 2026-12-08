import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";

export type MemoryShell = "player" | "organizer" | "owner" | "staff" | "admin";

const routeKey = (shell: MemoryShell, userId: string) => `cf-last-route:${shell}:${userId}`;
const searchKey = (shell: MemoryShell, userId: string, pathname: string) =>
  `cf-last-search:${shell}:${userId}:${pathname}`;
const sessionFlagKey = (shell: MemoryShell, userId: string) => `cf-route-restored:${shell}:${userId}`;

/**
 * Form and editing screens are where someone was, not where they meant to go: reopening
 * the app must not drop them back into "Edit profile" or a half-filled create form.
 */
const isEditingScreen = (path: string) =>
  /(^|\/)(new|edit|run|profile|onboarding|verify)(\/|$)/.test(path.replace(/\?.*$/, ""));

/**
 * Remembers both:
 * 1. The last visited page + query params (`?tab=...`, filters) per shell & user,
 *    restoring it automatically when reopening the app in a fresh session/PWA launch.
 * 2. The last query/tab state per individual page (`pathname`), so navigating back to a
 *    tabbed or filtered page from the sidebar/bottom bar restores the tab you left it on.
 */
export function RouteMemory({
  shell,
  userId,
  rootPaths,
  allowedPrefix,
}: {
  shell: MemoryShell;
  userId?: string;
  /** Paths considered the shell's default entry where restoration may occur on fresh open. */
  rootPaths: readonly string[];
  /** Optional prefix check so we never restore an out-of-shell path. */
  allowedPrefix?: string;
}) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const lastPathnameRef = useRef<string | null>(null);

  // 1. Restore last visited route once per browser session when landing on a shell root.
  useEffect(() => {
    if (!userId) return;
    try {
      const flagKey = sessionFlagKey(shell, userId);
      if (window.sessionStorage.getItem(flagKey) === "1") return;
      window.sessionStorage.setItem(flagKey, "1");

      if (!rootPaths.includes(pathname) || search !== "") return;
      const saved = window.localStorage.getItem(routeKey(shell, userId));
      if (!saved || saved === pathname) return;
      if (allowedPrefix && !saved.startsWith(allowedPrefix)) return;
      if (isEditingScreen(saved)) return;
      navigate(saved, { replace: true });
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }, [shell, userId, pathname, search, rootPaths, allowedPrefix, navigate]);

  // 2. When arriving at a page with no query string (e.g. clicking a sidebar link),
  // restore the last saved `?tab=...` / filter query string for that page.
  useEffect(() => {
    if (!userId) return;
    const prevPath = lastPathnameRef.current;
    lastPathnameRef.current = pathname;

    if (prevPath === pathname || search !== "") return;
    if (allowedPrefix && !pathname.startsWith(allowedPrefix)) return;
    try {
      const savedSearch = window.localStorage.getItem(searchKey(shell, userId, pathname));
      if (savedSearch && savedSearch.startsWith("?")) {
        navigate(`${pathname}${savedSearch}`, { replace: true });
      }
    } catch {
      // Ignore storage errors.
    }
  }, [shell, userId, pathname, search, allowedPrefix, navigate]);

  // 3. Continuously persist current route and per-page query/tab params.
  useEffect(() => {
    if (!userId) return;
    const full = `${pathname}${search}`;
    if (allowedPrefix && !full.startsWith(allowedPrefix)) return;
    try {
      window.localStorage.setItem(routeKey(shell, userId), full);
      if (search) {
        window.localStorage.setItem(searchKey(shell, userId, pathname), search);
      } else {
        window.localStorage.removeItem(searchKey(shell, userId, pathname));
      }
    } catch {
      // Ignore storage quota errors.
    }
  }, [shell, userId, pathname, search, allowedPrefix]);

  return null;
}
