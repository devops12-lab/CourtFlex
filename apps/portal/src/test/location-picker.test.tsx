import type { HomeLocation } from "@courtflex/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { LocationPicker } from "../../../player/src/pages/LocationPicker";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const place = (id: string) => ({ id, name: id });
const matched = {
  region: place("r"),
  province: place("p"),
  city: place("c"),
  barangay: place("b"),
} as HomeLocation;

it("fills in the address a map pin matched once, though the form passes a new handler each time", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ success: true, data: [] }));
  const fills: Array<string | null> = [];
  function VenueForm() {
    const [venue, setVenue] = useState<{ barangay: string | null }>({ barangay: null });
    return (
      <LocationPicker
        value={venue.barangay}
        externalChain={matched}
        onChange={(barangay) => {
          fills.push(barangay);
          // Stop here if it loops, so a failure reports instead of hanging.
          if (fills.length < 20) setVenue({ barangay });
        }}
      />
    );
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VenueForm />
    </QueryClientProvider>,
  );
  await act(async () => {
    await new Promise((done) => setTimeout(done, 50));
  });

  expect(fills).toEqual(["b"]);
});
