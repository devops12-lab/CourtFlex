import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudCog, Smartphone } from "lucide-react";
import { fetchAndStoreConflicts, useMe, useSyncHealth } from "@courtflex/api";
import { ConflictResolutionPanel } from "@courtflex/features";
import { cn, EmptyState, ErrorState, Skeleton } from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";

const REASONS: Record<string, string> = {
  slot_taken: "Court time taken",
  desk_refused: "Desk couldn't record it",
  held_by_other_device: "Another device ran the event",
  bracket_changed: "Draw came out differently",
  state_changed: "Changed in the meantime",
  version_mismatch: "Changed on another device",
  record_deleted: "Removed",
  score_divergence: "Scored on two devices",
  court_unavailable: "Court unavailable",
  payment_verification_required: "Non-cash payment offline",
};

const ago = (at: string | null) => {
  if (!at) return "never";
  const minutes = Math.round((Date.now() - new Date(at).getTime()) / 60_000);
  if (minutes < 60) return `${Math.max(0, minutes)} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
};

/**
 * Offline sync for Admins: how devices' changes fared over the last day, what is waiting for
 * review and why, devices still holding unsent work, and the conflicts themselves to settle.
 * Each choice is recorded in the audit log with the Admin's name.
 */
export function SyncHealthPage() {
  const health = useSyncHealth();
  const me = useMe();
  const qc = useQueryClient();
  const conflicts = useQuery({
    queryKey: ["admin", "sync-conflicts", me.data?.id],
    queryFn: () => fetchAndStoreConflicts(me.data!.id),
    enabled: !!me.data?.id,
  });

  const h = health.data;
  const rate = h ? `${Math.round(h.operations.applied_rate * 100)}%` : "—";

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-6">
          <div className="min-w-0">
            <p className="app-eyebrow">
              <CloudCog className="size-3.5" aria-hidden />
              Observability
            </p>
            <h1 className="app-page-title mt-2">Offline sync</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-line-dim">
              Changes made without internet at venues and events: how they fared over the last day, what needs
              a decision, and devices still holding work that hasn't reached CourtFlex.
              {h &&
                !h.sync_enabled &&
                " Offline sync is turned off on the server, so devices keep their changes until it's on."}
            </p>
          </div>
          <dl className="grid gap-3 sm:grid-cols-4">
            <HeroStat label="Changes (24h)" value={h ? String(h.operations.total) : "—"} />
            <HeroStat label="Accepted" value={rate} />
            <HeroStat label="Waiting for review" value={h ? String(h.open_conflicts.total) : "—"} />
            <HeroStat
              label="Devices holding work"
              value={h ? String(h.devices_with_unsent_work.length) : "—"}
            />
          </dl>
        </div>
      </section>

      {health.isPending ? (
        <Skeleton className="h-40" />
      ) : health.error ? (
        <ErrorState message={health.error.message} onRetry={() => void health.refetch()} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="app-card p-4 sm:p-5" aria-labelledby="sync-reasons">
            <h2 id="sync-reasons" className="text-sm font-bold">
              Why changes are waiting
            </h2>
            {h!.open_conflicts.by_reason.length === 0 ? (
              <p className="mt-2 text-sm text-line-dim">Nothing is waiting for review.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {h!.open_conflicts.by_reason.map((r) => (
                  <li key={r.reason} className="flex items-baseline justify-between gap-3">
                    <span>{REASONS[r.reason] ?? r.reason.replace(/_/g, " ")}</span>
                    <span className="shrink-0 text-xs text-line-dim">
                      <strong className="text-line tabular-nums">{r.total}</strong> · oldest {ago(r.oldest)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {h!.operations.problems_by_type.length > 0 && (
              <>
                <h3 className="mt-4 text-xs font-bold text-line-dim uppercase">
                  Not accepted in the last day
                </h3>
                <ul className="mt-2 flex flex-col gap-1 text-xs">
                  {h!.operations.problems_by_type.map((p) => (
                    <li key={`${p.entity_type}-${p.status}`} className="flex justify-between gap-3">
                      <span>
                        {p.entity_type.replace(/_/g, " ")} · {p.status}
                      </span>
                      <span className="tabular-nums">{p.total}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="app-card p-4 sm:p-5" aria-labelledby="sync-devices">
            <h2 id="sync-devices" className="text-sm font-bold">
              Devices holding unsent work
            </h2>
            {h!.devices_with_unsent_work.length === 0 ? (
              <p className="mt-2 text-sm text-line-dim">Every device that reported has sent everything.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {h!.devices_with_unsent_work.map((d) => (
                  <li key={`${d.user?.id}-${d.device_id}`} className="flex items-start gap-2 text-sm">
                    <Smartphone
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        d.stale ? "text-signal-amber" : "text-line-dim",
                      )}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {d.user?.name ?? "Unknown"} · {d.device_name ?? d.platform ?? "device"}
                      </p>
                      <p className="text-xs text-line-dim">
                        {d.pending} waiting · {d.failed} not saved · {d.conflicts} to review · seen{" "}
                        {ago(d.last_seen_at)}
                        {d.stale && " · not heard from in a day"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <section aria-labelledby="sync-conflicts" className="flex flex-col gap-3">
        <h2 id="sync-conflicts" className="text-base font-bold">
          Changes to review
        </h2>
        {conflicts.isPending ? (
          <Skeleton className="h-32" />
        ) : conflicts.error ? (
          <ErrorState message={conflicts.error.message} onRetry={() => void conflicts.refetch()} />
        ) : conflicts.data.length === 0 ? (
          <EmptyState
            title="Nothing to review"
            body="Every change from offline devices reached CourtFlex or was settled."
          />
        ) : (
          <ConflictResolutionPanel
            conflicts={conflicts.data}
            onResolved={() => {
              void conflicts.refetch();
              void qc.invalidateQueries({ queryKey: ["admin", "sync-health"] });
            }}
          />
        )}
      </section>
    </div>
  );
}
