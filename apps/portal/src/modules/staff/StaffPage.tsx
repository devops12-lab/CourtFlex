import { useState } from "react";
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, Plus, UserPlus, UserRound, Users } from "lucide-react";
import type { StaffMember, StaffRole } from "@courtflex/api";
import {
  formatDateShort,
  useCreateStaff,
  useRemoveStaff,
  useStaff,
  useSubscription,
  useUpdateStaffCredentials,
  useUpdateStaffRole,
} from "@courtflex/api";
import {
  Button,
  cn,
  DataTable,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Sheet,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { PlayerAvatar } from "@courtflex/features";
import { staffRoleLabels, useClubContext } from "../../app/club-context";
import { NotFoundPage } from "../clubs/NotFoundPage";
import { FormError, ReadOnlyNote, fieldError } from "../../shared/FormFeedback";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";

/** What each staff role can do, in the words staff use. The server enforces the real permissions. */
export const roleDescriptions: Record<StaffRole, string> = {
  manager: "Coordinates shift operations, walk-in bookings, payments, cancellations and open play.",
  frontdesk: "Books walk-ins, records payments at the counter, checks receipts and cancels bookings.",
  scorer: "Views the schedule, umpires matches and keeps the live score.",
};

/** The same, at a glance. */
const roleAbilities: Record<StaffRole, string[]> = {
  manager: ["Courts", "Bookings", "Payments", "Open play"],
  frontdesk: ["Walk-ins", "Payments", "Cancellations"],
  scorer: ["Schedule", "Live scoring"],
};

const assignable: StaffRole[] = ["manager", "frontdesk", "scorer"];

export function StaffPage() {
  const { club, can } = useClubContext();
  const allowed = can("manageClubStaff");
  const staff = useStaff(club.id);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<StaffMember | null>(null);

  if (!allowed) return <NotFoundPage message="Only the venue owner can manage staff." />;
  const editable = (m: StaffMember) => m.role_key !== "owner" && !m.is_you && !club.read_only;
  const rows = staff.data ?? [];
  const active = rows.filter((m) => m.status === "active").length;

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={Users}>Your team</PortalEyebrow>}
        title="Staff"
        description={`Everyone who works at ${club.name}. Each person signs in with their own email and password.`}
        actions={
          !club.read_only ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden />
              Create staff
            </Button>
          ) : undefined
        }
      />
      <div className="mt-4">
        <ReadOnlyNote />
      </div>

      {staff.data && rows.length > 0 && (
        <div className="app-card mt-5 grid grid-cols-2 divide-x divide-line/10 overflow-hidden sm:mt-6">
          <StaffCount label="Team" value={rows.length} />
          <StaffCount label="Active" value={active} tone="field" />
        </div>
      )}

      <StaffUsage />

      <div className="mt-6">
        {staff.error ? (
          <ErrorState message={staff.error.message} onRetry={() => staff.refetch()} />
        ) : (
          <DataTable<StaffMember>
            caption={`Staff at ${club.name}`}
            rows={staff.data}
            loading={staff.isPending}
            rowKey={(m) => m.membership_id}
            onRowClick={setSelected}
            isRowClickable={editable}
            rowActionLabel={(m) => `Manage ${m.user.name}`}
            minWidth={360}
            columns={[
              {
                key: "name",
                header: "Name",
                cell: (m) => (
                  <span className="flex items-center gap-3">
                    <PlayerAvatar
                      name={m.user.name}
                      src={m.user.avatar_url}
                      style={m.user.avatar_style}
                      frame={m.user.avatar_frame}
                      size="sm"
                    />
                    <span className="min-w-0">
                      <span className="block truncate">
                        {m.user.name}
                        {m.is_you && <span className="font-normal text-line-dim"> (you)</span>}
                      </span>
                      <span className="block truncate text-xs font-normal text-line-dim">{m.user.email}</span>
                    </span>
                  </span>
                ),
              },
              { key: "role", header: "Role", cell: (m) => staffRoleLabels[m.staff_role] },
              {
                key: "status",
                header: "Status",
                cell: (m) =>
                  m.status === "invited" ? (
                    <span className="text-signal-amber">Setup pending</span>
                  ) : (
                    <span>Active</span>
                  ),
              },
              {
                key: "joined",
                header: "Joined",
                hideOnMobile: true,
                cell: (m) => (m.joined_at ? formatDateShort(m.joined_at, club.timezone) : "Not yet"),
              },
            ]}
          />
        )}
      </div>

      <section className="app-panel mt-6 overflow-hidden sm:mt-8" aria-labelledby="roles-h">
        <div className="border-b border-line/10 px-4 py-3.5 sm:px-5">
          <h2 id="roles-h" className="text-base font-bold tracking-[-0.02em] sm:text-lg">
            What each role can do
          </h2>
          <p className="mt-0.5 text-sm text-line-dim">The server enforces the real permissions.</p>
        </div>
        <dl className="divide-y divide-line/10 px-4 sm:px-5">
          {(Object.keys(roleDescriptions) as StaffRole[]).map((r) => (
            <div key={r} className="grid gap-1 py-3.5 sm:grid-cols-[10rem_1fr] sm:gap-6">
              <dt className="font-semibold">{staffRoleLabels[r]}</dt>
              <dd className="text-sm text-line-dim sm:text-base">{roleDescriptions[r]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <CreateStaffSheet open={creating} onClose={() => setCreating(false)} />
      <MemberSheet member={selected} onClose={() => setSelected(null)} />
    </PortalPage>
  );
}

function StaffCount({ label, value, tone }: { label: string; value: number; tone?: "field" | "amber" }) {
  return (
    <div className="min-w-0 px-3 py-3.5 sm:px-5">
      <p className="truncate text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl leading-none font-extrabold font-condensed",
          tone === "field" && "text-success",
          tone === "amber" && "text-signal-amber",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function StaffUsage() {
  const { club, can } = useClubContext();
  const sub = useSubscription(club.id, can("manageClubSubscription"));
  const e = sub.data?.entitlements.find((x) => x.feature_key === "staff");
  if (!e || e.usage === undefined || !Number.isFinite(Number(e.limit_value))) return null;
  const limit = Number(e.limit_value);
  const full = e.usage >= limit;
  const pct = limit > 0 ? Math.min((e.usage / limit) * 100, 100) : 0;
  return (
    <div
      className={cn("app-panel mt-4 overflow-hidden p-4 sm:mt-5 sm:p-5", full && "border-signal-amber/35")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl border",
              full
                ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                : "border-field/25 bg-field/10 text-success",
            )}
          >
            <Users className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold">Staff accounts</p>
            <p className="text-sm text-line-dim">
              {e.usage} of {e.limit_value} on the {sub.data!.plan.name} plan
            </p>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold",
            full
              ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
              : "border-line/10 bg-court-raised/40 text-line-dim",
          )}
        >
          {full ? "Plan limit reached" : `${limit - e.usage} available`}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-court-raised">
        <span
          className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function RolePicker({
  value,
  onChange,
  name,
}: {
  value: StaffRole;
  onChange: (r: StaffRole) => void;
  name: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Role</legend>
      <div className="flex flex-col border-y court-line">
        {assignable.map((r) => (
          <label
            key={r}
            className={cn(
              "flex cursor-pointer gap-3 border-b court-line px-2 py-3 last:border-b-0 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
              value === r && "bg-court-raised",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={value === r}
              onChange={() => onChange(r)}
              className="mt-1 size-4 accent-[var(--color-ball)]"
            />
            <span>
              <span className="block font-semibold">{staffRoleLabels[r]}</span>
              <span className="block text-sm text-line-dim">{roleDescriptions[r]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PasswordField({
  label,
  placeholder,
  value,
  onChange,
  error,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (password: string) => void;
  error?: string;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const passwordChecks = [
    { label: "8+ characters", met: value.length >= 8 },
    { label: "A letter", met: /[A-Za-z]/.test(value) },
    { label: "A number", met: /\d/.test(value) },
  ];
  return (
    <div>
      <Field label={label} error={error}>
        {(p) => (
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
              aria-hidden
            />
            <Input
              {...p}
              className="h-12 pr-12 pl-10"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={placeholder}
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((shown) => !shown)}
              className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden />
              ) : (
                <Eye className="size-4" aria-hidden />
              )}
            </button>
          </div>
        )}
      </Field>
      <div className="mt-2 flex flex-wrap gap-1.5" aria-live="polite">
        {passwordChecks.map((check) => (
          <span
            key={check.label}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-2xs font-semibold transition-colors",
              check.met
                ? "border-field/25 bg-field/10 text-success"
                : "border-line/10 bg-court-deep/25 text-line-dim",
            )}
          >
            <Check className={cn("size-3", !check.met && "text-line-dim/35")} aria-hidden />
            {check.label}
          </span>
        ))}
      </div>
    </div>
  );
}

const createStaffFormId = "create-staff-form";

function CreateStaffSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { club } = useClubContext();
  const create = useCreateStaff(club.id);
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("frontdesk");
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "";
  const close = () => {
    create.reset();
    setName("");
    setEmail("");
    setPassword("");
    setRole("frontdesk");
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Create staff"
      description="Choose what they do, then set the email and password they sign in with. No invite email needed."
      footer={
        <div className="flex flex-col gap-2.5">
          <Button
            type="submit"
            form={createStaffFormId}
            variant="primary"
            size="lg"
            loading={create.isPending}
            disabled={!online}
            className="h-12 w-full justify-between px-5"
          >
            <span className="inline-flex items-center gap-2">
              <UserPlus className="size-4" aria-hidden />
              {create.isPending
                ? "Creating account…"
                : `Create ${staffRoleLabels[role].toLowerCase()} account`}
            </span>
            <ArrowRight className="size-4" aria-hidden />
          </Button>
          <p
            className={cn(
              "flex items-center justify-center gap-1.5 text-center text-xs leading-relaxed",
              online ? "text-line-dim" : "text-signal-amber",
            )}
          >
            {online ? (
              <>
                <Lock className="size-3.5 shrink-0" aria-hidden />
                They can sign in immediately with this password.
              </>
            ) : (
              "Reconnect to create this account."
            )}
          </p>
        </div>
      }
    >
      {open && (
        <form
          id={createStaffFormId}
          noValidate
          className="flex flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate(
              { name, email, password, staff_role: role },
              {
                onSuccess: (m) => {
                  toast({
                    tone: "success",
                    message: `${staffRoleLabels[m.staff_role]} account created for ${m.user.email}.`,
                  });
                  close();
                },
              },
            );
          }}
        >
          <div className="relative overflow-hidden rounded-2xl border border-ball/20 bg-court-deep/30 p-4 [background:radial-gradient(20rem_9rem_at_100%_0%,rgb(5_150_105/0.1),transparent_70%),linear-gradient(145deg,rgb(255_255_255/0.035),transparent_55%),rgb(0_19_33/0.38)]">
            <span
              aria-hidden
              className="absolute -top-14 -right-10 size-36 rounded-full border border-ball/10 shadow-[0_0_0_1.75rem_rgb(5_150_105/0.025)]"
            />
            <div className="relative flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-ball/30 bg-ball/10 text-accent shadow-[0_1px_0_rgb(255_255_255/0.08)_inset]">
                {initials ? (
                  <span className="text-sm font-extrabold tracking-[-0.03em]">{initials}</span>
                ) : (
                  <UserPlus className="size-5" aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-2xs font-bold tracking-[0.16em] text-accent uppercase">
                  {staffRoleLabels[role]} access
                </p>
                <p className="mt-1 truncate text-base font-bold">{name.trim() || "New team member"}</p>
                <p className="mt-0.5 truncate text-xs text-line-dim">
                  {email.trim() || "Their sign-in email"}
                </p>
              </div>
            </div>
            <ul className="relative mt-3 flex flex-wrap gap-1.5">
              {roleAbilities[role].map((ability) => (
                <li
                  key={ability}
                  className="inline-flex items-center gap-1 rounded-full border border-line/10 bg-court-deep/30 px-2 py-1 text-2xs font-semibold text-line-dim"
                >
                  <Check className="size-3 text-success" aria-hidden />
                  {ability}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6">
            <RolePicker value={role} onChange={setRole} name="new-staff-role" />
          </div>

          <div className="mt-6 flex items-center gap-3">
            <span className="app-eyebrow">Account details</span>
            <span className="h-px flex-1 bg-line/10" aria-hidden />
            <span className="text-2xs text-line-dim">All required</span>
          </div>

          <div className="mt-4 flex flex-col gap-4">
            <Field label="Full name" error={fieldError(create.error, "name")}>
              {(p) => (
                <div className="relative">
                  <UserRound
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
                    aria-hidden
                  />
                  <Input
                    {...p}
                    className="h-12 pl-10"
                    autoComplete="name"
                    autoCapitalize="words"
                    placeholder="Ana Reyes"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}
            </Field>

            <Field label="Email" error={fieldError(create.error, "email")}>
              {(p) => (
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
                    aria-hidden
                  />
                  <Input
                    {...p}
                    className="h-12 pl-10"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="ana@yourvenue.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              )}
            </Field>

            <PasswordField
              label="Password"
              placeholder="Create a password"
              value={password}
              onChange={setPassword}
              error={fieldError(create.error, "password")}
            />
          </div>

          {create.error && (
            <div className="mt-5 rounded-xl border border-signal-red/20 bg-signal-red/[0.045] p-3">
              <FormError error={create.error} fields={["name", "email", "password"]} />
            </div>
          )}
        </form>
      )}
    </Sheet>
  );
}

/** How a staff member signs in. The owner sets it only for accounts made for this job. */
function SignInDetails({ member }: { member: StaffMember }) {
  const { club } = useClubContext();
  const update = useUpdateStaffCredentials(club.id);
  const toast = useToast();
  const online = useOnline();
  const [email, setEmail] = useState(member.user.email);
  const [password, setPassword] = useState("");
  const newEmail = email.trim().toLowerCase() !== member.user.email.toLowerCase();
  if (member.can_update_sign_in === undefined) return null;
  return (
    <section
      aria-labelledby="sign-in-details-h"
      data-guide="Sign-in details"
      className="mt-7 border-t court-line pt-5"
    >
      <h3 id="sign-in-details-h" className="font-bold">
        Sign-in details
      </h3>
      {!member.can_update_sign_in ? (
        <p className="mt-1 text-sm text-line-dim">
          {member.user.name.split(" ")[0]} also uses this account outside your venue, so only they can change
          it. If they forgot their password, ask them to use “Forgot it?” on the sign-in page.
        </p>
      ) : (
        <form
          noValidate
          className="mt-1 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate(
              {
                membershipId: member.membership_id,
                ...(newEmail && { email }),
                ...(password && { password }),
              },
              {
                onSuccess: (m) => {
                  setPassword("");
                  setEmail(m.user.email);
                  toast({
                    tone: "success",
                    message: `${m.user.name} signs in with the new details from now on.`,
                  });
                },
              },
            );
          }}
        >
          <p className="text-sm text-line-dim">
            Saving signs them out everywhere. Give them the new details yourself.
          </p>
          <Field label="Email" error={fieldError(update.error, "email")}>
            {(p) => (
              <Input
                {...p}
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </Field>
          <PasswordField
            label="New password"
            placeholder="Leave empty to keep the old one"
            value={password}
            onChange={setPassword}
            error={fieldError(update.error, "password")}
          />
          <FormError error={update.error} fields={["email", "password"]} />
          <Button
            type="submit"
            size="lg"
            className="self-start"
            loading={update.isPending}
            disabled={!online || (!newEmail && !password)}
          >
            Save sign-in details
          </Button>
        </form>
      )}
    </section>
  );
}

function MemberSheet({ member, onClose }: { member: StaffMember | null; onClose: () => void }) {
  const { club } = useClubContext();
  const updateRole = useUpdateStaffRole(club.id);
  const remove = useRemoveStaff(club.id);
  const toast = useToast();
  const online = useOnline();
  const [role, setRole] = useState<StaffRole | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const current: StaffRole = role ?? member?.staff_role ?? "frontdesk";
  const close = () => {
    updateRole.reset();
    remove.reset();
    setRole(null);
    setConfirmRemove(false);
    onClose();
  };

  return (
    <Sheet
      open={!!member}
      onClose={close}
      title={member?.user.name ?? ""}
      guide="Staff member"
      description={
        member
          ? `${member.user.email}. ${member.status === "invited" ? "Setup pending." : "Active."}`
          : undefined
      }
    >
      {member && !confirmRemove && (
        <>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              updateRole.mutate(
                { membershipId: member.membership_id, staff_role: current },
                {
                  onSuccess: (m) => {
                    toast({
                      tone: "success",
                      message: `${m.user.name} is now ${staffRoleLabels[m.staff_role].toLowerCase()}.`,
                    });
                    close();
                  },
                },
              );
            }}
          >
            <RolePicker value={current} onChange={setRole} name="member-role" />
            <FormError error={updateRole.error} />
            <div className="flex flex-wrap gap-3">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={updateRole.isPending}
                disabled={!online || current === member.staff_role}
              >
                Save role
              </Button>
              <Button variant="danger" size="lg" onClick={() => setConfirmRemove(true)}>
                Remove from venue
              </Button>
            </div>
          </form>
          <SignInDetails key={member.membership_id} member={member} />
        </>
      )}
      {member && confirmRemove && (
        <div className="flex flex-col gap-5">
          <p>
            {member.user.name} loses access to {club.name} straight away. Bookings and payments they recorded
            keep their name.
          </p>
          <FormError error={remove.error} />
          <div className="flex flex-wrap gap-3">
            <Button
              variant="danger"
              size="lg"
              loading={remove.isPending}
              disabled={!online}
              onClick={() =>
                remove.mutate(member.membership_id, {
                  onSuccess: () => {
                    toast({ tone: "success", message: `${member.user.name} removed from ${club.name}.` });
                    close();
                  },
                })
              }
            >
              Remove {member.user.name.split(" ")[0]}
            </Button>
            <Button size="lg" onClick={() => setConfirmRemove(false)}>
              Keep them
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
