import { useDeferredValue, useId, useState } from "react";
import { Plus, X } from "lucide-react";
import type { SessionDetail } from "@courtflex/api";
import { useAddCoHost, usePlayerDirectory, useRemoveCoHost } from "@courtflex/api";
import { Button, Input, useOnline, useToast } from "@courtflex/ui";

export const MAX_CO_HOSTS = 10;

export interface CoHost {
  id: string;
  name: string;
}

/** Finds people to help run a session, and lists the ones chosen. */
export function CoHostPicker({
  people,
  hostId,
  busy,
  error,
  onAdd,
  onRemove,
}: {
  people: CoHost[];
  /** The host can't also be a co-host. */
  hostId?: string;
  busy?: boolean;
  error?: string;
  onAdd: (person: CoHost) => void;
  onRemove: (person: CoHost) => void;
}) {
  const id = useId();
  const online = useOnline();
  const [query, setQuery] = useState("");
  const found = usePlayerDirectory(useDeferredValue(query));
  const chosen = new Set(people.map((p) => p.id));
  const results = (found.data ?? []).filter((p) => !chosen.has(p.id) && p.id !== hostId);
  const searching = query.trim().length >= 2;

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          Co-hosts (optional)
        </label>
        <p id={`${id}-hint`} className="mt-0.5 text-xs leading-relaxed text-line-dim">
          They can check players in, run the courts and record scores. Only you can edit or cancel the
          session, or handle payments.
        </p>
      </div>

      {people.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Co-hosts">
          {people.map((person) => (
            <li
              key={person.id}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-ball/40 bg-ball/8 py-1 pr-1 pl-3 text-sm font-semibold"
            >
              <span className="truncate">{person.name}</span>
              <button
                type="button"
                disabled={busy}
                aria-label={`Remove ${person.name}`}
                onClick={() => onRemove(person)}
                className="grid size-8 shrink-0 place-items-center rounded-full text-line-dim hover:bg-line/10 hover:text-line focus-visible:outline-2 focus-visible:outline-ball disabled:opacity-50"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {people.length >= MAX_CO_HOSTS ? (
        <p className="text-xs text-line-dim">A session can have up to {MAX_CO_HOSTS} co-hosts.</p>
      ) : (
        <Input
          id={id}
          type="search"
          autoComplete="off"
          aria-describedby={`${id}-hint`}
          placeholder="Search by name or email"
          value={query}
          disabled={!online}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks nobody here, and shouldn't move the form on.
            if (e.key === "Enter") e.preventDefault();
          }}
        />
      )}

      {searching && found.error && <p className="text-sm text-signal-red">{found.error.message}</p>}
      {searching && found.data && results.length === 0 && (
        <p className="text-sm text-line-dim">Nobody else matches. They need a CourtFlex account first.</p>
      )}
      {searching && results.length > 0 && (
        <ul className="overflow-hidden rounded-xl border border-line/12">
          {results.map((person) => (
            <li
              key={person.id}
              className="flex items-center justify-between gap-3 border-b border-line/10 px-3 py-2 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{person.name}</span>
                {person.home_city && (
                  <span className="block truncate text-xs text-line-dim">{person.home_city}</span>
                )}
              </span>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                aria-label={`Add ${person.name}`}
                onClick={() => {
                  onAdd({ id: person.id, name: person.name });
                  setQuery("");
                }}
              >
                <Plus className="size-4" aria-hidden />
                Add
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-signal-red">
          {error}
        </p>
      )}
    </div>
  );
}

/** Co-hosts of a saved session. Each change saves at once. */
export function CoHostsPanel({ session }: { session: SessionDetail }) {
  const add = useAddCoHost(session.id);
  const remove = useRemoveCoHost(session.id);
  const toast = useToast();

  return (
    <CoHostPicker
      people={session.co_hosts ?? []}
      hostId={session.host.id}
      busy={add.isPending || remove.isPending}
      error={(add.error ?? remove.error)?.message}
      onAdd={(person) =>
        add.mutate(person.id, {
          onSuccess: () => toast({ tone: "success", message: `${person.name} is now a co-host.` }),
        })
      }
      onRemove={(person) =>
        remove.mutate(person.id, {
          onSuccess: () => toast({ tone: "success", message: `${person.name} is no longer a co-host.` }),
        })
      }
    />
  );
}
