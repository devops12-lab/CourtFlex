// Matches and the Live Scorer (Phase 5, M1; blueprint §5.2 F, §9.6, §13.4).
import type { MatchFormat, ScoreState, Side } from "./scoring";
import type { AvatarFrame, AvatarStyle, ISODateTime, PersonRef, PersonWithAvatar, UUID } from "./types";
import type { PlayerRank, RankingStatus } from "./ranking-types";

export type MatchType = "singles" | "doubles";
export type PlayCategory = "casual" | "competitive" | "tournament";
export type MatchStatus =
  "scheduled" | "in_progress" | "awaiting_confirmation" | "completed" | "disputed" | "voided";

export interface MatchInput {
  match_type: MatchType;
  category: "casual" | "competitive";
  format: MatchFormat;
  /** Side A then side B: 1 player each for singles, 2 for doubles. */
  team_a: UUID[];
  team_b: UUID[];
  /** Which side serves first. */
  first_serving: Side;
  /** Who keeps score; defaults to whoever creates the match. */
  scorer_id?: UUID;
  /** A court at a venue, when the match is played there. */
  court_id?: UUID | null;
  /** The open play session it belongs to, if any; organizers only. */
  session_id?: UUID | null;
  /** An open play queue game it's scoring, if any. */
  queue_game_id?: UUID | null;
}

export interface MatchSummary {
  id: UUID;
  match_type: MatchType;
  category: PlayCategory;
  status: MatchStatus;
  format: MatchFormat;
  teams: [PersonWithAvatar[], PersonWithAvatar[]];
  /** "11-7" or "11-7, 9-11, 11-4" from side A's view, once points are scored. */
  score: string;
  /** The side that won, once the match is over. */
  winner: Side | null;
  /** While a result waits for confirmation: the side that confirms it. */
  awaiting_side: Side | null;
  venue: { id: UUID; name: string } | null;
  court: { id: UUID; name: string } | null;
  session: { id: UUID; title: string } | null;
  /** The tournament the match belongs to, with its round, for draw games. */
  tournament: { id: UUID; name: string; stage: string | null } | null;
  scorer: PersonRef;
  created_by: PersonRef;
  created_at: ISODateTime;
  started_at: ISODateTime | null;
  ended_at: ISODateTime | null;
}

/** One tap on the scorer's board, as the server recorded it. */
export interface MatchTap {
  uuid: string;
  seq: number;
  type: "rally" | "undo";
  winner: Side | null;
}

export interface MatchDetail extends MatchSummary {
  first_serving: Side;
  /** The official score, from the server. */
  state: ScoreState;
  /** Increases with every score event: screens poll and compare. */
  version: number;
  /** Every tap so far, for whoever can score: lets the scorer's device keep scoring offline. */
  events?: MatchTap[];
  /**
   * Taps made on this device that haven't reached CourtFlex yet. Set only on this device.
   * The score on screen already includes them.
   */
  unsent_taps?: number;
  /** A result saved on this device while offline: provisional until CourtFlex accepts it. */
  pending_result?: { winner: Side | null; score: string } | null;
  /** What the viewer can do. */
  can_score: boolean;
  can_manage: boolean;
  /** A player on the side that needs to confirm, and hasn't. */
  can_confirm: boolean;
  /** A player in the match, while the result waits for confirmation. */
  can_dispute: boolean;
  /** An organizer who isn't playing (or the Super Admin), while the result isn't final. */
  can_verify: boolean;
  /** Where a player or the scorer reports a wrong open play result; null when they can't. */
  report?: { session_id: UUID; match_id: UUID; pending: boolean } | null;
  /** Once a result is submitted. */
  result: MatchResultView | null;
  /** Rating changes, once a competitive result is verified. */
  ratings: Array<{ player: PersonRef; old: number; change: number; new: number }>;
}

export interface MatchResultView {
  submitted_by: PersonRef;
  submitted_at: ISODateTime;
  /** The side whose confirmation makes it official (the side that didn't submit). */
  awaiting_side: Side | null;
  confirmations: Array<{ player: PersonRef; at: ISODateTime }>;
  dispute: {
    by: PersonRef;
    reason: string;
    at: ISODateTime;
    /** How the Super Admin settled it, when they did. */
    resolution: { decision: "keep" | "void"; note: string; by: PersonRef; at: ISODateTime } | null;
  } | null;
  verified_at: ISODateTime | null;
  /** Who made it official; null when it became official automatically after 48 hours. */
  verified_by: PersonRef | null;
  /** When it becomes official on its own if no one disputes it. */
  auto_verify_at: ISODateTime | null;
}

// ── Ratings and statistics (M2) ───────────────────────────

export interface RatingSummary {
  type: MatchType;
  rating: number;
  /** Fewer rated matches than needed for a ranking. */
  provisional: boolean;
  /** Rated matches. */
  games: number;
  wins: number;
  losses: number;
  /** Rated matches still needed before the player is ranked. */
  matches_to_rank: number;
  /** Missing from older servers; read `provisional` there. */
  status?: RankingStatus;
  /** Rated matches needed to be ranked. */
  minimum_matches?: number;
}

/** One step of a player's rating history. Older servers send only `at` and `rating`. */
export interface RatingHistoryPoint {
  at: ISODateTime;
  rating: number;
  match_id?: string;
  change?: number;
  /** `match` when the result was added, `reversal` when it was undone. */
  kind?: string;
  result?: "win" | "loss" | null;
  /** rated, qualifying (a first match: counted, no change), voided or corrected. */
  reason?: string | null;
}

export interface PlayerStats {
  player: PersonRef & {
    home_city: string | null;
    skill: string;
    avatar_url?: string | null;
    avatar_style?: AvatarStyle | null;
    avatar_frame?: AvatarFrame | null;
    is_organizer?: boolean;
  };
  ratings: { singles: RatingSummary; doubles: RatingSummary };
  /** Finished matches that weren't voided, rated or not. */
  totals: { played: number; wins: number; losses: number; casual: number };
  /** Newest last: W or L for the last 5 finished matches. */
  form: Array<"W" | "L">;
  /** Rating after each rated match, oldest first. */
  history: {
    singles: RatingHistoryPoint[];
    doubles: RatingHistoryPoint[];
  };
  recent: MatchSummary[];
  /** Where the player is ranked in their home areas (ranked formats only). */
  ranks: PlayerRank[];
  /** Read-only clubs organized by this user that the viewer is an active member/manager of. */
  organizer_clubs?: Array<{
    id: UUID;
    name: string;
    slug: string;
    city: string | null;
    contact_email: string | null;
    contact_phone: string | null;
  }>;
}

export interface ScoreEventView {
  seq: number;
  type: "rally" | "undo";
  /** For a rally, the side that won it. */
  winner: Side | null;
  /** The score as called after this event. */
  called_after: string;
  game: number;
  scorer: PersonRef;
  at: ISODateTime;
}
