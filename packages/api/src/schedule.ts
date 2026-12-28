import { useMutation, useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "./client";
import { offlineRead } from "./offline/cache-manager";
import { connectivityManager } from "./offline/connectivity-manager";
import { isOfflineSyncEnabled } from "./offline/database-schema";
import { applyStepsToSchedule, unsentConsoleSteps } from "./offline/open-play-console";
import { readDashboard, useOpMutation } from "./open-play-hooks";
import type { UUID } from "./types";

/** What decides how long a round-robin schedule is. */
export type ScheduleTarget = "rounds" | "games" | "everyone";

export interface ScheduleSettings {
  target: ScheduleTarget;
  /** Rounds, or games per player. Null when everyone meets once. */
  amount: number | null;
  minutes: number;
  break: number;
  /** Every court finishes a round before the next one starts. */
  synchronized: boolean;
}

export interface SchedulePerson {
  id: string;
  name: string;
}

export interface ScheduleOption {
  label: string;
  target: ScheduleTarget;
  amount: number | null;
}

export type ScheduleFormat = "rotating" | "fixed" | "singles";

export interface PreviewMatch {
  court_name: string | null;
  team_a: SchedulePerson[];
  team_b: SchedulePerson[];
}

export interface ScheduleRound<M> {
  number: number;
  matches: M[];
  /** Names of players sitting this round out. */
  resting: string[];
}

export interface SchedulePreview {
  group_id: string | null;
  group_name: string | null;
  format: ScheduleFormat;
  settings: ScheduleSettings;
  seed: number;
  token: string;
  /** These stop the schedule from being saved. */
  problems: Array<{ message: string; options: ScheduleOption[] }>;
  warnings: string[];
  summary: {
    players: number;
    courts: number;
    rounds: number;
    matches: number;
    games_min: number;
    games_max: number;
    court_use: number;
    minutes: number;
    ends_at: string | null;
    longest_rest: number;
    partner_repeats: number;
    most_meetings: number;
  };
  players: Array<SchedulePerson & { participant_id: string; games: number; rests: number }>;
  rounds: Array<ScheduleRound<PreviewMatch>>;
}

export interface ScheduledMatch extends PreviewMatch {
  id: string;
  /** Blocked: someone in it left, so it can't be played as planned. */
  state: "planned" | "blocked" | "live" | "done" | "skipped";
  match_id: string | null;
  score: string | null;
  winner_side: number | null;
  waiting_for: string[];
}

export interface SavedSchedule {
  group_id: string | null;
  group_name: string | null;
  format: ScheduleFormat;
  settings: ScheduleSettings;
  seed: number;
  version: number;
  rounds: Array<ScheduleRound<ScheduledMatch>>;
}

/** Where a schedule stands, on the live dashboard. */
export interface DashboardSchedule {
  group_id: string | null;
  group_name: string | null;
  total: number;
  done: number;
  open: number;
  round: number | null;
  last_round: number;
  blocked: number;
  unscheduled: number;
  synchronized?: boolean;
  /** Matches on court or still to play, in order, for running the session offline. */
  plan?: PlannedMatch[];
}

export interface PlannedMatch {
  id: string;
  round: number;
  court_id: string | null;
  /** Participant ids. */
  team_a: string[];
  team_b: string[];
  /** Set once it is on court. */
  match_id: string | null;
}

export type SchedulePreviewLine = { group_id: string | null; seed?: number } & Partial<ScheduleSettings>;
export type ScheduleSaveLine = { group_id: string | null; seed: number; token: string } & ScheduleSettings;

const url = (sessionId: UUID) => `/open-play/${sessionId}/schedule`;

const scheduleKey = (sessionId: UUID) => ["op", "schedule", sessionId] as const;

async function readSchedule(sessionId: UUID): Promise<SavedSchedule[]> {
  const saved = await offlineRead("cached_open_play", scheduleKey(sessionId), () =>
    api<SavedSchedule[]>(url(sessionId)),
  );
  if (!isOfflineSyncEnabled() || connectivityManager.isBrowserOnline()) return saved;
  // Offline, with the matches played here since.
  const steps = (await unsentConsoleSteps(sessionId)).map((s) => s.step);
  return steps.length > 0 ? applyStepsToSchedule(saved, steps) : saved;
}

export function useSchedule(sessionId: UUID, live = false) {
  return useQuery<SavedSchedule[]>({
    queryKey: scheduleKey(sessionId),
    queryFn: () => readSchedule(sessionId),
    staleTime: 0,
    refetchInterval: live ? 6_000 : false,
  });
}

/** Saves what running a session offline needs, also when its tabs were never opened. */
export async function prefetchSessionForOffline(
  qc: QueryClient,
  sessionId: UUID,
  runsSession: boolean,
): Promise<{ failed: number }> {
  const downloads = [
    qc.fetchQuery({ queryKey: scheduleKey(sessionId), queryFn: () => readSchedule(sessionId), staleTime: 0 }),
    ...(runsSession
      ? [
          qc.fetchQuery({
            queryKey: ["op", "dashboard", sessionId],
            queryFn: () => readDashboard(sessionId),
            staleTime: 0,
          }),
        ]
      : []),
  ];
  const results = await Promise.allSettled(downloads);
  return { failed: results.filter((r) => r.status === "rejected").length };
}

/** Builds schedules without saving them. */
export function usePreviewSchedule(sessionId: UUID) {
  return useMutation({
    mutationFn: (lines: SchedulePreviewLine[]) =>
      api<SchedulePreview[]>(`${url(sessionId)}/preview`, { method: "POST", body: { lines } }),
  });
}

/** Saves previewed schedules. Results and matches on court stay. */
export function useSaveSchedule(sessionId: UUID) {
  return useOpMutation((lines: ScheduleSaveLine[]) =>
    api<SavedSchedule[]>(url(sessionId), { method: "PUT", body: { lines } }),
  );
}

export function useRemoveSchedule(sessionId: UUID) {
  return useOpMutation((groupId: string | null) =>
    api<SavedSchedule[]>(url(sessionId), { method: "DELETE", body: { group_id: groupId } }),
  );
}

export function useScheduledMatchAction(sessionId: UUID) {
  return useOpMutation(({ id, action }: { id: string; action: "play" | "skip" | "restore" }) =>
    api<SavedSchedule[]>(`${url(sessionId)}/matches/${id}/${action}`, { method: "POST" }),
  );
}
