import { Sheet } from "@courtflex/ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

it("stays open when a file picker inside it is cancelled, and still closes with Escape", () => {
  const onClose = vi.fn();
  render(
    <Sheet open onClose={onClose} title="New advertisement">
      <input type="file" aria-label="Photo" />
    </Sheet>,
  );

  fireEvent(screen.getByLabelText("Photo"), new Event("cancel", { bubbles: true }));
  expect(onClose).not.toHaveBeenCalled();

  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(onClose).toHaveBeenCalledOnce();
});
