// Tournaments stay in the portal. A card opens the venue's own tournament page and
// "Run a tournament" opens the venue's own editor; neither hands off to the player app's
// `/tournaments` pages, which are the players' side of the same tournament.
import { describe, expect, it, vi } from "vitest";
import { isValidElement } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter, matchRoutes, useParams } from "react-router";
import type * as Api from "@courtflex/api";
import type { Club, ClubMembershipSummary, Permission, TournamentSummary } from "@courtflex/api";
import { ClubContext } from "../app/club-context";
import { TournamentsPage } from "../modules/tournaments/TournamentsPage";
import { NewTournamentPage } from "../modules/tournaments/NewTournamentPage";
import { TournamentPage } from "../modules/tournaments/TournamentPage";
import { router } from "../app/router";

const state = vi.hoisted(() => ({ rows: [] as TournamentSummary[], canManage: true }));

vi.mock("@courtflex/api", async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  // The list itself is covered by the API tests; here it only has to render.
  useVenueTournaments: () => ({ data: state.rows, isPending: false, error: null }),
}));

const CLUB = {
  id: "7",
  name: "Lapu-Lapu Pickleball Club",
  city: "Lapu-Lapu",
  province: "Cebu",
  timezone: "Asia/Manila",
} as Club;

const tournament = (over: Partial<TournamentSummary> = {}): TournamentSummary => ({
  can_manage: false,
  id: "t-1",
  slug: "lapu-lapu-open-2026",
  name: "Lapu-Lapu Open 2026",
  host: { type: "venue", id: "7", name: "Lapu-Lapu Pickleball Club" },
  venue: { id: "7", name: "The Paddle Co. Court", city: "Lapu-Lapu" },
  format: "single_elimination",
  match_type: "doubles",
  status: "in_progress",
  starts_at: "2026-11-20T01:00:00.000Z",
  registration_closes_at: "2026-11-18T01:00:00.000Z",
  entries_count: 8,
  capacity: 16,
  entry_fee: "0",
  champion: null,
  ...over,
});

const context = () => ({
  club: CLUB,
  membership: {
    club_id: CLUB.id,
    club_slug: "lapu-lapu-pickleball-club",
    club_name: CLUB.name,
    role_key: "staff",
    staff_role: "frontdesk",
    permissions: ["viewBookings", "manageOpenPlay"] as Permission[],
  } as ClubMembershipSummary,
  can: (p: Permission) => state.canManage && (p === "manageOpenPlay" || p === "viewBookings"),
});

const PATH = "/v/lapu-lapu-pickleball-club/tournaments";

function AtTheSlug() {
  const { slug } = useParams();
  return <p>tournament page: {slug}</p>;
}

/** The list plus its two children, as `ClubLayout`'s outlet renders them. */
function openList() {
  const memory = createMemoryRouter(
    [
      { path: PATH, element: <TournamentsPage /> },
      { path: `${PATH}/new`, element: <p>new tournament editor</p> },
      { path: `${PATH}/:slug`, element: <AtTheSlug /> },
    ],
    { initialEntries: [PATH] },
  );
  render(
    <ClubContext.Provider value={context()}>
      <RouterProvider router={memory} />
    </ClubContext.Provider>,
  );
  return memory;
}

beforeEach(() => {
  state.rows = [tournament()];
  state.canManage = true;
});

describe("the tournaments list", () => {
  it("opens the tournament inside the venue's portal, not the player app", async () => {
    const user = userEvent.setup();
    const memory = openList();

    await user.click(screen.getByRole("link", { name: /Lapu-Lapu Open 2026/ }));

    expect(memory.state.location.pathname).toBe(`${PATH}/lapu-lapu-open-2026`);
    expect(screen.getByText("tournament page: lapu-lapu-open-2026")).toBeInTheDocument();
  });

  it("runs a new tournament in the venue's portal", async () => {
    const user = userEvent.setup();
    const memory = openList();

    const run = screen.getByRole("link", { name: /Run a tournament/ });
    expect(run).toHaveAttribute("href", `${PATH}/new`);
    await user.click(run);

    expect(memory.state.location.pathname).toBe(`${PATH}/new`);
    expect(screen.getByText("new tournament editor")).toBeInTheDocument();
  });

  it("only offers to run one to people who manage open play", () => {
    state.canManage = false;
    openList();
    expect(screen.queryByRole("link", { name: /Run a tournament/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Lapu-Lapu Open 2026/ })).toBeInTheDocument();
  });
});

describe("the tournament routes", () => {
  const leaf = (path: string) => {
    const matches = matchRoutes(router.routes, path);
    if (!matches) throw new Error(`${path} matches nothing`);
    return matches[matches.length - 1]!.route;
  };
  /** Which page a route renders, once its file is loaded. */
  const page = async (path: string) => {
    const { element } = leaf(path);
    if (!isValidElement(element)) return undefined;
    return (element.type as unknown as { load: () => Promise<unknown> }).load();
  };

  it("mounts the new pages under a venue, at both portals", async () => {
    expect(await page(`${PATH}/new`)).toBe(NewTournamentPage);
    expect(await page(`${PATH}/lapu-lapu-open-2026`)).toBe(TournamentPage);
    expect(await page(PATH)).toBe(TournamentsPage);
  });

  it("keeps the editor a fixed path, ahead of the slug route", async () => {
    // `/tournaments/new` must never be read as a tournament slug.
    expect(await page(`${PATH}/new`)).not.toBe(TournamentPage);
  });

  it("has no tournament page outside a venue, so nothing serves the player app's path", () => {
    const matches = matchRoutes(router.routes, "/tournaments/lapu-lapu-open-2026")!;
    expect(matches.at(-1)!.route.path).toBe("*");
  });
});
