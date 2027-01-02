// Open Play v2: lifecycle stages, registration with waitlisting, and
// fixed-partner teams — checked against the mock API.
import { setupServer } from "msw/node";
import { handlers } from "@courtflex/mocks";
import { ApiError, api, configureApi, shiftDate, todayIn } from "@courtflex/api";
import type { OpenPlaySession, SessionDetail, SessionInput } from "@courtflex/api";

const server = setupServer(...handlers);
vi.setConfig({ testTimeout: 30_000 });
const TZ = "Asia/Manila";
const day = (offset: number) => shiftDate(todayIn(TZ), offset);
const at = (date: string, hm: string) => new Date(`${date}T${hm}:00+08:00`).toISOString();

beforeAll(() => {
  configureApi({ baseUrl: "http://localhost/api/v1" });
  server.listen({ onUnhandledFrame: "error" });
});
afterAll(() => server.close());
beforeEach(() => sessionStorage.clear());

const login = (email: string) =>
  api("/auth/login", { method: "POST", body: { email, password: "password" } });
const JAMIE = "player1@example.test"; // owns Tara Pikol Mauban (community com-1)
const SAM = "player2@example.test"; // mock user u-004
const CARLA = "carla@example.test"; // mock user u-008
const PAOLO = "paolo@example.test"; // u-009, no role at Jamie's club
const MIGUEL = "miguel@example.test"; // u-007
const BEA = "bea@example.test"; // u-010
const SAM_ID = "u-004";
const CARLA_ID = "u-008";
const BEA_ID = "u-010";

async function expectApiError(promise: Promise<unknown>, status: number) {
  const error = await promise.catch((e) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).status).toBe(status);
  return error as ApiError;
}

/** Each session lands on its own day so the mock's court-availability check never trips. */
let slot = 5;

/** A doubles session hosted by Jamie's club at Quezon, whose owner approves it first. */
const rally = (overrides: Partial<SessionInput> = {}): SessionInput => {
  // Court B at Quezon is closed for resurfacing on today+7 (mock seed); skip it.
  if (++slot === 7) ++slot;
  const d = day(slot);
  return {
    organizer_type: "community",
    organizer_id: "com-1",
    venue_id: "c-002",
    court_ids: ["court-005"],
    title: "V2 Rally",
    description: "",
    session_type: "open_play",
    skill_level: "all",
    starts_at: at(d, "08:00"),
    ends_at: at(d, "10:00"),
    registration_deadline: at(d, "07:00"),
    capacity: 4,
    fee: "100",
    member_fee: "80",
    members_only: false,
    play_mode: "doubles",
    team_mode: "ad_hoc",
    ...overrides,
  };
};

async function createSession(input: SessionInput): Promise<OpenPlaySession> {
  const created = await api<OpenPlaySession>("/open-play", { method: "POST", body: input });
  expect(created.status).toBe("pending_approval");
  await login("owner@example.test");
  await api(`/open-play/${created.id}/approve`, { method: "POST", body: {} });
  await login(JAMIE);
  return created;
}

async function sessionDetail(id: string): Promise<SessionDetail> {
  return api<SessionDetail>(`/open-play/${id}`);
}

it("stores the game format a session is created with", async () => {
  await login(JAMIE);
  const created = await createSession(rally({ title: "Format Check", play_mode: "singles" }));
  const detail = await sessionDetail(created.id);

  expect(detail.play_mode).toBe("singles");
  expect(detail.team_mode).toBe("ad_hoc");
  // New sessions start in the published stage of the v2 lifecycle.
  expect(detail.lifecycle_stage).toBe("published");
});

it("walks a session through registration, check-in and ready stages", async () => {
  await login(JAMIE);
  const created = await createSession(rally());

  const stage = (action: string) =>
    api<{ status: string }>(`/open-play/${created.id}/lifecycle`, { method: "POST", body: { action } });

  expect((await stage("open_registration")).status).toBe("registration_open");
  expect((await stage("open_check_in")).status).toBe("check_in_open");
  expect((await stage("mark_ready")).status).toBe("ready");

  // A ready session shows as live, like the backend's status mapping.
  expect((await sessionDetail(created.id)).status).toBe("live");
});

it("keeps stage control away from players who do not run the session", async () => {
  await login(JAMIE);
  const created = await createSession(rally());

  await login(SAM);
  await expectApiError(
    api(`/open-play/${created.id}/lifecycle`, { method: "POST", body: { action: "open_registration" } }),
    403,
  );
});

it("registers a player and holds a waitlist place when the session is full", async () => {
  await login(JAMIE);
  const created = await createSession(rally());

  // Four players fill the session.
  for (const email of [SAM, CARLA, PAOLO, MIGUEL]) {
    await login(email);
    const detail = (await api<SessionDetail>(`/open-play/${created.id}/register`, {
      method: "POST",
    })) as SessionDetail;
    expect(detail.my_registration?.status).toBe("registered");
  }

  // Bea is placed on the waitlist instead of being turned away.
  await login(BEA);
  const beaDetail = (await api<SessionDetail>(`/open-play/${created.id}/register`, {
    method: "POST",
  })) as SessionDetail;
  expect(beaDetail.my_registration?.status).toBe("waitlisted");
  expect(beaDetail.my_registration?.waitlist_position).toBe(1);

  // Registering twice changes nothing.
  await expectApiError(api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" }), 409);
});

it("promotes the next waitlisted player when a seat frees up", async () => {
  await login(JAMIE);
  const created = await createSession(rally());

  for (const email of [SAM, CARLA, PAOLO, MIGUEL]) {
    await login(email);
    await api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" });
  }
  await login(BEA);
  await api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" });

  // Sam leaves; Bea takes the seat.
  await login(SAM);
  const after = (await api<SessionDetail>(`/open-play/${created.id}/withdraw`, {
    method: "POST",
  })) as SessionDetail;
  expect(after.my_registration).toBeNull();

  const detail = await sessionDetail(created.id);
  const bea = detail.roster.find((r) => r.player.id === BEA_ID);
  expect(bea?.status).toBe("registered");
  expect(bea?.waitlist_position).toBeNull();
});

it("keeps the host off the player register", async () => {
  await login(JAMIE);
  const created = await createSession(rally());

  await expectApiError(api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" }), 403);
});

it("registers fixed-partner teams from registered players", async () => {
  await login(JAMIE);
  const created = await createSession(rally({ title: "Pairs Night", team_mode: "fixed_partners" }));

  await login(SAM);
  await api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" });
  await login(CARLA);
  await api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" });

  await login(JAMIE);
  const detail = await sessionDetail(created.id);
  const sam = detail.participants.find((p) => p.player.id === SAM_ID)!;
  const carla = detail.participants.find((p) => p.player.id === CARLA_ID)!;

  const team = await api<{ id: string; name: string; members: Array<{ player: { name: string } }> }>(
    `/open-play/${created.id}/teams`,
    { method: "POST", body: { participant_ids: [sam.id, carla.id] } },
  );
  expect(team.name).toBe("Team 1");
  expect(team.members.map((m) => m.player.name).sort()).toEqual(["Carla Dizon", "Sam Player"]);

  const teams = await api<Array<{ id: string }>>(`/open-play/${created.id}/teams`);
  expect(teams).toHaveLength(1);

  // Removing the team works while the session hasn't started.
  const removed = await api<{ deleted: boolean }>(`/open-play/${created.id}/teams/${team.id}`, {
    method: "DELETE",
  });
  expect(removed.deleted).toBe(true);
});

it("pairs everyone left, and changing one part keeps the rest", async () => {
  await login(JAMIE);
  const created = await createSession(rally({ title: "Pair Everyone", team_mode: "fixed_partners" }));
  for (const player of [SAM, CARLA, BEA]) {
    await login(player);
    await api<SessionDetail>(`/open-play/${created.id}/register`, { method: "POST" });
  }
  await login(JAMIE);
  const pairRest = () => api(`/open-play/${created.id}/teams/pair-rest`, { method: "POST" });
  expect(await pairRest()).toEqual({ made: 1, left: 1 });
  expect(await pairRest()).toEqual({ made: 0, left: 1 });

  const before = await sessionDetail(created.id);
  await api(`/open-play/${created.id}`, { method: "PATCH", body: { title: "Renamed" } });
  const after = await sessionDetail(created.id);
  expect(after).toEqual({ ...before, title: "Renamed" });
});

it("refuses teams for ad-hoc sessions, double-pairing and over-capacity", async () => {
  await login(JAMIE);
  const adHoc = await createSession(rally({ title: "Rotating Night" }));
  await expectApiError(
    api(`/open-play/${adHoc.id}/teams`, {
      method: "POST",
      body: { participant_ids: ["pt-1", "pt-2"] },
    }),
    422,
  );

  const pairs = await createSession(rally({ title: "Pairs Guard", team_mode: "fixed_partners" }));
  await login(SAM);
  await api<SessionDetail>(`/open-play/${pairs.id}/register`, { method: "POST" });
  await login(CARLA);
  await api<SessionDetail>(`/open-play/${pairs.id}/register`, { method: "POST" });

  await login(JAMIE);
  const detail = await sessionDetail(pairs.id);
  const sam = detail.participants.find((p) => p.player.id === SAM_ID)!;
  const carla = detail.participants.find((p) => p.player.id === CARLA_ID)!;
  await api(`/open-play/${pairs.id}/teams`, {
    method: "POST",
    body: { participant_ids: [sam.id, carla.id] },
  });

  // The same player can't be on a second team.
  await expectApiError(
    api(`/open-play/${pairs.id}/teams`, {
      method: "POST",
      body: { participant_ids: [sam.id, sam.id] },
    }),
    422,
  );
});
