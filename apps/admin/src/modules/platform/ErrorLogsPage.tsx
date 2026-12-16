import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  CheckCircle2,
  Copy,
  Globe,
  Search,
  Server,
  ShieldAlert,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ErrorLog, ErrorLogDetail } from "@courtflex/api";
import { useClearErrorLogs, useDeleteErrorLog, useErrorLog, useErrorLogs } from "@courtflex/api";
import { Button, cn, EmptyState, ErrorState, Field, Input, Select, Sheet, Skeleton, useToast } from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { Pager } from "../../shared/pagination";

const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" });

function stamp(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : when.format(date);
}

/** Severity look: red for real errors, amber for warnings, grey for info. */
const levelMeta: Record<string, { badge: string; icon: LucideIcon }> = {
  error: { badge: "border-signal-red/35 bg-signal-red/10 text-signal-red", icon: ShieldAlert },
  critical: { badge: "border-signal-red/35 bg-signal-red/10 text-signal-red", icon: ShieldAlert },
  alert: { badge: "border-signal-red/35 bg-signal-red/10 text-signal-red", icon: ShieldAlert },
  emergency: { badge: "border-signal-red/35 bg-signal-red/10 text-signal-red", icon: ShieldAlert },
  warning: { badge: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber", icon: TriangleAlert },
  info: { badge: "border-line/15 bg-court-raised/40 text-line-dim", icon: CheckCircle2 },
};

function levelBadge(level: string) {
  return levelMeta[level.toLowerCase()] ?? { badge: "border-line/15 bg-court-raised/40 text-line-dim", icon: TriangleAlert };
}

const levels: Array<{ value: string; label: string }> = [
  { value: "", label: "All levels" },
  { value: "error", label: "Error" },
  { value: "critical", label: "Critical" },
  { value: "warning", label: "Warning" },
  { value: "info", label: "Info" },
];

/** One captured error: what happened, where, and its copyable ID. */
function ErrorRow({ log, onOpen }: { log: ErrorLog; onOpen: (id: number) => void }) {
  const toast = useToast();
  const { badge, icon: Icon } = levelBadge(log.level);

  return (
    <li className="app-card min-w-0 p-4">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl border", badge)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => onOpen(log.id)} className="block w-full truncate text-left text-sm font-semibold hover:underline">
            {log.message}
          </button>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-line-dim">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[0.6rem] font-bold tracking-wide uppercase",
                log.source === "frontend"
                  ? "border-ball/30 bg-ball/10 text-accent"
                  : "border-line/15 bg-court-raised/40 text-line-dim",
              )}
            >
              {log.source === "frontend" ? <Globe className="size-3" aria-hidden /> : <Server className="size-3" aria-hidden />}
              {log.source}
            </span>
            <span className="font-mono">{log.public_id}</span>
            {log.user && <span>· {log.user.email}</span>}
            <span>· {stamp(log.occurred_at)}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Copy error ID ${log.public_id}`}
            onClick={() => {
              void navigator.clipboard.writeText(log.public_id);
              toast({ tone: "success", message: "Error ID copied." });
            }}
          >
            <Copy className="size-4" aria-hidden />
            Copy ID
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onOpen(log.id)}>
            View
          </Button>
        </div>
      </div>
    </li>
  );
}

function DetailSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  // A null id keeps the detail query disabled while the sheet is closed.
  const { data, isPending, error } = useErrorLog(id);
  const deleteLog = useDeleteErrorLog();
  const toast = useToast();
  const log = data as ErrorLogDetail | undefined;

  const copy = async (value: string | null, label: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    toast({ tone: "success", message: `${label} copied.` });
  };

  return (
    <Sheet open={id !== null} onClose={onClose} title="Error detail">
      {isPending ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={onClose} />
      ) : log ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.65rem] font-bold uppercase", levelBadge(log.level).badge)}>
              {log.level}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-raised/40 px-2.5 py-1 text-[0.65rem] font-bold uppercase text-line-dim">
              {log.source === "frontend" ? <Globe className="size-3" aria-hidden /> : <Server className="size-3" aria-hidden />}
              {log.source}
            </span>
            <button
              type="button"
              onClick={() => void copy(log.public_id, "Error ID")}
              className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-raised/40 px-2.5 py-1 font-mono text-xs hover:border-ball/40"
              title="Copy error ID"
            >
              {log.public_id}
              <Copy className="size-3.5" aria-hidden />
            </button>
          </div>

          <div>
            <h3 className="text-sm font-bold">Message</h3>
            <p className="mt-1 rounded-xl border border-line/10 bg-court-deep/40 p-3 text-sm break-words">{log.message}</p>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-xs">
            {[
              ["Exception", log.exception_class ?? "—"],
              ["Location", log.file ? `${log.file}${log.line != null ? `:${log.line}` : ""}` : "—"],
              ["URL", log.url ?? "—"],
              ["Method", log.http_method ?? "—"],
              ["IP", log.ip_address ?? "—"],
              ["User", log.user?.email ?? "—"],
              ["Occurred", stamp(log.occurred_at)],
              ["Request ID", log.request_id ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line/10 bg-court-deep/35 p-2.5">
                <dt className="text-line-dim">{label}</dt>
                <dd className="mt-0.5 truncate font-semibold" title={String(value)}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {log.context && Object.keys(log.context).length > 0 && (
            <div>
              <h3 className="text-sm font-bold">Context</h3>
              <pre className="mt-1 max-h-40 overflow-auto rounded-xl border border-line/10 bg-court-deep/40 p-3 text-xs break-words whitespace-pre-wrap">
                {JSON.stringify(log.context, null, 2)}
              </pre>
            </div>
          )}

          {log.stack_trace && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Stack trace</h3>
                <Button variant="ghost" size="sm" onClick={() => void copy(log.stack_trace, "Stack trace")}>
                  <Copy className="size-4" aria-hidden />
                  Copy stack
                </Button>
              </div>
              <pre className="mt-1 max-h-72 overflow-auto rounded-xl border border-line/10 bg-court-deep/40 p-3 text-xs break-words whitespace-pre-wrap">
                {log.stack_trace}
              </pre>
            </div>
          )}

          <div className="flex justify-between gap-2 border-t border-line/10 pt-4">
            <Button
              variant="danger"
              loading={deleteLog.isPending}
              onClick={() =>
                deleteLog.mutate(log.id, {
                  onSuccess: () => {
                    toast({ tone: "success", message: "Error entry deleted." });
                    onClose();
                  },
                  onError: (err) => toast({ tone: "error", message: err.message }),
                })
              }
            >
              <Trash2 className="size-4" aria-hidden />
              Delete entry
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

function ClearSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const clear = useClearErrorLogs();
  const toast = useToast();
  const [confirmation, setConfirmation] = useState("");

  return (
    <Sheet open={open} onClose={onClose} title="Clear the error log">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-line-dim">
          This permanently deletes <strong className="text-line">every error entry</strong> — backend and frontend.
          Filter first if you only want to clear one source or level.
        </p>
        <Field label={`Type CLEAR to confirm`}>
          {({ id }) => (
            <Input
              id={id}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="CLEAR"
              autoComplete="off"
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={confirmation.trim().toUpperCase() !== "CLEAR"}
            loading={clear.isPending}
            onClick={() =>
              clear.mutate(
                {},
                {
                  onSuccess: (result) => {
                    toast({ tone: "success", message: `Cleared ${result.deleted_count} error entries.` });
                    setConfirmation("");
                    onClose();
                  },
                  onError: (err) => toast({ tone: "error", message: err.message }),
                },
              )
            }
          >
            <Trash2 className="size-4" aria-hidden />
            Clear everything
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

export function ErrorLogsPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.trunc(Number(params.get("page")) || 1));
  const search = params.get("q") ?? "";
  const source = (params.get("source") ?? "") as "" | "backend" | "frontend";
  const level = params.get("level") ?? "";

  const query = useErrorLogs({ page, per_page: 20, search, source, level });
  const [openId, setOpenId] = useState<number | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(search);

  const rows = query.data?.items ?? [];
  const stats = query.data?.stats;
  const pagination = query.data?.pagination;

  // Filter changes live in the address (?q=, ?source=, ?level=) so they survive a reload.
  const setFilter = (key: string, value: string) => {
    setParams(() => {
      const next = new URLSearchParams(window.location.search);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete("page");
      return next;
    });
  };

  const setPage = (next: number) =>
    setParams(() => {
      const nextParams = new URLSearchParams(window.location.search);
      if (next > 1) nextParams.set("page", String(next));
      else nextParams.delete("page");
      return nextParams;
    });

  const sourceLabel = source === "" ? "all sources" : `${source} only`;
  const totalPages = pagination?.last_page ?? 1;

  const hero = useMemo(
    () => [
      { label: "Stored errors", value: stats ? String(stats.total) : "—" },
      { label: "Last 24 hours", value: stats ? String(stats.last_24h) : "—" },
      { label: "Backend / Frontend (24h)", value: stats ? `${stats.backend.last_24h} / ${stats.frontend.last_24h}` : "—" },
    ],
    [stats],
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <TriangleAlert className="size-3.5" aria-hidden />
                Observability
              </p>
              <h1 className="app-page-title mt-2">Error logs</h1>
              <p className="mt-1.5 max-w-2xl text-sm text-line-dim">
                Every backend exception and frontend crash, captured with its own error ID. View the full
                stack, copy an ID for bug reports, and clear entries once they're handled.
              </p>
            </div>
            <Button variant="danger" size="sm" className="shrink-0" onClick={() => setClearOpen(true)}>
              <Trash2 className="size-4" aria-hidden />
              Clear errors
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {hero.map((stat) => (
              <HeroStat key={stat.label} label={stat.label} value={stat.value} />
            ))}
          </div>
        </div>
      </section>

      <section className="app-card flex flex-wrap items-end gap-3 p-4">
        <form
          className="flex min-w-56 flex-1 items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setFilter("q", searchDraft.trim());
          }}
        >
          <Field label="Search" className="flex-1">
            {({ id }) => (
              <Input
                id={id}
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Message, exception, file, error ID…"
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" className="mb-0.5">
            <Search className="size-4" aria-hidden />
            Search
          </Button>
        </form>
        <Field label="Source" className="w-40">
          {({ id }) => (
            <Select id={id} value={source} onChange={(e) => setFilter("source", e.target.value)}>
              <option value="">All sources</option>
              <option value="backend">Backend</option>
              <option value="frontend">Frontend</option>
            </Select>
          )}
        </Field>
        <Field label="Level" className="w-40">
          {({ id }) => (
            <Select id={id} value={level} onChange={(e) => setFilter("level", e.target.value)}>
              {levels.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </section>

      {query.isPending ? (
        <div className="grid gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : query.error ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No errors recorded"
          body={`Nothing matched ${sourceLabel}${level ? ` at ${level} level` : ""}${search ? ` for “${search}”` : ""}. The app is clean. 🎉`}
        />
      ) : (
        <>
          <ul className="grid min-w-0 gap-3">
            {rows.map((log) => (
              <ErrorRow key={log.id} log={log} onOpen={setOpenId} />
            ))}
          </ul>
          {pagination && totalPages > 1 && (
            <Pager
              page={page}
              pages={totalPages}
              total={pagination.total}
              from={(page - 1) * pagination.per_page + 1}
              to={Math.min(page * pagination.per_page, pagination.total)}
              unit="errors"
              onPage={setPage}
              label="Error pages"
            />
          )}
        </>
      )}

      <DetailSheet id={openId} onClose={() => setOpenId(null)} />
      <ClearSheet open={clearOpen} onClose={() => setClearOpen(false)} />
    </div>
  );
}
