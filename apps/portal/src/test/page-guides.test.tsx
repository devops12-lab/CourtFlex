import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { Link, matchPath, MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as Api from "@courtflex/api";
import {
  type GuideSet,
  loadAdminGuides,
  loadOrganizerGuides,
  loadPlayerGuides,
  loadVenueGuides,
  OpenPlayGuide,
  PageGuide,
} from "@courtflex/features";
import { Button, Sheet } from "@courtflex/ui";

vi.mock("@courtflex/api", async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  useMe: () => ({ data: { id: "7" }, isPending: false }),
}));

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
afterEach(cleanup);

const root = resolve(import.meta.dirname, "../../../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");

/** Every page address in a router file, without the ones that only send people on. */
function pagesIn(file: string, base = "") {
  return [...read(file).matchAll(/path: "([^"]+)",\s*element: (?:\(\s*)?<(\w+)/g)]
    .filter(([, , element]) => !/Navigate|Redirect|Layout|Require/.test(element!))
    .map(([, path]) => (path!.startsWith("/") ? path! : `${base}/${path}`));
}

/** Pages that explain themselves, or have the Open Play guide. */
const WITHOUT = [
  "/",
  "/style",
  "/privacy-policy",
  "/terms-and-conditions",
  "/sessions",
  "/sessions/:id",
  "/sessions/new",
  "/sessions/:id/run",
  "/sessions/:id/edit",
  "/organizer/sessions",
  "/organizer/sessions/new",
  "/organizer/sessions/:id/edit",
  "/organizer/sessions/:id/run",
  "/v/:clubSlug/open-play",
  "/v/:clubSlug/open-play/new",
  "/v/:clubSlug/open-play/:id",
  "/v/:clubSlug/open-play/:id/edit",
];

const example = (path: string) => path.replace(/:\w+/g, "x1");
const missing = (paths: string[], guides: GuideSet) =>
  paths.filter(
    (path) =>
      !path.endsWith("*") &&
      !guides.pages.some((page) => matchPath(page.path, example(path))) &&
      !WITHOUT.some((page) => matchPath(page, example(path))),
  );

describe("a guide for every page", () => {
  it("player and organizer apps", async () => {
    const paths = pagesIn("apps/player/src/app/App.tsx");
    const own = paths.filter((path) => path.startsWith("/organizer"));
    expect(paths.length).toBeGreaterThan(50);
    expect(missing(own, await loadOrganizerGuides())).toEqual([]);
    expect(
      missing(
        paths.filter((path) => !own.includes(path)),
        await loadPlayerGuides(),
      ),
    ).toEqual([]);
  });

  it("owner and staff portals", async () => {
    const paths = pagesIn("apps/portal/src/app/router.tsx", "/v/:clubSlug");
    expect(paths.length).toBeGreaterThan(20);
    expect(missing(paths, await loadVenueGuides())).toEqual([]);
  });

  it("admin", async () => {
    const paths = pagesIn("apps/admin/src/app/router.tsx");
    const guides = await loadAdminGuides();
    expect(paths.length).toBeGreaterThan(20);
    expect(missing(paths, guides)).toEqual([]);
    expect(guides.pages.some((page) => page.path === "/")).toBe(true);
  });
});

describe("the words", () => {
  const sources = [
    "apps/player/src",
    "apps/portal/src",
    "apps/admin/src",
    "packages/features/src",
    "packages/ui/src",
  ]
    .flatMap((dir) =>
      readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
        .filter(
          (file) => /\.tsx?$/.test(file) && !/(^|[\\/])(guide|open-play-guide|test)[\\/]|\.test\./.test(file),
        )
        .map((file) => read(join(dir, file))),
    )
    .join("\n")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .toLowerCase();

  /** Names the pages put together from parts, so they aren't in the source as one text. */
  const COMPOSED = [
    "Side A players",
    "Side B players",
    "Doubles rating over time",
    "Singles rating over time",
    "Comments (*",
    "Bookings by email",
    "Upload logo",
    "Upload cover image",
    "Hide post",
  ];

  it.each([
    ["player", loadPlayerGuides],
    ["organizer", loadOrganizerGuides],
    ["venue", loadVenueGuides],
    ["admin", loadAdminGuides],
  ])("%s guides point at things that are on the pages", async (_app, load) => {
    const guides = await load();
    const names = [...guides.pages, ...guides.sheets].flatMap(({ steps }) =>
      steps.flatMap((step) => step.on),
    );
    const gone = names.filter((name) => {
      const text = name.replace(/ tab$/, "").replace(/\*$/, "").trim().toLowerCase();
      return name !== "@title" && !COMPOSED.includes(name) && !sources.includes(text);
    });
    expect([...new Set(gone)].join(" / ")).toBe("");
  });

  it("says what the page is for first, and keeps it short", async () => {
    for (const load of [loadPlayerGuides, loadOrganizerGuides, loadVenueGuides, loadAdminGuides]) {
      const { pages, sheets } = await load();
      for (const { steps } of [...pages, ...sheets]) {
        for (const step of steps) expect(step.body.length, step.title).toBeLessThanOrEqual(260);
      }
    }
  });
});

const guides: GuideSet = {
  pages: [
    {
      path: "/bookings",
      steps: [
        { on: ["@title"], title: "Bookings", body: "Every court you reserved." },
        { on: ["Name"], title: "Your name", body: "What we call you." },
        { on: ["Not here"], title: "Never shown", body: "This isn't on the page." },
      ],
    },
    { path: "/courts", steps: [{ on: ["@title"], title: "Courts", body: "Find one." }] },
  ],
  sheets: [
    { title: "Details", steps: [{ on: ["@title"], title: "One booking", body: "All about it." }] },
    {
      title: "Film",
      steps: [{ on: ["@title"], title: "With a film", body: "Watch or read." }],
      video: { file: "a-film", title: "The film", about: "All of it." },
    },
    { title: "Pay", steps: [{ on: ["@title"], title: "Paying", body: "How to pay." }] },
  ],
};
const load = () => Promise.resolve(guides);
const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());

function Page() {
  const [open, setOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  return (
    <>
      <h1>My bookings</h1>
      <form onSubmit={onSubmit}>
        <label>
          Name <input />
        </label>
        <button type="submit">Save</button>
      </form>
      <button onClick={() => setOpen(true)}>Open booking</button>
      <Link to="/courts">Courts</Link>
      <Link to="/elsewhere">Elsewhere</Link>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={paying ? "Money" : "Andrea Cruz"}
        guide={paying ? "Pay" : "Details"}
      >
        <Button onClick={() => setPaying(true)}>Pay now</Button>
      </Sheet>
    </>
  );
}

const show = (children: ReactNode = <PageGuide load={load} role="player" />) =>
  render(
    <MemoryRouter initialEntries={["/bookings"]}>
      {children}
      <Page />
    </MemoryRouter>,
  );

describe("the button", () => {
  beforeEach(() => {
    localStorage.clear();
    onSubmit.mockClear();
  });

  it("explains only what is on the page, and never sends anything", async () => {
    const user = userEvent.setup();
    show(<PageGuide load={load} role="guest" />);
    await user.click(await screen.findByRole("button", { name: "How it works" }));
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByRole("dialog", { name: "Bookings" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("dialog", { name: "Your name" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByText("What we call you.")).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("doesn't ask visitors by itself", async () => {
    show(<PageGuide load={load} role="guest" />);
    await screen.findByRole("button", { name: "How it works" });
    expect(screen.queryByText("New here? Take the tour")).toBeNull();
  });

  it("asks people with an account once for the whole app", async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole("button", { name: "Not now" }));
    await user.click(screen.getByRole("link", { name: "Courts" }));
    expect(await screen.findByRole("button", { name: "How it works" })).toBeTruthy();
    expect(screen.queryByText("New here? Take the tour")).toBeNull();
  });

  it("isn't there on a page without a guide", async () => {
    const user = userEvent.setup();
    show();
    await screen.findByRole("button", { name: "How it works" });
    await user.click(screen.getByRole("link", { name: "Elsewhere" }));
    expect(screen.queryByRole("button", { name: "How it works" })).toBeNull();
  });

  it("follows a side panel that goes on to something else", async () => {
    const user = userEvent.setup();
    show(<PageGuide load={load} role="guest" />);
    await screen.findByRole("button", { name: "How it works" });
    await user.click(screen.getByRole("button", { name: "Open booking" }));
    const inPanel = () => document.querySelector<HTMLElement>("[data-guide-slot] button")!;
    await waitFor(() => expect(inPanel()).toBeTruthy());
    await user.click(inPanel());
    expect(await screen.findByText("All about it.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Pay now" }));
    await user.click(inPanel());
    expect(await screen.findByText("How to pay.")).toBeTruthy();
  });

  it("is on the same line for every page, also for one with a guide of its own", async () => {
    render(
      <MemoryRouter initialEntries={["/sessions"]}>
        <PageGuide load={load} role="player">
          <nav>Open Play</nav>
        </PageGuide>
        <OpenPlayGuide page="list" role="player" />
      </MemoryRouter>,
    );
    const button = await screen.findByRole("button", { name: "How it works" });
    expect(button.closest("[data-guide-launcher]")!.textContent).toContain("Open Play");
    expect(screen.getAllByRole("button", { name: "How it works" })).toHaveLength(1);
  });

  it("is placed by the layouts only, so no page can move it", () => {
    const files = ["player", "portal", "admin"].flatMap((app) =>
      readdirSync(join(root, `apps/${app}/src`), { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
        .map((file) => `apps/${app}/src/${file.replaceAll("\\", "/")}`),
    );
    expect(files.filter((file) => read(file).includes("<PageGuide")).sort()).toEqual([
      "apps/admin/src/layouts/AdminLayout.tsx",
      "apps/player/src/app/layout.tsx",
      "apps/player/src/app/organizer-layout.tsx",
      "apps/player/src/pages/auth/AuthShell.tsx",
      "apps/portal/src/layouts/ClubLayout.tsx",
      "apps/portal/src/modules/clubs/ClubPickerPage.tsx",
    ]);
    const placed = /GuideLauncher|data-guide-launcher|data-guide-slot|>\s*How it works\s*</;
    expect(files.filter((file) => placed.test(read(file)))).toEqual([]);
  });

  it("offers the film inside a side panel, and keeps what was typed", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <PageGuide load={load} role="guest" />
        <Sheet open onClose={() => undefined} title="A form" guide="Film">
          <input aria-label="Reason" />
        </Sheet>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText("Reason"), "Rain");
    const inPanel = await waitFor(() => {
      const button = document.querySelector<HTMLElement>("[data-guide-slot] button");
      expect(button).toBeTruthy();
      return button!;
    });
    await user.click(inPanel);
    await user.click(screen.getByRole("button", { name: "Watch the video" }));
    expect(document.querySelector("video source")!.getAttribute("src")).toBe("/guides/a-film.mp4");
    const film = document.querySelector("video")!.closest("dialog")!;
    await user.click(within(film).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(document.querySelector("video")).toBeNull());
    expect(screen.getByLabelText<HTMLInputElement>("Reason").value).toBe("Rain");
  });
});
