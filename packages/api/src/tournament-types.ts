// Tournaments (Phase 5, M4; blueprint Phase 10). Tournament matches are normal
// matches: scored on the Live Scorer, rated like competitive matches.
import type { MatchFormat } from "./scoring";
import type { MatchStatus, MatchType } from "./match-types";
import type { StandingRow } from "./bracket";
import type { ClubPaymentMethod, ISODateTime, Money, PersonRef, UUID } from "./types";

export type TournamentFormat = "single_elimination" | "round_robin" | "pool_knockout";
export type TournamentStatus = "registration" | "in_progress" | "completed" | "cancelled";

/** Who runs it: a venue (court owner), a community club, or a club-less organizer. */
export interface TournamentHost {
  type: "venue" | "community" | "personal";
  id: UUID;
  name: string;
}

export interface TournamentInput {
  host: { type: "venue" | "community" | "personal"; id: UUID };
  name: string;
  description: string;
  match_type: MatchType;
  format: TournamentFormat;
  game: MatchFormat;
  /** Where it's played; for a club tournament, the venue it uses. */
  venue_id: UUID;
  court_ids: UUID[];
  starts_at: ISODateTime;
  registration_closes_at: ISODateTime;
  /** Entries (players for singles, teams for doubles): 4 to 32. */
  capacity: number;
  /** Paid at the venue on the day; "0" for free. */
  entry_fee: Money;
  /** Pool play then knockout: 2 to 4 pools; the top 2 of each go through. */
  pools?: number | null;
}

/** Organizers can change these while entries are still open. */
export interface TournamentEditInput {
  name: string;
  description: string;
  starts_at: ISODateTime;
  registration_closes_at: ISODateTime;
  capacity: number;
  entry_fee: Money;
}

/** A player, or a doubles team, in the draw. */
export interface EntryRef {
  id: UUID;
  name: string;
  seed: number | null;
}

export interface TournamentEntry extends EntryRef {
  players: PersonRef[];
  /** The rating the seeding used (doubles: the team's average). */
  rating: number;
  /** `pending_payment` until the organizer confirms an online entry fee. */
  status: string;
  payment_method: string | null;
  payment_reference: string | null;
  /** The GCash or Maya screenshot sent with the entry fee. */
  receipt_url: string | null;
  payment_status: "none" | "pending" | "paid" | "cash" | "rejected";
}

export interface TournamentPlacement {
  position: 1 | 2 | 3 | 4;
  label: string;
  entry: EntryRef;
}

export interface TournamentMatchView {
  id: UUID;
  stage: "knockout" | "round_robin" | "pool";
  /** 1-based, within its stage. */
  round: number;
  /** "Final", "Semifinals", "Round 1"… */
  round_name: string;
  pool: string | null;
  slot: number;
  entries: [EntryRef | null, EntryRef | null];
  /** One side had no opponent: the other goes through. */
  bye: boolean;
  winner_entry_id: UUID | null;
  match: { id: UUID; status: MatchStatus; score: string; winner: 0 | 1 | null; court: string | null } | null;
}

export interface TournamentSummary {
  id: UUID;
  slug: string;
  name: string;
  host: TournamentHost;
  venue: { id: UUID; name: string; city: string };
  format: TournamentFormat;
  match_type: MatchType;
  status: TournamentStatus;
  starts_at: ISODateTime;
  registration_closes_at: ISODateTime;
  entries_count: number;
  capacity: number;
  entry_fee: Money;
  champion: EntryRef | null;
  /** The signed-in account runs this tournament (it created it or hosts it). */
  can_manage: boolean;
}

export interface TournamentLeaderboardEntry {
  rank: number;
  entry_id: UUID;
  name: string;
  seed: number | null;
  played: number;
  wins: number;
  losses: number;
  points_for: number;
  points_against: number;
  point_diff: number;
  win_pct: number;
  is_champion: boolean;
}

export interface TournamentDetail extends TournamentSummary {
  /** Channels the organizer accepts for the entry fee; the venue's while they have none. */
  payment_channels: ClubPaymentMethod[];
  description: string;
  game: MatchFormat;
  courts: Array<{ id: UUID; name: string }>;
  pools: number | null;
  entries: TournamentEntry[];
  matches: TournamentMatchView[];
  /** Round robin: one table; pool play: one per pool. */
  standings: Array<{ pool: string | null; rows: Array<StandingRow & { entry: EntryRef }> }>;
  /** Unified ranked leaderboard across all formats (Single Elimination, Round Robin, Pool + Knockout). */
  leaderboard?: TournamentLeaderboardEntry[];
  /** Finished tournaments: champion then 1st, 2nd and 3rd runner-up. */
  podium: TournamentPlacement[];
  my_entry_id: UUID | null;
  can_manage: boolean;
  can_register: boolean;
  /** Why the viewer can't register, when they can't. */
  register_note: string | null;
  cancel_reason: string | null;
}

/** Venues, clubs and the account itself (for a club-less organizer) a tournament can run under. */
export interface TournamentHostOption extends TournamentHost {
  /** A venue hosts at itself; a club or organizer picks a venue. */
  venue_id: UUID | null;
}
