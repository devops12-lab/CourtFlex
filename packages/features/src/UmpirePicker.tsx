import { AlertTriangle, Check, Search, UserCheck } from "lucide-react";
import type { UmpireCandidate, UmpireHistoryEntry } from "@courtflex/api";
import { cn, Input } from "@courtflex/ui";

/** Search for a person and pick them as umpire, or leave it to the host. */
export function UmpirePicker({
  inputId,
  search,
  onSearch,
  candidates,
  pending,
  error,
  selectedId,
  onSelect,
  defaultLabel,
}: {
  inputId: string;
  search: string;
  onSearch: (value: string) => void;
  candidates: UmpireCandidate[];
  pending: boolean;
  error?: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Who scores when no umpire is picked, e.g. "Host (default)". */
  defaultLabel: string;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor={inputId} className="text-xs font-semibold text-line">
        Umpire
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-line-dim"
          aria-hidden
        />
        <Input
          id={inputId}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Name or full email address"
          className="pl-9"
        />
      </div>

      <div className="max-h-56 overflow-y-auto rounded-xl border border-line/12 bg-court-deep/25 p-1">
        <Option selected={selectedId === null} onClick={() => onSelect(null)}>
          <span>{defaultLabel}</span>
        </Option>

        {pending ? (
          <p className="px-3 py-3 text-center text-xs text-line-dim">Loading people…</p>
        ) : error ? (
          <p role="alert" className="px-3 py-3 text-center text-xs text-signal-red">
            {error}
          </p>
        ) : candidates.length === 0 ? (
          <p className="px-3 py-3 text-center text-xs text-line-dim">
            No one found. Try another name or the full email address.
          </p>
        ) : (
          candidates.map((person) => (
            <Option
              key={person.id}
              selected={selectedId === person.id}
              onClick={() => onSelect(person.id)}
              badge={person.role_label}
            >
              <UserCheck className="size-3.5 shrink-0 text-accent" aria-hidden />
              <span className="truncate">{person.name}</span>
            </Option>
          ))
        )}
      </div>
    </div>
  );
}

function Option({
  selected,
  onClick,
  badge,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors",
        selected ? "bg-ball/12 font-semibold text-line" : "text-line/85 hover:bg-court-raised/40",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">{children}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        {badge && (
          <span className="rounded-full border border-line/15 bg-court-raised/50 px-2 py-0.5 text-2xs font-semibold text-line-dim">
            {badge}
          </span>
        )}
        {selected && <Check className="size-3.5 text-accent" aria-hidden />}
      </span>
    </button>
  );
}

/** The umpire has another court at that time. Saving again assigns them anyway. */
export function UmpireOverlapNotice({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-signal-amber/40 bg-signal-amber/8 p-3 text-xs"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-signal-amber" aria-hidden />
      <p>
        <span className="font-semibold text-line">{message}</span>{" "}
        <span className="text-line-dim">Assign them only if they can cover both.</span>
      </p>
    </div>
  );
}

const endReasons: Record<NonNullable<UmpireHistoryEntry["end_reason"]>, string> = {
  removed: "Removed",
  replaced: "Replaced",
  event_completed: "Event ended",
  event_cancelled: "Event cancelled",
};

const shortTime = (value: string | null) =>
  value === null
    ? "?"
    : new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(value));

/** Everyone who umpired, newest first, with when and why each one ended. */
export function UmpireHistory({
  entries,
  showCourt = false,
}: {
  entries: UmpireHistoryEntry[];
  showCourt?: boolean;
}) {
  if (entries.length === 0) return null;
  return (
    <details className="rounded-xl border border-line/12 bg-court-deep/25 px-3 py-2">
      <summary className="cursor-pointer py-1 text-xs font-semibold">
        Umpire history ({entries.length})
      </summary>
      <ul className="mt-1 divide-y divide-line/10">
        {entries.map((entry) => (
          <li key={entry.id} className="py-2 text-xs">
            <p className="font-semibold text-line">
              {entry.umpire.name}
              {showCourt && <span className="font-normal text-line-dim"> · {entry.court_name}</span>}
            </p>
            <p className="mt-0.5 text-line-dim">
              {shortTime(entry.started_at)} to {entry.status === "active" ? "now" : shortTime(entry.ended_at)}
              {entry.end_reason && ` · ${endReasons[entry.end_reason]}`}
              {entry.assigned_by && ` · Assigned by ${entry.assigned_by}`}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
