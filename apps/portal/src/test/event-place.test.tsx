import {
  CourtRequestNote,
  EventPlaceFields,
  eventPlaceDraft,
  eventPlaceInput,
  eventPlaceMissing,
} from "@courtflex/features";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

afterEach(cleanup);

const filled = {
  ...eventPlaceDraft(),
  name: " Barangay Gym ",
  address: "12 Mabini Street",
  city: "Marikina",
};

describe("an event at a place that isn't on CourtFlex", () => {
  it("asks for what players need to find it before it can be saved", () => {
    expect(eventPlaceMissing(eventPlaceDraft())).toMatch(/venue name/);
    expect(eventPlaceMissing({ ...filled, address: "" })).toMatch(/complete address/);
    expect(eventPlaceMissing({ ...filled, latitude: "14.6" })).toMatch(/both latitude and longitude/);
    expect(
      eventPlaceMissing({
        ...filled,
        courts: [
          { key: "a", name: "Court 1" },
          { key: "b", name: "court 1 " },
        ],
      }),
    ).toMatch(/different name/);
    expect(eventPlaceMissing(filled)).toBeNull();
  });

  it("sends tidy values, and keeps a saved court's id when it's renamed", () => {
    expect(eventPlaceInput(filled)).toEqual({
      venue_mode: "external",
      external_venue: {
        name: "Barangay Gym",
        address: "12 Mabini Street",
        barangay: null,
        city: "Marikina",
        province: null,
        map_url: null,
        latitude: null,
        longitude: null,
        instructions: null,
      },
      external_courts: [{ name: "Court 1" }],
    });

    const saved = eventPlaceDraft({
      venue: {
        external: true,
        name: "Gym",
        city: "Marikina",
        address: "12 Mabini Street",
        latitude: 14.6,
        longitude: 121.1,
        map_url: "https://maps.example/pin",
      },
      courts: [{ id: "31", name: "Gym A" }],
    });
    // The link was made from the pin, so it isn't sent back as the host's own.
    expect(saved.map_url).toBe("");
    expect(eventPlaceInput(saved).external_courts).toEqual([{ id: 31, name: "Gym A" }]);
  });

  it("adds and removes courts, and never drops the last one", () => {
    function Form() {
      const [place, setPlace] = useState(eventPlaceDraft());
      return <EventPlaceFields value={place} onChange={setPlace} error={() => undefined} />;
    }
    render(<Form />);
    expect(screen.getByRole("button", { name: "Remove Court 1" })).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: /Add court/ }));
    expect(screen.getByLabelText("Court 2 name")).toHaveProperty("value", "Court 2");
    fireEvent.click(screen.getByRole("button", { name: "Remove Court 1" }));
    expect(screen.getByLabelText("Court 1 name")).toHaveProperty("value", "Court 2");
  });
});

describe("an event waiting for the venue's courts", () => {
  it("tells the host and players different things, and nothing once approved", () => {
    const props = { venueName: "Riverside", noun: "session" as const };
    const { rerender, container } = render(
      <CourtRequestNote {...props} isHost request={{ status: "pending", reason: null }} />,
    );
    expect(screen.getByText(/Booking them yourself skips the wait/)).toBeTruthy();
    rerender(
      <CourtRequestNote
        {...props}
        isHost={false}
        request={{ status: "declined", reason: "Closed for repairs." }}
      />,
    );
    expect(container.textContent).not.toContain("Closed for repairs.");
    rerender(<CourtRequestNote {...props} isHost request={{ status: "approved", reason: null }} />);
    expect(container.textContent).toBe("");
  });
});
