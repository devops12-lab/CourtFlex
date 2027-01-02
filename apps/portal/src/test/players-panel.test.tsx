import type * as Api from "@courtflex/api";
import type { SessionDetail, SessionParticipant } from "@courtflex/api";
import { PlayersPanel } from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// The test browser has no device storage, which only offline check-in needs.
vi.mock("@courtflex/api", async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  canCheckInOffline: async () => false,
}));

// The test browser can't open a dialog. This does what real ones do, including the late "close".
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    setTimeout(() => this.dispatchEvent(new Event("close")));
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function person(id: string, name: string, more: Partial<SessionParticipant>): SessionParticipant {
  return {
    id,
    player: { id: `u${id}`, name, skill_level: "novice", avatar_url: null },
    status: "registered",
    queue_state: null,
    waitlist_position: null,
    is_member: false,
    registered_at: "2026-12-29T00:00:00Z",
    checked_in_at: null,
    fee_due: "150.00",
    fee_paid: "0.00",
    fee_status: "unpaid",
    payment_method: null,
    payment_reference: null,
    receipt_url: null,
    games_played: 0,
    ...more,
  } as SessionParticipant;
}

function open(participants: SessionParticipant[], more: Partial<SessionDetail> = {}) {
  const fetched = vi.fn(async () => new Response(JSON.stringify({ message: "No" }), { status: 409 }));
  vi.stubGlobal("fetch", fetched);
  const session = {
    id: "9",
    title: "Friday Games",
    status: "published",
    fee: "150.00",
    open_spots: 0,
    join_rules: { approval: "manual", waitlist: "offer", guests_per_player: 1 },
    participants,
    ...more,
  } as unknown as SessionDetail;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <PlayersPanel session={session} canRefund />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return fetched;
}

const everyone = [
  person("1", "Ria Request", { status: "requested" }),
  person("2", "Coco Confirmed", {}),
  person("3", "Wally Wait", { status: "waitlisted", waitlist_position: 1 }),
  person("4", "Checked Chris", { status: "checked_in" }),
  person("5", "Nora No-show", { status: "no_show" }),
  person("6", "Dan Declined", { status: "declined", decision_reason: "Level too high" }),
  person("7", "Gia Guest", { is_guest: true, invited_by: "Coco Confirmed" }),
];
const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));

describe("the players list", () => {
  it("puts each player under one tab", () => {
    open(everyone);
    for (const [name, person, count] of [
      [/^Requests/, "Ria Request", 1],
      [/^Confirmed/, "Coco Confirmed", 2],
      [/^Waitlist/, "Wally Wait", 1],
      [/^Checked in/, "Checked Chris", 1],
      [/^No-show/, "Nora No-show", 1],
      [/^Cancelled/, "Dan Declined", 1],
    ] as const) {
      tab(name);
      expect(screen.getByText(person)).toBeTruthy();
      expect(screen.getAllByRole("listitem")).toHaveLength(count);
    }
    expect(screen.getByText("Level too high")).toBeTruthy();
  });

  it("shows who brought a guest", () => {
    open(everyone);
    tab(/^Confirmed/);
    expect(screen.getByText("Guest")).toBeTruthy();
    expect(screen.getByText("Brought by Coco Confirmed")).toBeTruthy();
  });

  it("sends an approval for the player it belongs to", async () => {
    const fetched = open(everyone);
    tab(/^Requests/);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await vi.waitFor(() =>
      expect(fetched.mock.calls.map((call) => String((call as unknown[])[0])).join(" ")).toMatch(
        /open-play\/9\/participants\/1\/approve/,
      ),
    );
  });

  it("can't give a spot away when the session is full", () => {
    open(everyone);
    tab(/^Waitlist/);
    expect(screen.getByRole("button", { name: "Give spot" })).toHaveProperty("disabled", true);
  });

  it("goes from a player's details to removing them", async () => {
    open(everyone);
    tab(/^Checked in/);
    tab(/^Confirmed/);
    fireEvent.click(screen.getByRole("button", { name: "More for Coco Confirmed" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    // Browsers report the first sheet's close after the next one is already open.
    await act(() => new Promise((done) => setTimeout(done, 20)));
    expect(screen.getByRole("button", { name: "Remove player" })).toBeTruthy();
  });

  it("keeps money away from co-hosts", () => {
    open(everyone, { can_handle_payments: false });
    tab(/^Confirmed/);
    expect(screen.queryByRole("button", { name: "Payments" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Take ₱/ })).toBeNull();
  });

  it("asks to open check-in first, instead of offering buttons the server refuses", async () => {
    const fetched = open(everyone, { lifecycle_stage: "published" });
    tab(/^Confirmed/);
    expect(screen.queryByRole("button", { name: /^Check in/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open check-in" }));
    await vi.waitFor(
      () =>
        expect(fetched.mock.calls.map((call) => String((call as unknown[])[0])).join(" ")).toMatch(
          /open-play\/9\/lifecycle/,
        ),
      { timeout: 5000 },
    );
  });

  // An older server doesn't say, so it decides by itself.
  it.each(["check_in_open", "ready", undefined] as const)("checks players in at stage %s", (stage) => {
    open(everyone, { lifecycle_stage: stage });
    tab(/^Confirmed/);
    expect(screen.queryByRole("button", { name: "Open check-in" })).toBeNull();
    expect(screen.getByRole("button", { name: "Check in all (2)" })).toBeTruthy();
  });
});
