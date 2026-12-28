import type { CourtRequest, EventPlaceInput, OpenPlaySession, SkillLevel } from "./open-play-types";
// Tournaments (Phase 5, M4; blueprint Phase 10). Tournament matches are normal
// matches: scored on the Live Scorer, rated like competitive matches.
import type { MatchFormat } from "./scoring";
import type { MatchStatus, MatchType } from "./match-types";
import type { StandingRow } from "./bracket";
import type { ClubPaymentMethod, EventVisibility, ISODateTime, Money, PersonWithAvatar, UUID } from "./types";

export type TournamentFormat =
  "single_elimination" | "double_elimination" | "round_robin" | "pool_knockout" | "pool_double_elimination";
export type TournamentStatus = "registration" | "in_progress" | "completed" | "cancelled";

/** Who runs it: a venue (court owner), a community club, or a club-less organizer. */
export interface TournamentHost {
  type: "venue" | "community" | "personal";
  id: UUID;
  name: string;
}

export type DivisionGenderRule = "open" | "men" | "women" | "mixed";
export type DivisionLevel = Exclude<SkillLevel, "all">;

/** A part of a tournament with its own entries, rules, draw and champion. */
export interface DivisionInput {
  /** Set for a division that is already saved. */
  id?: number;
  name: string;
  match_type: MatchType;
  gender_rule: DivisionGenderRule;
  /** Null for every level. */
  levels: DivisionLevel[] | null;
  min_rating: number | null;
  max_rating: number | null;
  format: TournamentFormat;
  pools: number | null;
  capacity: number;
  entry_fee: Money;
  /** Null to use the tournament's scoring rules. */
  game: MatchFormat | null;
  grand_final_reset: boolean;
}

/** The part of a draw a match belongs to, for choosing its court. */
export type CourtRuleStage = "group" | "early_rounds" | "quarterfinals" | "semifinals" | "finals" | "losers";

/** What one court takes. An empty list means anything. */
export interface CourtRule<Id = UUID> {
  court_id: Id;
  open: boolean;
  division_ids: Id[];
  categories: DivisionGenderRule[];
  levels: DivisionLevel[];
  stages: CourtRuleStage[];
  rounds: number[];
}

export interface TournamentDivision {
  id: UUID;
  name: string;
  match_type: MatchType;
  format: TournamentFormat;
  pools: number | null;
  game: MatchFormat;
  gender_rule: DivisionGenderRule;
  levels: DivisionLevel[] | null;
  min_rating: number | null;
  max_rating: number | null;
  capacity: number;
  entry_fee: Money;
  grand_final_reset: boolean;
  status: TournamentStatus;
  cancel_reason: string | null;
  entries_count: number;
  champion: EntryRef | null;
  podium: TournamentPlacement[];
  leaderboard: TournamentLeaderboardEntry[];
  can_register: boolean;
  /** Why the viewer can't enter it, when they can't. */
  register_note: string | null;
}

export interface TournamentInput extends EventPlaceInput {
  host: { type: "venue" | "community" | "personal"; id: UUID };
  name: string;
  description: string;
  /** Who can find and enter it; the backend defaults to public. */
  visibility?: EventVisibility;
  match_type: MatchType;
  format: TournamentFormat;
  game: MatchFormat;
  starts_at: ISODateTime;
  /** Eight hours after the start when left out. */
  ends_at?: ISODateTime;
  registration_closes_at: ISODateTime;
  /** Entries (players for singles, teams for doubles): 4 to 32. */
  capacity: number;
  /** Paid at the venue on the day; "0" for free. */
  entry_fee: Money;
  /** Pool play then knockout: 2 to 4 pools; the top 2 of each go through. */
  pools?: number | null;
  /** Double elimination: an unbeaten finalist has to lose twice. */
  grand_final_reset?: boolean;
  /** With divisions, each has its own format, field, fee and players. */
  divisions?: DivisionInput[];
  /** New courts and divisions have no ids yet, so rules name their positions in this input. */
  court_rules?: Array<CourtRule<number>>;
}

/** Organizers can change these while entries are still open. */
export interface TournamentEditInput extends EventPlaceInput {
  name: string;
  description: string;
  starts_at: ISODateTime;
  registration_closes_at: ISODateTime;
  capacity: number;
  entry_fee: Money;
  divisions?: DivisionInput[];
}

/** A player, or a doubles team, in the draw. */
export interface EntryRef {
  id: UUID;
  name: string;
  seed: number | null;
}

export interface TournamentEntry extends EntryRef {
  players: Array<PersonWithAvatar & { profile_open?: boolean }>;
  /** The rating the seeding used (doubles: the team's average). */
  rating: number;
  /** `pending_payment` until the organizer confirms an online entry fee. */
  status: string;
  payment_method: string | null;
  payment_reference: string | null;
  /** The GCash or Maya screenshot sent with the entry fee. */
  receipt_url: string | null;
  payment_status: "none" | "pending" | "paid" | "cash" | "rejected";
  division_id?: UUID | null;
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
  /** The match and side the winner goes to; null for the final and group matches. */
  next?: { id: UUID; side: 0 | 1 } | null;
  /** Double elimination: where the loser goes. */
  loser_next?: { id: UUID; side: 0 | 1 } | null;
  bracket_side?: "winners" | "losers" | "grand_final" | "grand_final_reset" | null;
  division_id?: UUID | null;
  court_rule_stage?: CourtRuleStage | null;
  match: {
    id: UUID;
    status: MatchStatus;
    score: string;
    winner: 0 | 1 | null;
    court: string | null;
    court_id?: UUID | null;
  } | null;
}

export interface TournamentSummary {
  id: UUID;
  slug: string;
  name: string;
  host: TournamentHost;
  venue: Omit<OpenPlaySession["venue"], "slug"> & { slug?: string };
  /** Null when no venue has to approve the courts. */
  court_request?: CourtRequest | null;
  format: TournamentFormat;
  match_type: MatchType;
  status: TournamentStatus;
  starts_at: ISODateTime;
  ends_at?: ISODateTime | null;
  registration_closes_at: ISODateTime;
  entries_count: number;
  capacity: number;
  /** With divisions, the lowest of their fees. */
  entry_fee: Money;
  entry_fee_max?: Money;
  division_names?: string[];
  champion: EntryRef | null;
  /** The signed-in account runs this tournament (it created it or hosts it). */
  can_manage: boolean;
  cover_url?: string | null;
  /** Who can find and open it. Missing from older servers. */
  access?: EventVisibility;
  /** In lists: a few people who entered. */
  faces?: PersonWithAvatar[];
  /** Only when the list was asked for near somewhere. */
  distance_km?: number | null;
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
  /** Still playing the knockout, or out of it; null while nothing is decided. */
  qualification?: "champion" | "in" | "out" | null;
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
  standings: Array<{
    pool: string | null;
    division_id?: UUID | null;
    rows: Array<StandingRow & { entry: EntryRef }>;
  }>;
  divisions?: TournamentDivision[];
  grand_final_reset?: boolean;
  /** Only the people who run the tournament get these. */
  court_rules?: CourtRule[] | null;
  /** Unified ranked leaderboard across all formats (Single Elimination, Round Robin, Pool + Knockout). */
  leaderboard?: TournamentLeaderboardEntry[];
  /** Finished tournaments: champion then 1st, 2nd and 3rd runner-up. */
  podium: TournamentPlacement[];
  my_entry_id: UUID | null;
  visibility?: EventVisibility;
  /** When the server put this page together. */
  updated_at?: ISODateTime;
  /** Results and matches saved on this device and not sent yet. Set only on this device. */
  offline_pending?: number;
  can_manage: boolean;
  /** The viewer may check receipts and record entry fees. */
  can_handle_payments?: boolean;
  /** The viewer runs the venue, and this tournament waits for its courts. */
  can_decide_courts?: boolean;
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
