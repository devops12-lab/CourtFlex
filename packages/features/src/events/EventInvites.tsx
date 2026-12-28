import { useDeferredValue, useState } from "react";
import { X } from "lucide-react";
import type { EventType } from "@courtflex/api";
import { useEventInvites, useInviteToEvent, usePlayerDirectory, useRemoveInvite } from "@courtflex/api";
import { Button, ErrorState, Field, Input, Skeleton, useOnline, useToast } from "@courtflex/ui";
import { PlayerAvatar } from "../avatar/PlayerAvatar";

/** The players a host invited. They get a notice, and can open and join the event. */
export function EventInvites({ type, eventId }: { type: EventType; eventId: string }) {
  const invites = useEventInvites(type, eventId);
  const invite = useInviteToEvent(type, eventId);
  const remove = useRemoveInvite(type, eventId);
  const online = useOnline();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const found = usePlayerDirectory(useDeferredValue(query));
  const rows = invites.data ?? [];
  const invited = new Set(rows.map((row) => row.player.id));
  const results = (found.data ?? []).filter((person) => !invited.has(person.id));
  const isSearching = query.trim().length >= 2;

  return (
    <section aria-labelledby="invites-h" className="flex min-w-0 flex-col gap-3">
      <h3 id="invites-h" className="text-sm font-bold">
        Invited players{" "}
        {rows.length > 0 && <span className="text-line-dim tabular-nums">({rows.length})</span>}
      </h3>
      <Field label="Invite a player" error={invite.error?.message}>
        {(p) => (
          <Input
            {...p}
            type="search"
            autoComplete="off"
            placeholder="Search by name or email"
            value={query}
            disabled={!online}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
      </Field>
      {isSearching && found.error && <p className="text-sm text-signal-red">{found.error.message}</p>}
      {isSearching && found.data && results.length === 0 && (
        <p className="text-sm text-line-dim">Nobody else matches. They need a CourtFlex account first.</p>
      )}
      {isSearching && results.length > 0 && (
        <ul className="overflow-hidden rounded-xl border border-line/12" aria-label="Players found">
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
                size="sm"
                disabled={invite.isPending || !online}
                onClick={() =>
                  invite.mutate([person.id], {
                    onSuccess: () => {
                      setQuery("");
                      toast({ tone: "success", message: `${person.name} is invited.` });
                    },
                  })
                }
              >
                Invite
              </Button>
            </li>
          ))}
        </ul>
      )}

      {invites.isPending ? (
        <Skeleton className="h-16 rounded-xl" />
      ) : invites.error ? (
        <ErrorState message={invites.error.message} onRetry={() => void invites.refetch()} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-line-dim">Nobody is invited yet.</p>
      ) : (
        <ul className="flex flex-col gap-1" aria-label="Invited players">
          {rows.map(({ player, joined }) => (
            <li key={player.id} className="flex min-h-11 items-center gap-3">
              <PlayerAvatar
                name={player.name}
                src={player.avatar_url}
                style={player.avatar_style}
                frame={player.avatar_frame}
                size="xs"
                preview={false}
              />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{player.name}</span>
              <span className="text-xs text-line-dim">{joined ? "Joined" : "Invited"}</span>
              <button
                type="button"
                aria-label={`Take back the invite for ${player.name}`}
                disabled={remove.isPending || !online}
                onClick={() =>
                  remove.mutate(player.id, {
                    onError: (error) => toast({ tone: "error", message: error.message }),
                  })
                }
                className="grid size-11 shrink-0 place-items-center rounded-full text-line-dim hover:bg-line/10 hover:text-line disabled:opacity-50 sm:size-9"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
