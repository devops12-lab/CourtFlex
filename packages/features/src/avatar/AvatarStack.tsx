import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { AvatarFields } from "@courtflex/api";
import { cn } from "@courtflex/ui";
import { PlayerAvatar } from "./PlayerAvatar";

export type StackPlayer = { name: string } & AvatarFields;

/**
 * The small photos beside a player's or team's name. The name is always printed
 * next to it, so the photos stay hidden from screen readers.
 */
export function AvatarStack({
  players,
  size = "xs",
  className,
}: {
  players: readonly StackPlayer[];
  size?: "xs" | "sm";
  className?: string;
}) {
  if (players.length === 0) return null;
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center -space-x-1.5", className)}>
      {players.map((p, i) => (
        <PlayerAvatar
          key={i}
          name={p.name}
          src={p.avatar_url}
          style={p.avatar_style}
          frame={p.avatar_frame}
          size={size}
          preview={false}
        />
      ))}
    </span>
  );
}

const EntryPlayers = createContext<ReadonlyMap<string, readonly StackPlayer[]>>(new Map());

/** Gives every draw slot, table and result below it the photos of its entry. */
export function EntryPlayersProvider({
  entries,
  children,
}: {
  entries: ReadonlyArray<{ id: string; players: readonly StackPlayer[] }>;
  children: ReactNode;
}) {
  const byEntry = useMemo(() => new Map(entries.map((e) => [e.id, e.players])), [entries]);
  return <EntryPlayers.Provider value={byEntry}>{children}</EntryPlayers.Provider>;
}

/** The photos of a tournament entry, or its initials once it left the field. */
export function EntryAvatars({
  entry,
  size,
  className,
}: {
  entry: { id: string; name: string };
  size?: "xs" | "sm";
  className?: string;
}) {
  const players = useContext(EntryPlayers).get(entry.id);
  return (
    <AvatarStack
      players={players?.length ? players : [{ name: entry.name }]}
      size={size}
      className={className}
    />
  );
}
