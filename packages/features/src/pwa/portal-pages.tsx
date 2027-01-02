import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { ErrorState, Skeleton } from "@courtflex/ui";

type LoadPage = () => Promise<ComponentType>;

/** Every page a portal loads on demand, so all of them can be fetched ahead for offline use. */
const pages: LoadPage[] = [];

const RELOADED_AT = "courtflex-page-reload";
const RELOAD_AGAIN_AFTER_MS = 60_000;

/**
 * A page downloaded when someone opens it.
 *
 * `lazyPage(() => import("./BookingsPage").then((m) => m.BookingsPage))`
 */
export function lazyPage(load: LoadPage) {
  pages.push(load);
  return Object.assign(
    lazy(() => openPage(load)),
    { load },
  );
}

/**
 * Loads a page someone opened. A missing file usually means CourtFlex was updated while this
 * tab stayed open, so the tab reloads once to get the new version at the same address. Changes
 * waiting to sync are stored on the device and stay there. Without internet, or when reloading
 * didn't help, the page says so and the rest of the portal keeps working.
 */
export async function openPage(
  load: LoadPage,
  reload: () => void = () => window.location.reload(),
): Promise<{ default: ComponentType }> {
  try {
    return { default: await load() };
  } catch {
    if (navigator.onLine && mayReload()) {
      reload();
      // Keep the placeholder until the browser leaves.
      return new Promise(() => undefined);
    }
    return { default: PageNotLoaded };
  }
}

/** Once a minute at most, so a file that really is missing can't reload the tab forever. */
function mayReload(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0);
    if (Date.now() - last < RELOAD_AGAIN_AFTER_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    return true;
  } catch {
    // Storage blocked: without a record of the last reload, don't risk a loop.
    return false;
  }
}

function PageNotLoaded() {
  return (
    <ErrorState
      message={
        navigator.onLine
          ? "This page didn't load. Try again in a moment."
          : "This page isn't saved on this device yet. Connect to the internet, then try again."
      }
      onRetry={() => window.location.reload()}
    />
  );
}

/** Holds the page's place inside a layout while its file downloads, so nothing jumps. */
export function PageSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div role="status" className="min-h-[80vh] space-y-6">
          <span className="sr-only">Loading page</span>
          <Skeleton className="h-10 w-56 max-w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

const whenIdle = () =>
  new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 50);
  });

/**
 * Downloads every page not opened yet, one at a time so it never competes with what the person
 * is doing. Returns how many couldn't be downloaded.
 */
export async function loadAllPages({ background }: { background: boolean }): Promise<{ failed: number }> {
  let failed = 0;
  for (const load of pages) {
    if (background) await whenIdle();
    await load().catch(() => {
      failed += 1;
    });
  }
  return { failed };
}
