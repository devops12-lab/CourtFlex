import { useEffect, useState } from "react";
import { ShieldCheck, Sparkles, TrendingUp } from "lucide-react";
import { Button, cn, Sheet } from "@courtflex/ui";
import { CURRENT_PATCH_VERSION, PATCH_RELEASES, type PatchCategory } from "./releases";

const SEEN_KEY = "cf-whats-new-seen";

function hasUnreadPatch(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) !== CURRENT_PATCH_VERSION;
  } catch {
    return false;
  }
}

function markPatchSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, CURRENT_PATCH_VERSION);
  } catch {
    // Ignore storage restrictions.
  }
}

const openListeners = new Set<() => void>();

/** Programmatically opens the "What's new" sheet (e.g. from Ctrl+K Quick Jump). */
export function openWhatsNew(): void {
  for (const listener of openListeners) listener();
}

const categoryBadge: Record<PatchCategory, { label: string; className: string; icon: typeof Sparkles }> = {
  new: {
    label: "New",
    className: "border-ball/35 bg-ball/12 text-accent",
    icon: Sparkles,
  },
  improved: {
    label: "Improved",
    className: "border-field/35 bg-field/12 text-success",
    icon: TrendingUp,
  },
  security: {
    label: "Security",
    className: "border-sky-400/35 bg-sky-400/12 text-sky-300",
    icon: ShieldCheck,
  },
};

/**
 * "What's new" button + changelog sheet available to every role across all portals.
 * Displays a subtle unread dot until the user views the current patch notes.
 */
export function WhatsNewButton({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);

  useEffect(() => {
    setUnread(hasUnreadPatch());
    const onOpen = () => {
      markPatchSeen();
      setUnread(false);
      setOpen(true);
    };
    openListeners.add(onOpen);
    return () => {
      openListeners.delete(onOpen);
    };
  }, []);

  const handleOpen = () => {
    markPatchSeen();
    setUnread(false);
    setOpen(true);
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={handleOpen}
          aria-label="What's new"
          title={`What's new in v${CURRENT_PATCH_VERSION}`}
          className={cn(
            "relative grid size-10 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim transition-colors hover:border-line/30 hover:text-line",
            className,
          )}
        >
          <Sparkles className="size-4 text-accent" aria-hidden />
          {unread && (
            <span
              aria-label="Unread updates"
              className="absolute top-1.5 right-1.5 size-2 rounded-full bg-ball ring-2 ring-court-surface"
            />
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpen}
          className={cn(
            "relative flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-line/15 bg-court-deep/40 px-3 text-xs font-semibold text-line-dim transition-colors hover:border-line/30 hover:bg-court-raised/50 hover:text-line",
            className,
          )}
        >
          <Sparkles className="size-3.5 text-accent" aria-hidden />
          <span>What&apos;s new</span>
          {unread && (
            <span className="inline-flex items-center rounded-full bg-ball/20 px-1.5 py-0.5 text-[0.58rem] font-bold tracking-wide text-accent uppercase">
              v{CURRENT_PATCH_VERSION}
            </span>
          )}
        </button>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="What's new in CourtFlex"
        description={`Patch notes and highlights · Latest v${CURRENT_PATCH_VERSION}`}
        footer={
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => setOpen(false)}>
              Got it
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          {PATCH_RELEASES.map((release) => (
            <article key={release.version} className="flex flex-col gap-4">
              <div className="rounded-2xl border border-ball/25 bg-linear-to-br from-ball/12 via-court-raised/50 to-court-deep/40 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-ball px-2.5 py-0.5 text-[0.65rem] font-extrabold text-ball-ink">
                    v{release.version}
                  </span>
                  <span className="text-xs font-medium text-line-dim">{release.date}</span>
                </div>
                <h3 className="mt-2 text-base font-extrabold tracking-[-0.02em] text-line">
                  {release.headline}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-line-dim">{release.summary}</p>
              </div>

              <ul className="flex flex-col gap-2.5">
                {release.items.map((item) => {
                  const badge = categoryBadge[item.category];
                  const Icon = badge.icon;
                  return (
                    <li
                      key={item.title}
                      className="rounded-2xl border border-line/10 bg-court-deep/35 p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6rem] font-bold tracking-wide uppercase",
                            badge.className,
                          )}
                        >
                          <Icon className="size-3" aria-hidden />
                          {badge.label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-line">{item.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-line-dim">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      </Sheet>
    </>
  );
}
