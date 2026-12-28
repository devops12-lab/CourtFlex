// The pieces every live page shares: photos, the "is this current?" line, and the
// host's choice of who can watch.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as Api from "@courtflex/api";
import type { EventShare } from "@courtflex/api";
import {
  EntryAvatars,
  EntryPlayersProvider,
  EventShareButton,
  LiveStatus,
  PlayerAvatar,
} from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";

const state = vi.hoisted(() => ({
  share: { url: null, visibility: "private" } as EventShare,
  update: vi.fn(),
}));

vi.mock("@courtflex/api", async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  useEventShare: () => ({ data: state.share, isPending: false, error: null }),
  useUpdateEventShare: () => ({ mutate: state.update, isPending: false }),
  // A private event lists who is invited.
  useEventInvites: () => ({ data: [], isPending: false, error: null }),
  useInviteToEvent: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  useRemoveInvite: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  usePlayerDirectory: () => ({ data: [], error: null }),
}));

const online = (value: boolean) => vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(value);

beforeEach(() => {
  vi.restoreAllMocks();
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  state.update.mockReset();
});

describe("player photos", () => {
  it("shows initials without a photo, and when the photo can't be loaded", () => {
    const { rerender, container } = render(<PlayerAvatar name="Ana Reyes" />);
    expect(container).toHaveTextContent("AR");

    rerender(<PlayerAvatar name="Ana Reyes" src="https://cdn.test/a.jpg" />);
    expect(container).not.toHaveTextContent("AR");
    fireEvent.error(container.querySelector("img")!);
    expect(container).toHaveTextContent("AR");
  });

  it("finds an entry's photos, and falls back to its name once it left the field", () => {
    const { container } = render(
      <EntryPlayersProvider entries={[{ id: "1", players: [{ name: "Ana Reyes" }, { name: "Ben Cruz" }] }]}>
        <EntryAvatars entry={{ id: "1", name: "Ana & Ben" }} />
        <EntryAvatars entry={{ id: "9", name: "Cy" }} />
      </EntryPlayersProvider>,
    );
    expect(container).toHaveTextContent("ARBCC");
  });
});

describe("LiveStatus", () => {
  const show = (over: Partial<Parameters<typeof LiveStatus>[0]> = {}) => {
    const onRefresh = vi.fn();
    render(<LiveStatus updatedAt={Date.now()} failing={false} live onRefresh={onRefresh} {...over} />);
    return onRefresh;
  };

  it("says a fresh page updates by itself", () => {
    online(true);
    show();
    expect(screen.getByText(/updates by itself/i)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says when it is reconnecting, and offers a refresh", async () => {
    online(true);
    const onRefresh = show({ failing: true });
    expect(screen.getByRole("status")).toHaveTextContent(/reconnecting/i);
    await userEvent.click(screen.getByRole("button", { name: /refresh now/i }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("marks old scores of a running event, but not of a finished one", () => {
    online(true);
    const old = Date.now() - 120_000;
    show({ updatedAt: old });
    expect(screen.getByRole("status")).toHaveTextContent(/not updated since/i);
    cleanup();
    show({ updatedAt: old, live: false });
    expect(screen.getByText(/last updated/i)).toBeInTheDocument();
  });

  it("says when the phone is offline", () => {
    online(false);
    show();
    expect(screen.getByRole("status")).toHaveTextContent(/offline/i);
  });
});

describe("EventShareButton", () => {
  const open = async () => {
    render(
      <ToastProvider>
        <EventShareButton kind="session" eventId="1" />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: /live page/i }));
  };

  it("gives no link while the event is private, and saves another choice", async () => {
    state.share = { url: null, visibility: "private" };
    await open();
    expect(screen.getByRole("radio", { name: /only people you invite/i })).toBeChecked();
    expect(screen.queryByRole("button", { name: /copy link/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: /everyone/i }));
    expect(state.update).toHaveBeenCalledWith("public", expect.anything());
  });

  it("shows the link once people can watch", async () => {
    state.share = { url: "https://play.test/live/friday", visibility: "public" };
    await open();
    expect(screen.getByText("https://play.test/live/friday")).toBeInTheDocument();
  });
});
