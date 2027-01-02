import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider, useParams } from "react-router";
import { api, forgetPageAddresses, learnPageAddresses } from "@courtflex/api";
import { usePageRecord } from "@courtflex/features";

const NAME = "friday-dinks-x7k9qp";
const answer = vi.fn();

function Page() {
  const id = usePageRecord("sessions", useParams().sessionId, "tok");
  return <p>Record: {id ?? "looking"}</p>;
}

function open(address: string) {
  const router = createMemoryRouter([{ path: "/sessions/:sessionId/report", element: <Page /> }], {
    initialEntries: [`/sessions/${address}/report?token=tok`],
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  forgetPageAddresses();
  vi.stubGlobal("fetch", answer);
  answer.mockImplementation(() =>
    Promise.resolve(Response.json({ success: true, data: { id: "5", public_path: `/sessions/${NAME}` } })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  answer.mockReset();
});

test("a name is looked up once, with the link's token, and gives the number", async () => {
  open(NAME);

  expect(await screen.findByText("Record: 5")).toBeInTheDocument();
  expect(answer).toHaveBeenCalledTimes(1);
  expect(String(answer.mock.calls[0]![0])).toContain(`/open-play/${NAME}?token=tok`);
});

test("a known name opens without a connection", () => {
  learnPageAddresses({ id: "5", public_path: `/sessions/${NAME}` });
  answer.mockRejectedValue(new TypeError("offline"));
  open(NAME);

  expect(screen.getByText("Record: 5")).toBeInTheDocument();
  expect(answer).not.toHaveBeenCalled();
});

test("an old address with a number becomes the name once the server tells it", async () => {
  const router = open("5");
  expect(screen.getByText("Record: 5")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/sessions/5/report");

  await api("/open-play/5");

  await waitFor(() => expect(router.state.location.pathname).toBe(`/sessions/${NAME}/report`));
  expect(router.state.location.search).toBe("?token=tok");
  expect(router.state.historyAction).toBe("REPLACE");
  expect(screen.getByText("Record: 5")).toBeInTheDocument();
});

test("a name that opens nothing goes to the page, which shows its own message", async () => {
  answer.mockImplementation(() => Promise.resolve(Response.json({ message: "Not found" }, { status: 404 })));
  open("no-such-session");

  expect(await screen.findByText("Record: no-such-session")).toBeInTheDocument();
});
