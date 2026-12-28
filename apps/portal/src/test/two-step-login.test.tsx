import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { LoginPage } from "../../../player/src/pages/LoginPage";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("asks for the authenticator code only once the server says it's needed, then sends it", async () => {
  const sent: Array<Record<string, string>> = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (!String(url).includes("/auth/login")) return Response.json({ message: "No." }, { status: 401 });
    sent.push(JSON.parse(String(init?.body)) as Record<string, string>);
    const message = "Enter the 6-digit code from your authenticator app.";
    return Response.json({ success: false, message, errors: { mfa_code: [message] } }, { status: 422 });
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  fireEvent.change(await screen.findByLabelText("Email address"), { target: { value: "a@example.test" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret-words" } });
  expect(screen.queryByLabelText("Authenticator code")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  fireEvent.change(await screen.findByLabelText("Authenticator code"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => expect(sent).toHaveLength(2));

  expect(sent[0]).not.toHaveProperty("mfa_code");
  expect(sent[1]).toMatchObject({ email: "a@example.test", password: "secret-words", mfa_code: "123456" });
});
