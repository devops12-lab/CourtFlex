import type * as Api from "@courtflex/api";
import type { StaffMember } from "@courtflex/api";
import { ToastProvider } from "@courtflex/ui";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { StaffPage } from "../modules/staff/StaffPage";

const create = vi.fn();
const change = vi.fn();
const member = (id: string, more: Partial<StaffMember>): StaffMember => ({
  membership_id: id,
  user: { id, name: `Person ${id}`, email: `${id}@example.test` },
  role_key: "staff",
  staff_role: "frontdesk",
  status: "active",
  invited_by: null,
  joined_at: "2026-12-01T00:00:00Z",
  is_you: false,
  can_update_sign_in: true,
  ...more,
});
const people = [member("ana", {}), member("ben", { can_update_sign_in: false, staff_role: "scorer" })];
const mutation = (mutate: typeof create) => ({ mutate, reset: vi.fn(), isPending: false, error: null });

vi.mock("@courtflex/api", async (importOriginal) => ({
  ...(await importOriginal<typeof Api>()),
  useStaff: () => ({ data: people, isPending: false, error: null }),
  useSubscription: () => ({}),
  useCreateStaff: () => mutation(create),
  useUpdateStaffCredentials: () => mutation(change),
  useUpdateStaffRole: () => mutation(vi.fn()),
  useRemoveStaff: () => mutation(vi.fn()),
}));
vi.mock("../app/club-context", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useClubContext: () => ({
    club: { id: "1", name: "Test Arena", read_only: false, timezone: "Asia/Manila" },
    can: () => true,
  }),
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
beforeEach(() => {
  create.mockClear();
  change.mockClear();
});
afterEach(cleanup);
const show = () =>
  render(
    <ToastProvider>
      <StaffPage />
    </ToastProvider>,
  );

it.each([
  ["Manager", "manager"],
  ["Front desk", "frontdesk"],
  ["Umpire / Scorer", "scorer"],
])("creates a %s with their own sign-in", async (label, role) => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole("button", { name: "Create staff" }));
  await user.click(screen.getByRole("radio", { name: new RegExp(`^${label}`) }));
  await user.type(screen.getByLabelText("Full name"), "Ana Reyes");
  await user.type(screen.getByLabelText("Email"), "ana@venue.test");
  await user.type(screen.getByLabelText("Password"), "Fresh12345");
  await user.click(screen.getByRole("button", { name: `Create ${label.toLowerCase()} account` }));
  expect(create.mock.calls[0]![0]).toEqual({
    name: "Ana Reyes",
    email: "ana@venue.test",
    password: "Fresh12345",
    staff_role: role,
  });
});

it("sends only the sign-in details that changed", async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getAllByText("Person ana")[0]!);
  const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save sign-in details" });
  expect(save.disabled).toBe(true);
  await user.type(screen.getByLabelText("New password"), "Fresh12345");
  await user.click(save);
  expect(change.mock.calls[0]![0]).toEqual({ membershipId: "ana", password: "Fresh12345" });
});

it("leaves an account used elsewhere to its own person", async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getAllByText("Person ben")[0]!);
  expect(screen.getByText(/only they can change/)).toBeTruthy();
  expect(screen.queryByLabelText("New password")).toBeNull();
});
