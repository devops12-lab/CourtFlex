import { ConflictResolutionPanel } from "@courtflex/features";
import type { SyncConflictRecord } from "@courtflex/api";
import { ConfirmSheet, ToastProvider, useToast } from "@courtflex/ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// jsdom has no native dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(cleanup);

describe("toasts", () => {
  it("shows a repeated message once", () => {
    function Repeat() {
      const toast = useToast();
      return <button onClick={() => toast({ tone: "error", message: "Court 2 is taken." })}>Try</button>;
    }
    render(
      <ToastProvider>
        <Repeat />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText("Try"));
    fireEvent.click(screen.getByText("Try"));
    expect(screen.getAllByText("Court 2 is taken.")).toHaveLength(1);
  });
});

describe("the confirm step", () => {
  it("does nothing until the named action is chosen", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmSheet
        open
        onClose={onClose}
        title="Cancel this match?"
        body="The players go back in the queue."
        confirmLabel="Cancel match"
        keepLabel="Keep match"
        onConfirm={onConfirm}
      />,
    );
    fireEvent.click(screen.getByText("Keep match"));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Cancel match"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("a change that needs a choice", () => {
  it("is explained without codes, versions or raw data", () => {
    const conflict: SyncConflictRecord = {
      id: "srv_9",
      entityType: "booking",
      entityId: "4711",
      reason: "slot_taken",
      localVersion: 1,
      serverVersion: 3,
      localPayload: { court_id: 88, status: "pending_payment", idempotency_key: "abc-123" },
      serverPayload: { version: 3 },
      status: "open",
      userId: "2",
      createdAt: "2026-12-23T04:00:00Z",
    };
    const { container } = render(<ConflictResolutionPanel conflicts={[conflict]} onResolved={() => {}} />);
    expect(screen.getByText("Someone else booked this time first. Choose another time.")).toBeTruthy();
    expect(screen.getByText("pending payment")).toBeTruthy();
    for (const hidden of ["slot_taken", "4711", "abc-123", "v3", "{"]) {
      expect(container.textContent).not.toContain(hidden);
    }
  });
});

describe("reviewing desk work that couldn't be saved", () => {
  const conflict: SyncConflictRecord = {
    id: "srv_12",
    entityType: "desk",
    entityId: "tmp_bk_1",
    reason: "slot_taken",
    localVersion: 1,
    serverVersion: 1,
    localPayload: { kind: "walk_in", body: { guest_name: "Late Guest" } },
    serverPayload: {},
    status: "open",
    userId: "2",
    createdAt: "2026-12-23T04:00:00Z",
    review: {
      summary: "Walk-in booking for Late Guest",
      reasonText: "The court time was booked by someone else while this device was offline.",
      message: "That slot is no longer available.",
      madeBy: { id: "7", name: "Dana Desk" },
      device: { id: "desk-tablet", name: "Front desk tablet", platform: null },
      madeAt: "2026-12-23T04:00:00Z",
      clientOperationId: "op-walk",
      waiting: [{ clientOperationId: "op-cash", entityType: "desk", summary: "Cash payment of ₱400.00" }],
      actions: ["retry", "keep_server", "dismiss"],
      needsNote: true,
      resolvedBy: null,
    },
  };

  it("says what happened, who did it on which device, and what is waiting on it", () => {
    render(<ConflictResolutionPanel conflicts={[conflict]} onResolved={() => {}} />);
    expect(screen.getByText("Walk-in booking for Late Guest")).toBeTruthy();
    expect(screen.getByText(/Dana Desk · on Front desk tablet/)).toBeTruthy();
    expect(screen.getByText("Cash payment of ₱400.00")).toBeTruthy();
    expect(screen.getByText("Late Guest")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Try again/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Use mine instead/ })).toBeNull();
  });

  it("asks what was done instead before closing it without saving", () => {
    const onResolved = vi.fn();
    render(<ConflictResolutionPanel conflicts={[conflict]} onResolved={onResolved} />);
    fireEvent.click(screen.getByRole("button", { name: /Keep what's saved now/ }));
    expect(screen.getByRole("alert").textContent).toContain("Say what was done instead");
    expect(onResolved).not.toHaveBeenCalled();
  });
});
