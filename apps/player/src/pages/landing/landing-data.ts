import type { OpenPlaySession, TournamentSummary } from "@courtflex/api";
import { pagePath } from "@courtflex/api";

export interface LiveEvent {
  to: string;
  title: string;
  kind: "Open play" | "Tournament";
  place: string;
}

const byStart = (a: { starts_at: string }, b: { starts_at: string }) =>
  Date.parse(a.starts_at) - Date.parse(b.starts_at);

/** Sessions and tournaments being played at this moment. */
export function liveNow(
  sessions: OpenPlaySession[] | undefined,
  tournaments: TournamentSummary[] | undefined,
): LiveEvent[] {
  return [
    ...(sessions ?? [])
      .filter((s) => s.status === "live")
      .map((s) => ({
        to: pagePath("sessions", s.id),
        title: s.title,
        kind: "Open play" as const,
        place: s.venue.name,
      })),
    ...(tournaments ?? [])
      .filter((t) => t.status === "in_progress")
      .map((t) => ({
        to: `/tournaments/${t.slug}`,
        title: t.name,
        kind: "Tournament" as const,
        place: t.venue.name,
      })),
  ];
}

/** Sessions that haven't started, soonest first. Live ones have their own place on the page. */
export function upcomingSessions(sessions: OpenPlaySession[]): OpenPlaySession[] {
  return sessions.filter((s) => s.status === "published").sort(byStart);
}

/** Tournaments still open for entries that haven't started, soonest first. */
export function openForEntries(tournaments: TournamentSummary[] | undefined, now = Date.now()) {
  return (tournaments ?? [])
    .filter((t) => t.status === "registration" && Date.parse(t.starts_at) > now)
    .sort(byStart);
}
