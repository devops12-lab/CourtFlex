// Organizer sign-up: the email is confirmed by a code first, and applying opens
// nothing until a Super Admin approves it.
import { setupServer } from "msw/node";
import { handlers } from "@courtflex/mocks";
import { ApiError, api, configureApi } from "@courtflex/api";
import type { GuestCodeSent, Me, OrganizerQueue, OrganizerSignupResult } from "@courtflex/api";

const server = setupServer(...handlers);
vi.setConfig({ testTimeout: 30_000 });

beforeAll(() => {
  configureApi({ baseUrl: "http://localhost/api/v1" });
  server.listen({ onUnhandledFrame: "error" });
});
afterAll(() => server.close());
beforeEach(() => sessionStorage.clear());

const login = (email: string, password = "password") =>
  api<Me>("/auth/login", { method: "POST", body: { email, password } });
const admin = () => login("admin@example.test");

async function expectApiError(promise: Promise<unknown>, status: number) {
  const error = await promise.catch((e) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect((error as ApiError).status).toBe(status);
  return error as ApiError;
}

const application = (email: string, over: Record<string, unknown> = {}) => ({
  name: "Liza Fernandez",
  email,
  phone: "09171234567",
  password: "Password123",
  password_confirmation: "Password123",
  accept_terms: true,
  ...over,
});

const CODE = "246810"; // the mock always sends this code

const sendCode = (email: string) =>
  api<GuestCodeSent>("/organizer-signup/code", {
    method: "POST",
    body: { name: "Liza Fernandez", email },
  });

const confirmCode = (verification_id: string, code = CODE) =>
  api("/organizer-signup/verify", { method: "POST", body: { verification_id, code } });

/** Confirms the email first, the way the form does, then applies. */
const apply = async (email: string, over: Record<string, unknown> = {}) => {
  const sent = await sendCode(email);
  await confirmCode(sent.verification_id);
  return api<OrganizerSignupResult>("/organizer-signup", {
    method: "POST",
    body: { ...application(email, over), verification_id: sent.verification_id },
  });
};

const queue = (status = "pending") =>
  api<OrganizerQueue>(`/admin/organizer-applications?status=${status}`);

const decide = (id: string, body: { decision: "approve" | "reject"; reason?: string }) =>
  api(`/admin/organizer-applications/${id}/decision`, { method: "POST", body });

const APPLICANT = "liza.organizer@example.test";

describe("Organizer sign-up", () => {
  it("won't create anything until the email code is confirmed", async () => {
    // No code at all: a bot posting straight to the API is refused.
    const missing = await expectApiError(
      api("/organizer-signup", { method: "POST", body: application("no.code@example.test") }),
      422,
    );
    expect(missing.field("verification_id")).toContain("Verify your email");

    // A code was sent but never confirmed.
    const sent = await sendCode("no.code@example.test");
    const unconfirmed = await expectApiError(
      api("/organizer-signup", {
        method: "POST",
        body: { ...application("no.code@example.test"), verification_id: sent.verification_id },
      }),
      422,
    );
    expect(unconfirmed.field("verification_id")).toBeTruthy();

    const wrong = await expectApiError(confirmCode(sent.verification_id, "000000"), 422);
    expect(wrong.field("code")).toBeTruthy();

    const status = await api<{ status: string | null }>(
      "/organizer-signup/status?email=no.code%40example.test",
    );
    expect(status.status).toBeNull();
  });

  it("creates a locked account: nothing opens until it is approved", async () => {
    const sent = await apply(APPLICANT);
    expect(sent).toMatchObject({ status: "pending_review", email: APPLICANT });
    expect(sent.application_id).toBeTruthy();

    const error = await expectApiError(login(APPLICANT, "Password123"), 403);
    expect(error.message).toContain("waiting for approval");

    const status = await api<{ status: string | null }>(
      `/organizer-signup/status?email=${encodeURIComponent(APPLICANT)}`,
    );
    expect(status.status).toBe("pending");
  });

  it("checks the details before creating anything", async () => {
    const weak = await expectApiError(
      apply("weak.password@example.test", { password: "short" }),
      422,
    );
    expect(weak.field("password")).toBeTruthy();

    const mismatch = await expectApiError(
      apply("mismatch@example.test", { password_confirmation: "Password456" }),
      422,
    );
    expect(mismatch.field("password_confirmation")).toBeTruthy();

    const duplicate = await expectApiError(apply(APPLICANT), 422);
    expect(duplicate.field("email")).toContain("already applied");

    const terms = await expectApiError(
      apply("no.terms@example.test", { accept_terms: false }),
      422,
    );
    expect(terms.field("accept_terms")).toBeTruthy();
  });

  it("keeps the queue for Super Admins", async () => {
    await login("player1@example.test");
    await expectApiError(queue(), 403);
  });

  it("approving opens the account, and the organizer area with it", async () => {
    await admin();
    const waiting = await queue();
    const mine = waiting.applications.find((a) => a.applicant.email === APPLICANT)!;
    expect(mine).toMatchObject({ status: "pending", community_name: "Liza Fernandez" });
    expect(waiting.counts.pending).toBeGreaterThan(0);

    const approved = await api<{ status: string }>(
      `/admin/organizer-applications/${mine.id}/decision`,
      { method: "POST", body: { decision: "approve" } },
    );
    expect(approved.status).toBe("approved");

    // Reviewing it twice is a conflict, not a silent second decision.
    await expectApiError(decide(mine.id, { decision: "approve" }), 409);

    const me = await login(APPLICANT, "Password123");
    expect(me).toMatchObject({ is_organizer: true, can_start_club: true, can_organize: true });
  });

  it("declining needs a reason, and the applicant is told it", async () => {
    await admin();
    const sent = await apply("declined.organizer@example.test");
    const waiting = await queue();
    const mine = waiting.applications.find((a) => a.id === sent.application_id)!;

    const tooShort = await expectApiError(decide(mine.id, { decision: "reject", reason: "no" }), 422);
    expect(tooShort.field("reason")).toBeTruthy();

    await decide(mine.id, {
      decision: "reject",
      reason: "We could not confirm a regular home court for this crew yet.",
    });

    const error = await expectApiError(login("declined.organizer@example.test", "Password123"), 403);
    expect(error.message).toContain("not approved");
    expect(error.message).toContain("regular home court");
  });
});
