import { useCallback, useEffect, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { CloudDownload, CloudOff, MonitorSmartphone, RefreshCw } from "lucide-react";
import {
  ApiError,
  getEventReadiness,
  isOfflineSyncEnabled,
  prepareForOffline,
  refreshHold,
  subscribePreparedEvents,
  takeHold,
  useMe,
  type EventReadiness,
  type PreparedKind,
  type ReadinessState,
} from "@courtflex/api";
import { Button, cn, ConfirmSheet, useOnline } from "@courtflex/ui";
import { savePortalPages } from "../pwa/portal-shell";
import { useSyncStatus } from "./useSyncStatus";

/**
 * Refreshes every saved query for this event (its id or slug is one of the key's parts),
 * so each page shows it offline. Returns how many failed, refusals included.
 */
export async function refreshEventQueries(qc: QueryClient, ids: string[]): Promise<{ failed: number }> {
  const matches = (key: readonly unknown[]) =>
    key.some((part) => typeof part === "string" && ids.includes(part));
  await qc.refetchQueries({ predicate: (q) => matches(q.queryKey) }).catch(() => undefined);
  const failed = qc
    .getQueryCache()
    .findAll({ predicate: (q) => matches(q.queryKey) })
    .filter((q) => q.state.status === "error").length;
  return { failed };
}

/** Readiness of one event on this device, and the action that prepares it. */
export function usePrepareForOffline(input: {
  kind: PreparedKind;
  id: string;
  title: string;
  /** The event's current last change, when the page has it, so a change since download shows as outdated. */
  serverUpdatedAt?: string | null;
  /** Extra downloads for this event beyond its saved queries (for example a venue's other screens). */
  extra?: (qc: QueryClient) => Promise<{ failed: number }>;
  /** Other identifiers the event's queries use, such as a tournament's slug. */
  aliases?: string[];
  /** The person runs this event, so preparing also makes this device the one that runs it offline. */
  runsEvent?: boolean;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const sync = useSyncStatus();
  const userId = me.data?.id;
  const [readiness, setReadiness] = useState<EventReadiness | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { kind, id, title, serverUpdatedAt, extra, runsEvent = false } = input;
  const aliases = (input.aliases ?? []).join("|");

  const reload = useCallback(() => {
    if (!userId || !isOfflineSyncEnabled()) return;
    void getEventReadiness(userId, kind, id, serverUpdatedAt).then(setReadiness);
  }, [userId, kind, id, serverUpdatedAt]);

  // Refresh when anything is prepared, and when queued changes are sent or added.
  useEffect(() => subscribePreparedEvents(reload), [reload]);
  useEffect(reload, [reload, sync.pendingCount, sync.lastSyncedAt]);

  // Online, check who runs it now: someone may have taken over from another device.
  useEffect(() => {
    if (!userId || !runsEvent || kind === "venue" || !isOfflineSyncEnabled()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    void refreshHold(userId, kind, id).then(reload);
  }, [userId, runsEvent, kind, id, reload]);

  const takeOver = async () => {
    if (!userId || kind === "venue") return;
    setError(null);
    try {
      await takeHold(userId, kind, id, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't take over. Try again.");
    }
    reload();
  };

  const prepare = async () => {
    if (!userId) return;
    setError(null);
    try {
      const result = await prepareForOffline({
        userId,
        kind,
        id,
        title,
        runsEvent,
        refreshPages: async () => {
          const own = await refreshEventQueries(qc, [id, ...aliases.split("|").filter(Boolean)]);
          const more = extra ? await extra(qc) : { failed: 0 };
          const pages = await savePortalPages();
          return { failed: own.failed + more.failed + pages.failed };
        },
      });
      setReadiness(result);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error ? err.message : "Couldn't download it. Try again.",
      );
      reload();
    }
  };

  return { readiness, prepare, takeOver, error, enabled: isOfflineSyncEnabled() && !!userId };
}

/** The readiness labels and colors, shared with the sync center. */
export const READINESS_TEXT: Record<ReadinessState, { label: string; tone: string }> = {
  not_prepared: { label: "Not ready offline", tone: "border-signal-amber/40 text-signal-amber" },
  downloading: { label: "Downloading…", tone: "border-ball/40 text-accent" },
  ready: { label: "Ready offline", tone: "border-success/40 text-success" },
  incomplete: { label: "Offline data incomplete", tone: "border-signal-red/45 text-signal-red" },
  outdated: { label: "Offline data outdated", tone: "border-signal-amber/40 text-signal-amber" },
  pending_sync: { label: "Changes waiting to sync", tone: "border-ball/40 text-accent" },
};

function describe(readiness: EventReadiness | null, noun: string): string {
  const prepared = readiness?.prepared;
  const when = prepared
    ? new Date(prepared.preparedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : "";
  const counts =
    prepared && prepared.matches !== null
      ? ` ${prepared.matches} ${prepared.matches === 1 ? "match" : "matches"}, ${prepared.participants ?? 0} ${prepared.participants === 1 ? "player" : "players"}.`
      : "";
  switch (readiness?.state ?? "not_prepared") {
    case "downloading":
      return `Saving this ${noun} on this device…`;
    case "ready":
      return `Saved on this device ${when}.${counts} It keeps working if the internet drops.`;
    case "incomplete":
      return "Some of it didn't download. Prepare again while you're online, before the internet drops.";
    case "outdated":
      return `Saved ${when}. Prepare again while you're online to get the latest.`;
    case "pending_sync":
      return `${readiness?.pendingChanges ?? 0} ${readiness?.pendingChanges === 1 ? "change" : "changes"} made here will be sent when you're back online.`;
    default:
      return `Save this ${noun} on this device so it keeps working if the internet drops.`;
  }
}

/** "Prepare for offline use" for one event or venue, with how ready it is now. */
export function PrepareOffline({
  kind,
  id,
  title,
  serverUpdatedAt,
  extra,
  aliases,
  runsEvent = false,
  noun = kind === "venue" ? "venue" : kind === "tournament" ? "tournament" : "session",
  className,
}: {
  kind: PreparedKind;
  id: string;
  title: string;
  serverUpdatedAt?: string | null;
  extra?: (qc: QueryClient) => Promise<{ failed: number }>;
  aliases?: string[];
  /** The person runs this event: show which device runs it offline, and let them take it over. */
  runsEvent?: boolean;
  noun?: string;
  className?: string;
}) {
  const online = useOnline();
  const [confirming, setConfirming] = useState(false);
  const { readiness, prepare, takeOver, error, enabled } = usePrepareForOffline({
    kind,
    id,
    title,
    serverUpdatedAt,
    extra,
    aliases,
    runsEvent,
  });
  if (!enabled) return null;
  const state = readiness?.state ?? "not_prepared";
  const text = READINESS_TEXT[state];
  const busy = state === "downloading";

  return (
    <section
      aria-label={`Offline use: ${title}`}
      data-guide="offline"
      className={cn(
        "app-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/50 text-line-dim">
          {online ? (
            <CloudDownload className="size-4" aria-hidden />
          ) : (
            <CloudOff className="size-4" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            Offline use
            <span
              role="status"
              className={cn(
                "inline-flex h-6 items-center rounded-full border px-2 text-2xs font-bold",
                text.tone,
              )}
            >
              {text.label}
            </span>
          </p>
          <p className="mt-1 text-xs leading-5 text-line-dim">{describe(readiness, noun)}</p>
          {runsEvent && readiness?.prepared && <HoldLine readiness={readiness} noun={noun} />}
          {runsEvent && online && readiness?.hold?.holder && !readiness.hold.heldHere && (
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => setConfirming(true)}>
              Run it on this device instead
            </Button>
          )}
          {error && (
            <p role="alert" className="mt-1 text-xs font-medium text-signal-red">
              {error}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
        <Button
          size="sm"
          variant={state === "ready" ? "secondary" : "primary"}
          loading={busy}
          disabled={!online || busy}
          onClick={() => void prepare()}
        >
          <RefreshCw className="size-3.5" aria-hidden />
          {state === "not_prepared" ? "Prepare for offline use" : "Update offline copy"}
        </Button>
        {!online && <span className="text-2xs text-line-dim">Connect to the internet to download.</span>}
      </div>
      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Run this ${noun} on this device?`}
        body={`${readiness?.hold?.holder?.userName ?? "The other device"}'s ${readiness?.hold?.holder?.deviceLabel ?? "device"} stops running it offline. Anything changed there without internet comes to you for review instead of being applied. CourtFlex records the switch.`}
        confirmLabel="Run it here"
        danger={false}
        onConfirm={() => {
          setConfirming(false);
          void takeOver();
        }}
      />
    </section>
  );
}

/** Which device runs the event offline. */
function HoldLine({ readiness, noun }: { readiness: EventReadiness; noun: string }) {
  const hold = readiness.hold;
  const since = hold?.holder?.since
    ? new Date(hold.holder.since).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : null;
  const text = hold?.heldHere
    ? `This device runs the ${noun} offline. Other devices can see it, but can't change it without internet.`
    : hold?.holder
      ? `${hold.holder.userName} runs it offline on ${hold.holder.deviceLabel ?? "another device"}${since ? ` since ${since}` : ""}. Here it's view-only without internet.`
      : `No device runs this ${noun} offline yet. Prepare it to run it here.`;
  return (
    <p
      className={cn(
        "mt-1 flex items-start gap-1.5 text-xs leading-5",
        hold?.heldHere ? "text-success" : "text-line-dim",
      )}
    >
      <MonitorSmartphone className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {text}
    </p>
  );
}
