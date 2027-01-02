/**
 * The places of a match, in the order they fill up: the first two are Team A and the
 * last two Team B. In singles there is one place per team. An empty place is null.
 */
export type TeamPlaces = Array<string | null>;

export const emptyPlaces = (playersPerMatch: number): TeamPlaces =>
  Array.from({ length: playersPerMatch }, () => null);

const half = (places: TeamPlaces) => places.length / 2;

export const teamOf = (places: TeamPlaces, id: string): "A" | "B" | null => {
  const at = places.indexOf(id);
  return at < 0 ? null : at < half(places) ? "A" : "B";
};

export const teamsOf = (places: TeamPlaces) => ({
  a: places.slice(0, half(places)),
  b: places.slice(half(places)),
});

/** Whether a player, or a pair who stay together, still fits. */
export function fits(places: TeamPlaces, ids: string[]): boolean {
  if (ids.length === 1) return places.includes(null);
  return Object.values(teamsOf(places)).some((team) => team.every((p) => p === null));
}

/**
 * Tapping puts someone in the next empty place, or takes them out again. Nobody else
 * changes team, so the next tap fills the place that came free.
 */
export function tapPlayer(places: TeamPlaces, ids: string[]): TeamPlaces {
  if (ids.some((id) => places.includes(id))) return places.map((p) => (p && ids.includes(p) ? null : p));
  if (!fits(places, ids)) return places;
  const next = [...places];
  const start =
    ids.length === 1 ? next.indexOf(null) : teamsOf(places).a.every((p) => p === null) ? 0 : half(places);
  ids.forEach((id, i) => (next[start + i] = id));
  return next;
}

/** What to do next, in words. */
export function pickPrompt(places: TeamPlaces, pairs: boolean): string {
  const { a, b } = teamsOf(places);
  const need = (team: TeamPlaces) => team.filter((p) => p === null).length;
  const say = (count: number, team: string, first: boolean) => {
    const what = pairs && count === 2 ? "a pair" : `${count} ${count === 1 ? "player" : "players"}`;
    return `${first ? "Pick" : "Now pick"} ${what} for ${team}`;
  };
  if (need(a) > 0) return say(need(a), "Team A", true);
  if (need(b) > 0) return say(need(b), "Team B", need(b) < b.length);
  return "Both teams are ready";
}
