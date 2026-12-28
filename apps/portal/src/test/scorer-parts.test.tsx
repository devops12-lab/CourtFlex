import { formatPlace } from "@courtflex/api";
import { ConfirmResultSheet, ScorerSyncStatus } from "@courtflex/features";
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

describe("score sync status", () => {
  it.each([
    [{ sending: false, reconnecting: false, online: true }, "Score saved"],
    [{ sending: true, reconnecting: false, online: true }, "Saving"],
    [{ sending: true, reconnecting: true, online: true }, "Last tap not sent yet"],
    [{ sending: false, reconnecting: false, online: false }, "Offline"],
  ])("tells the scorer where the last tap is: %o", (state, text) => {
    render(<ScorerSyncStatus {...state} />);
    expect(screen.getByRole("status").textContent).toBe(text);
  });
});

describe("submitting a result", () => {
  const sheet = (early = false) => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmResultSheet
        open
        onClose={onClose}
        winner="Ana and Ben"
        score="11-7"
        early={early}
        submitting={false}
        disabled={false}
        onConfirm={onConfirm}
      />,
    );
    return { onConfirm, onClose };
  };

  it("shows the winner and score, and going back submits nothing", () => {
    const { onConfirm, onClose } = sheet();
    expect(screen.getByText("Ana and Ben").parentElement?.textContent).toBe("Ana and Ben won, 11-7.");
    fireEvent.click(screen.getByText("Go back"));
    expect(onClose).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("submits once confirmed, and warns when the match is being ended early", () => {
    const { onConfirm } = sheet(true);
    expect(screen.getByText(/ending this match early/)).toBeTruthy();
    fireEvent.click(screen.getByText("Submit result"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("place names", () => {
  it("leaves out the parts that are missing", () => {
    expect(formatPlace("Pasig", null, " ", "Metro Manila")).toBe("Pasig, Metro Manila");
    expect(formatPlace(null, undefined, "")).toBe("");
  });
});
