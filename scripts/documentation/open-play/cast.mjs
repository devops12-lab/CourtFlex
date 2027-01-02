/**
 * The made-up people of demo-data.php, and what they do off camera.
 * GUIDE_TOKENS is a JSON file: { "owner": { "token": "…" }, "p1": { … } }.
 */
import fs from "node:fs";
import { api } from "./recorder.mjs";

const tokens = JSON.parse(fs.readFileSync(process.env.GUIDE_TOKENS ?? "tokens.json", "utf8"));
export const as = (who) => api(tokens[who].token);

const HOUR = 3_600_000;
const MANILA = 8 * HOUR;

/** A whole hour in Manila, so many days ahead. */
export const day = (days, hour) => {
  const date = new Date(Date.now() + MANILA + days * 24 * HOUR).toISOString().slice(0, 10);
  return new Date(`${date}T${String(hour).padStart(2, "0")}:00:00+08:00`);
};
/** The next whole hour that still leaves time to register. */
export const soon = () => new Date(Math.ceil(Date.now() / HOUR) * HOUR + 2 * HOUR);

/** The settings the form sends for a bracket. */
export const bracket = (teams, { straight = false, host = false, perTeam = 2 } = {}) => ({
  format: "single_elimination",
  entry: straight ? "straight" : "stats",
  auto_generate: !host,
  pairing_strategy: straight ? "skill_balanced" : "balanced_seed",
  enabled: true,
  qualify_mode: "top_n",
  qualify_count: teams * perTeam,
});

export const session = (start, courts, more = {}) => ({
  organizer_type: "venue",
  organizer_id: "1",
  venue_mode: "registered",
  venue_id: "1",
  court_ids: courts.map(String),
  description: "",
  rules: "",
  cancellation_policy: "",
  session_type: "open_play",
  skill_level: "all",
  starts_at: start.toISOString(),
  ends_at: new Date(+start + 2 * HOUR).toISOString(),
  registration_deadline: new Date(+start - HOUR).toISOString(),
  capacity: 8,
  min_participants: null,
  fee: "0.00",
  member_fee: "0.00",
  members_only: false,
  visibility: "public",
  is_ranked: false,
  dupr_enabled: false,
  match_format: "round_robin",
  play_mode: "doubles",
  team_mode: "ad_hoc",
  automation_mode: "full_auto",
  target_score: 11,
  win_by: 2,
  status: "published",
  co_host_ids: [],
  ...more,
});

export const register = async (id, players) => {
  for (const who of players) await as(who).post(`/open-play/${id}/register`, {});
};

export const checkIn = async (id, host, { only, except = [] } = {}) => {
  const { participants } = await as(host).get(`/open-play/${id}`);
  for (const p of participants)
    if (
      p.status === "registered" &&
      (!only || only.includes(p.player.name)) &&
      !except.includes(p.player.name)
    )
      await as(host).post(`/open-play/${id}/participants/${p.id}/check-in`);
};

export const courts = async (id, host) => (await as(host).get(`/open-play/${id}/dashboard`)).courts;

/** Plays the match on a court to its end. The first team wins unless told otherwise. */
export const playOut = async (id, host, court, [a, b] = [11, 7]) => {
  const match = (await courts(id, host)).find((c) => c.court_name === court)?.current_match;
  if (!match) return null;
  if (match.status !== "in_progress") await as(host).post(`/open-play/${id}/matches/${match.id}/start`);
  await as(host).post(`/open-play/${id}/matches/${match.id}/complete`, {
    score: `${a}-${b}`,
    team_a_score: a,
    team_b_score: b,
    winner_side: a > b ? 0 : 1,
  });
  return match;
};

/** Plays out a court's match with this person on the winning side, if they're in it. */
export const winFor = async (id, host, court, name) => {
  const match = (await courts(id, host)).find((c) => c.court_name === court)?.current_match;
  const second = match?.team_b?.some((p) => p.name === name);
  return playOut(id, host, court, second ? [6, 11] : [11, 6]);
};

/** Plays every bracket match to the end, with this person winning theirs. */
export const playBracket = async (id, host, name) => {
  for (let round = 0; round < 6; round++) {
    const playing = (await courts(id, host)).filter((c) => c.current_match);
    if (!playing.length) return;
    for (const { court_name } of playing) await winFor(id, host, court_name, name);
  }
};

/** Takes the cash fee of everyone with a spot who still owes it. */
export const takeFees = async (id, host, { except = [] } = {}) => {
  const { participants, fee } = await as(host).get(`/open-play/${id}`);
  for (const p of participants)
    if (p.fee_status === "unpaid" && p.status !== "waitlisted" && !except.includes(p.player.name))
      await as(host).post(`/open-play/${id}/participants/${p.id}/payments`, {
        method: "cash",
        amount: String(fee),
      });
};
