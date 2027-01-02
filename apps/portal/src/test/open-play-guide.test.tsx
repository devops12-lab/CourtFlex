import type * as Api from "@courtflex/api";
import { guideSteps, OpenPlayGuide } from "@courtflex/features";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@courtflex/api", async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  useMe: () => ({ data: { id: "7" }, isPending: false }),
}));

const submitted = vi.fn((e: React.FormEvent) => e.preventDefault());

/** A small stand-in for the form: three steps, one field that is locked. */
function Page() {
  const [step, setStep] = useState(1);
  return (
    <>
      <OpenPlayGuide page="form" role="owner" />
      <form onSubmit={submitted}>
        {step === 1 ? (
          <>
            <div data-guide="Day">
              <input aria-label="Day" />
            </div>
            <div data-guide="Repeat">
              <select aria-label="Repeat" disabled />
            </div>
          </>
        ) : step === 2 ? (
          <div data-guide="Points to win">
            <input aria-label="Points to win" />
          </div>
        ) : (
          <button type="submit" data-guide="Publish">
            Publish
          </button>
        )}
        {step < 3 && (
          <button type="button" data-guide="Next" onClick={() => setStep(step + 1)}>
            Next step
          </button>
        )}
      </form>
    </>
  );
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const card = () => screen.getByRole("dialog");

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("scrollBy", vi.fn());
  vi.stubGlobal("CSS", { escape: (s: string) => s });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
// Each test is long after the last one, so an open guide doesn't go along into it.
const realNow = Date.now.bind(Date);
let later = 0;
beforeEach(() => {
  later += 3_600_000;
  vi.spyOn(Date, "now").mockImplementation(() => realNow() + later);
  localStorage.clear();
  submitted.mockClear();
});
afterEach(cleanup);

describe("the Open Play guide", () => {
  it("asks once, and stays available from the button", () => {
    const first = render(<Page />);
    expect(screen.getByText("New here? Take the tour")).toBeTruthy();
    press("Not now");
    first.unmount();

    render(<Page />);
    expect(screen.queryByText("New here? Take the tour")).toBeNull();
    press("How it works");
    press("Start");
    expect(card().textContent).toContain("Day");
  });

  it("follows the form, explains a locked field, and never presses anything", async () => {
    render(<Page />);
    press("Start");
    expect(card().textContent).toContain("1 of 3");
    press("Next");
    await waitFor(() => expect(card().textContent).toContain("A saved session can't repeat."));
    press("Next");
    expect(card().textContent).toContain("Press Next in the form to go on.");
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();

    press("Next step");
    await waitFor(() => expect(card().textContent).toContain("The score that wins a game"));
    press("Next step");
    await waitFor(() => expect(card().textContent).toContain("the courts are held for you"));
    press("Done");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "How it works" }));
    expect(submitted).not.toHaveBeenCalled();
  });

  it("closes with Escape, and steps aside for a sheet", async () => {
    render(<Page />);
    press("Start");
    const sheet = document.createElement("dialog");
    act(() => {
      document.body.append(sheet);
      sheet.setAttribute("open", "");
    });
    await waitFor(() =>
      expect(screen.queryByText("1 of 3", { exact: false })?.closest("[hidden]")).toBeTruthy(),
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.body.textContent).toContain("1 of 3");
    sheet.remove();
    await waitFor(() => expect(document.querySelector("body > div[hidden]")).toBeNull());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes along to the next page, unless it was closed", () => {
    const list = render(<Page />);
    press("Start");
    list.unmount();
    const form = render(<Page />);
    expect(card()).toBeTruthy();
    press("Close the guide");
    form.unmount();
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("downloads no video before someone presses play", () => {
    render(<Page />);
    press("Watch the video");
    const video = document.querySelector("video")!;
    expect(video.getAttribute("preload")).toBe("none");
    expect(video.querySelector("source")!.getAttribute("src")).toBe("/guides/open-play-owners-and-staff.mp4");
    expect(video.querySelector("track")!.getAttribute("kind")).toBe("captions");
  });

  it("speaks to each role", () => {
    const body = (role: "owner" | "staff" | "organizer" | "player") =>
      guideSteps("form", role).find((s) => s.title === "Publish")!.body;
    expect(body("owner")).toContain("join right away");
    expect(body("staff")).toContain("owner first");
    expect(body("organizer")).toContain("the venue answers first");
    expect(body("player")).toContain("venue first");
    expect(guideSteps("list", "player").some((s) => s.title === "Sessions waiting for a yes")).toBe(false);
  });
});
