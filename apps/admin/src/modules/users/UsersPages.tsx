import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Crosshair,
  KeyRound,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  UserCheck,
  UserRound,
  UserX,
  Users,
  X,
} from "lucide-react";
import type { AdminUserRow, ClubRole, CreatableRole, UserGender, UserRole, UserStatus } from "@courtflex/api";
import {
  ApiError,
  useAdminUser,
  useAdminUsers,
  useAdminVenues,
  useCreateAdminUser,
  useDeleteAdminUser,
  useMe,
  useSendPasswordReset,
  useUpdateAdminUser,
  useUserStatus,
} from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  SearchSelect,
  SectionHeader,
  Segmented,
  Select,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { PlayerAvatar } from "@courtflex/features";
import { DirectoryView } from "./UserDirectory";
import { AccountActivity, VerifyEmailPanel } from "./UserActivity";
import { HeroStat, InfoRow } from "../../shared/detail";
import { History } from "../../shared/org";
import { Pager, paginate, usePageParam } from "../../shared/pagination";
import { ListRow, ListSkeleton, RowAside } from "../../shared/rows";
import { ago } from "../../shared/time";

export const roleLabels: Record<UserRole, string> = {
  admin: "Admin",
  sysadmin: "System Admin",
  owner: "Owner",
  staff: "Staff",
  club_admin: "Club admin",
  organizer: "Organizer",
  player: "Player",
};

/** The roles an Admin can create, in the order they appear in the form. */
const creatableRoles: Array<{ value: CreatableRole; label: string; hint: string }> = [
  { value: "player", label: "Player", hint: "Books courts and joins clubs, open plays and tournaments." },
  { value: "owner", label: "Owner", hint: "Runs a venue: courts, staff, payments and reports." },
  { value: "staff", label: "Staff", hint: "Helps at a venue: bookings, check-ins and court work." },
  { value: "organizer", label: "Organizer", hint: "Runs tournaments and club activities." },
  { value: "admin", label: "Admin", hint: "Full control of the whole platform." },
];

const needsVenue = (role: CreatableRole) => role === "owner" || role === "staff" || role === "organizer";
const venueRoleLabels: Record<ClubRole, string> = {
  owner: "Owner",
  organizer: "Organizer",
  staff: "Staff",
};
const statusLabels: Record<UserStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  unverified: "Email not confirmed",
};

const statusFilters: Array<{ value: "" | UserStatus; label: string }> = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "unverified", label: "Unconfirmed" },
];

function StatusBadge({ status }: { status: UserStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap",
        status === "active"
          ? "border-field/60 text-success"
          : status === "suspended"
            ? "border-signal-red/70 text-signal-red"
            : "border-dashed border-signal-amber text-signal-amber",
      )}
    >
      {statusLabels[status]}
    </span>
  );
}

/** A person's monogram takes the colour of where their account stands. */
const userTone: Record<UserStatus, string> = {
  active: "border-field/25 bg-field/10 text-success",
  suspended: "border-signal-red/25 bg-signal-red/8 text-signal-red",
  unverified: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
};

/** "Owner at Mauban Pickleball Courts", or the roles in plain words. */
function describe(r: AdminUserRow) {
  const parts = r.venue_roles.map((v) => `${venueRoleLabels[v.role_key]} at ${v.club_name}`);
  const venueKeys = new Set(r.venue_roles.map((v) => v.role_key));
  for (const role of r.roles) {
    if ((role === "owner" || role === "staff") && venueKeys.has(role)) continue;
    parts.push(roleLabels[role]);
  }
  return parts.join(", ") || "No role yet";
}

type UserCounts = Record<"" | UserStatus, number>;

function tally(rows: AdminUserRow[]): UserCounts {
  const counts: UserCounts = { "": rows.length, active: 0, suspended: 0, unverified: 0 };
  for (const r of rows) counts[r.status] += 1;
  return counts;
}

function UserRow({ user }: { user: AdminUserRow }) {
  return (
    <ListRow
      to={`/users/${user.id}`}
      name={user.name}
      tone={userTone[user.status]}
      leading={
        <PlayerAvatar
          name={user.name}
          src={user.avatar_url}
          style={user.avatar_style}
          frame={user.avatar_frame}
          size="sm"
        />
      }
      badge={<StatusBadge status={user.status} />}
      meta={describe(user)}
      sub={user.email}
      aside={<RowAside label="Mobile">{user.phone ?? "None"}</RowAside>}
    />
  );
}

const tabs = [
  { value: "players", label: "Players" },
  { value: "owners", label: "Owners and staff" },
  { value: "organizers", label: "Organizers" },
  { value: "all", label: "All accounts" },
] as const;
type UsersTab = (typeof tabs)[number]["value"];

export function UsersPage() {
  const [adding, setAdding] = useState(false);
  const [params, setParams] = useSearchParams();
  const tab: UsersTab = tabs.find((row) => row.value === params.get("tab"))?.value ?? "players";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="People on the platform"
        title="Users"
        description="Players, venue owners with their staff, and organizers. Open an account for its history, plans and payments."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            New user
          </Button>
        }
      />
      <Segmented<UsersTab>
        label="Show"
        value={tab}
        onChange={(next) => setParams(next === "players" ? {} : { tab: next })}
        options={[...tabs]}
        className="max-w-2xl"
      />
      {tab === "all" ? <AllAccounts /> : <DirectoryView key={tab} tab={tab} />}
      <Sheet
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a person to CourtFlex"
        description="Creates the account, sets their role, and lets them sign in straight away."
      >
        <NewUserForm onDone={() => setAdding(false)} />
      </Sheet>
    </div>
  );
}

/** Every account in one list, as before the tabs: for admin accounts and roles that fit no tab. */
function AllAccounts() {
  const [params, setParams] = useSearchParams();
  const role = (params.get("role") ?? "") as UserRole | "";
  const status = (params.get("status") ?? "") as UserStatus | "";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [search, setSearch] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const current = params.get("q") ?? "";
  useEffect(() => {
    if (search === current) return;
    setParams(
      () => {
        // From the address as it is now, so quick changes in a row don't undo each other.
        const p = new URLSearchParams(window.location.search);
        if (search) p.set("q", search);
        else p.delete("q");
        p.delete("page");
        return p;
      },
      { replace: true },
    );
  }, [search, current, setParams]);
  const set = (key: string, value: string) =>
    setParams(() => {
      // From the address as it is now, so quick changes in a row don't undo each other.
      const p = new URLSearchParams(window.location.search);
      if (value) p.set(key, value);
      else p.delete(key);
      p.delete("page");
      return p;
    });
  const clear = () => {
    setQ("");
    setParams(() => new URLSearchParams(), { replace: true });
  };

  const list = useAdminUsers({ q: search, role, status });
  // A second, unfiltered read keeps the filter's counts true while a filter is on.
  const all = useAdminUsers({ q: "", role: "", status: "" });
  const counts = useMemo(() => (all.data ? tally(all.data) : null), [all.data]);

  const total = counts?.[""] ?? null;
  const suspended = counts?.suspended ?? 0;
  const unverified = counts?.unverified ?? 0;
  const shown = list.data?.length ?? 0;
  const filtered = Boolean(role || status || search);
  const { page, setPage } = usePageParam();
  const paged = paginate(list.data ?? [], page);
  const statusOptions = statusFilters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${counts[o.value]})` : o.label,
  }));

  return (
    <div className="flex flex-col gap-6">
      {total !== null && (
        <p className="text-sm text-line-dim">
          {total} {total === 1 ? "account" : "accounts"} on CourtFlex.{" "}
          {suspended > 0 ? `${suspended} suspended` : "No one suspended"}
          {unverified > 0 ? `, ${unverified} still to confirm email` : ""}.
        </p>
      )}
      <div className="app-card grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_14rem_13rem] xl:items-end">
        <div className="relative min-w-0 sm:col-span-2 xl:col-span-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            className="pl-9"
            aria-label="Search users"
            placeholder="Name, email or mobile number"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Field label="Role">
          {(p) => (
            <Select {...p} value={role} onChange={(e) => set("role", e.target.value)}>
              <option value="">Everyone</option>
              {(Object.keys(roleLabels) as UserRole[])
                // Platform admins aren't in this list, so filtering by them would always be empty.
                .filter((r) => r !== "admin" && r !== "sysadmin")
                .map((r) => (
                  <option key={r} value={r}>
                    {roleLabels[r]}
                  </option>
                ))}
            </Select>
          )}
        </Field>
        <Field label="Status">
          {(p) => (
            <Select {...p} value={status} onChange={(e) => set("status", e.target.value)}>
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.error
            ? ""
            : list.isPending
              ? "Loading accounts…"
              : `${shown} ${shown === 1 ? "account" : "accounts"}${
                  status ? ` · ${statusLabels[status].toLowerCase()}` : ""
                }${role ? ` · ${roleLabels[role].toLowerCase()}` : ""}`}
        </p>
        {filtered && (
          <button
            type="button"
            onClick={clear}
            className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </button>
        )}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : shown === 0 ? (
        <EmptyState
          title="No accounts match"
          body={
            filtered
              ? "Nothing matches this search, role and status. Clear the filters to see everyone."
              : "No one has signed up yet. New accounts land here first."
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="app-card divide-y divide-line/10 overflow-hidden">
            {paged.visible.map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={shown}
            from={paged.from}
            to={paged.to}
            unit="accounts"
            onPage={setPage}
            label="Account pages"
          />
          <p className="flex items-center gap-1.5 text-xs text-line-dim">
            <Users className="size-3.5" aria-hidden />
            Open an account to see its venues, clubs, bookings and history.
          </p>
        </>
      )}
    </div>
  );
}

function NewUserForm({ onDone }: { onDone: () => void }) {
  const create = useCreateAdminUser();
  const venues = useAdminVenues({ q: "", status: "" });
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<UserGender | "">("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<CreatableRole>("player");
  const [venueId, setVenueId] = useState("");

  const chosen = creatableRoles.find((r) => r.value === role) ?? creatableRoles[0]!;
  const venueRequired = needsVenue(role);
  const fieldError = (field: string) =>
    create.error instanceof ApiError ? create.error.field(field) : undefined;
  const generalError = create.error && !(create.error instanceof ApiError) ? create.error.message : null;
  const ready =
    name.trim().length >= 2 &&
    email.trim().length > 0 &&
    password.length >= 8 &&
    (!venueRequired || venueId !== "");

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate(
          {
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim() || undefined,
            gender: role !== "admin" ? gender || null : undefined,
            password,
            role,
            venue_id: venueRequired ? venueId : undefined,
          },
          {
            onSuccess: (user) => {
              toast({
                tone: "success",
                message: `${user.name} can now sign in as ${chosen.label.toLowerCase()}.`,
              });
              onDone();
            },
          },
        );
      }}
    >
      <Field label="Full name" error={fieldError("name")}>
        {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" error={fieldError("email")}>
          {(p) => (
            <Input
              {...p}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          )}
        </Field>
        <Field label="Mobile" hint="Optional" error={fieldError("phone")}>
          {(p) => (
            <Input
              {...p}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
            />
          )}
        </Field>
      </div>
      <Field label="Role" hint={chosen.hint} error={fieldError("role")}>
        {(p) => (
          <Select {...p} value={role} onChange={(e) => setRole(e.target.value as CreatableRole)}>
            {creatableRoles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {role !== "admin" && (
        <Field label="Gender" hint="Optional." error={fieldError("gender")}>
          {(p) => (
            <Select {...p} value={gender} onChange={(e) => setGender(e.target.value as UserGender | "")}>
              <option value="">Not specified</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </Select>
          )}
        </Field>
      )}
      {venueRequired && (
        <Field label="Venue" hint="Where they work." error={fieldError("venue_id")}>
          {(p) => (
            <SearchSelect
              {...p}
              value={venueId}
              onChange={setVenueId}
              placeholder={venues.isPending ? "Loading venues…" : "Choose a venue"}
              searchPlaceholder="Search venues…"
              emptyLabel="No venues match that search"
              disabled={venues.isPending}
              options={(venues.data ?? []).map((v) => ({
                value: v.id,
                label: v.name,
                hint: v.city,
              }))}
            />
          )}
        </Field>
      )}
      <Field
        label="Temporary password"
        hint="At least 8 characters with a letter and a number. Share it with them securely."
        error={fieldError("password")}
      >
        {(p) => (
          <Input
            {...p}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        )}
      </Field>
      {generalError && (
        <p role="alert" className="text-sm text-signal-red">
          {generalError}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-line/10 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onDone} disabled={create.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending} disabled={!ready}>
          <UserCheck className="size-4" aria-hidden />
          Create account
        </Button>
      </div>
    </form>
  );
}

const loading = (
  <div className="flex flex-col gap-6" aria-busy>
    <Skeleton className="h-44 rounded-[28px]" />
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-40 rounded-full" />
        <Skeleton className="h-64 rounded-md" />
        <Skeleton className="h-7 w-32 rounded-full" />
        <Skeleton className="h-32 rounded-md" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-40 rounded-md" />
        <Skeleton className="h-32 rounded-md" />
      </div>
    </div>
  </div>
);

export function UserDetailPage() {
  const { id } = useParams();
  const q = useAdminUser(id);
  const me = useMe();
  const back = (
    <Link
      to="/users"
      className="group tap inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-line-dim transition-colors hover:text-line"
    >
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
      Users
    </Link>
  );
  if (q.isPending)
    return (
      <div className="flex flex-col gap-6">
        {back}
        {loading}
      </div>
    );
  if (q.error)
    return (
      <div className="flex flex-col gap-6">
        {back}
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      </div>
    );
  const u = q.data;
  if (u.roles.includes("sysadmin")) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <EmptyState title="Account not found" body="This account isn't available in the users directory." />
      </div>
    );
  }
  const isSelf = me.data?.id === u.id;
  const protectedAccount = u.roles.includes("admin") || u.roles.includes("sysadmin");
  const player = u.player;
  return (
    <div className="flex flex-col gap-6">
      {back}

      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 items-center gap-4">
              <PlayerAvatar
                name={u.name}
                src={u.avatar_url}
                style={u.avatar_style}
                frame={u.avatar_frame}
                size="lg"
              />
              <div className="min-w-0">
                <p className="app-eyebrow">
                  <Users className="size-3.5" aria-hidden />
                  Account
                </p>
                <h1 className="app-page-title mt-2 break-words">{u.name}</h1>
                <p className="mt-1.5 text-sm break-all text-line-dim">{u.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {protectedAccount && (
                <span className="app-kicker">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  Super Admin
                </span>
              )}
              <StatusBadge status={u.status} />
              <span className="app-kicker">
                {u.auth_provider === "google" ? "Google Sign-In" : "Email & Password"}
              </span>
              {u.phone && (
                <span className="app-kicker">
                  <Phone className="size-3.5" aria-hidden />
                  {u.phone}
                </span>
              )}
            </div>
          </div>

          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Bookings" value={u.bookings.total} />
            <HeroStat label="Upcoming" value={u.bookings.upcoming} />
            <HeroStat label="Venues" value={u.venue_roles.length} />
          </dl>
        </div>
      </section>

      {u.suspension && (
        <section role="status" className="app-card relative overflow-hidden border-signal-red/25 p-5">
          <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-signal-red" />
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-signal-red">
            <TriangleAlert className="size-4" aria-hidden />
            Suspended {ago(u.suspension.at)} by {u.suspension.by.name}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-line-dim">
            They can't sign in. Reason: <span className="text-line">{u.suspension.reason}</span>
          </p>
        </section>
      )}

      <div
        className="rise grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
        style={{ "--rise-delay": "120ms" } as CSSProperties}
      >
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="about-h">
            <SectionHeader
              id="about-h"
              title="At a glance"
              description="Who they are on CourtFlex, and how to reach them."
            />
            <dl className="app-card divide-y divide-line/10 overflow-hidden">
              <InfoRow icon={ShieldCheck} label="On CourtFlex as">
                {describe(u)}
              </InfoRow>
              <InfoRow icon={Phone} label="Mobile">
                {u.phone ?? <span className="text-line-dim">No mobile given</span>}
              </InfoRow>
              {!u.roles.includes("admin") && !u.roles.includes("sysadmin") && (
                <InfoRow icon={UserRound} label="Gender">
                  {u.gender ? (
                    <span className="capitalize">{u.gender}</span>
                  ) : (
                    <span className="text-line-dim">Not specified</span>
                  )}
                </InfoRow>
              )}
              <InfoRow icon={MapPin} label="Home city">
                {u.home_city ?? <span className="text-line-dim">Not set</span>}
              </InfoRow>
              <InfoRow icon={Crosshair} label="Player">
                {player ? (
                  <>
                    <span className="capitalize">{player.skill}</span>
                    {player.location && <span className="text-line-dim"> · {player.location}</span>}
                  </>
                ) : (
                  <span className="text-line-dim">No player profile</span>
                )}
              </InfoRow>
            </dl>
          </section>

          <section aria-labelledby="venues-h">
            <SectionHeader
              id="venues-h"
              title={`Venues (${u.venue_roles.length})`}
              description="Where they work, and as what."
            />
            {u.venue_roles.length === 0 ? (
              <p className="app-card p-5 text-sm text-line-dim">Not on any venue's staff.</p>
            ) : (
              <ul className="app-card divide-y divide-line/10 overflow-hidden">
                {u.venue_roles.map((v) => (
                  <li key={v.club_id}>
                    <Link
                      to={`/venues/${v.club_id}`}
                      className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-court-raised/25 sm:px-5"
                    >
                      <span
                        aria-hidden
                        className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/25 bg-field/10 text-success"
                      >
                        <Building2 className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold transition-colors group-hover:text-accent">
                        {v.club_name}
                      </span>
                      <span className="shrink-0 text-xs text-line-dim">{venueRoleLabels[v.role_key]}</span>
                      <ChevronRight
                        className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="clubs-h">
            <SectionHeader
              id="clubs-h"
              title={`Clubs (${u.clubs.length})`}
              description="The communities they belong to."
            />
            {u.clubs.length === 0 ? (
              <p className="app-card p-5 text-sm text-line-dim">Not in any club.</p>
            ) : (
              <ul className="app-card divide-y divide-line/10 overflow-hidden">
                {u.clubs.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`/clubs/${c.id}`}
                      className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-court-raised/25 sm:px-5"
                    >
                      <span
                        aria-hidden
                        className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent"
                      >
                        <Users className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold transition-colors group-hover:text-accent">
                        {c.name}
                      </span>
                      <span className="shrink-0 text-xs text-line-dim capitalize">
                        {c.role}, {c.status.replace("_", " ")}
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {u.activity && <AccountActivity activity={u.activity} />}
        </div>

        <aside className="flex flex-col gap-6">
          {u.status === "unverified" && !protectedAccount && <VerifyEmailPanel id={u.id} name={u.name} />}
          <EditUserPanel
            id={u.id}
            name={u.name}
            email={u.email}
            phone={u.phone}
            gender={u.gender ?? null}
            roles={u.roles}
            venueRoles={u.venue_roles}
            canChangeRole={!isSelf && !u.roles.includes("sysadmin")}
          />
          <AccountActions
            id={u.id}
            name={u.name}
            suspended={u.status === "suspended"}
            locked={
              isSelf
                ? "This is your account."
                : protectedAccount
                  ? "Super Admin accounts can't be suspended."
                  : null
            }
          />
          <DeleteUserPanel
            id={u.id}
            name={u.name}
            locked={
              isSelf
                ? "This is your account."
                : protectedAccount
                  ? "Super Admin accounts can't be deleted."
                  : null
            }
          />
          <History entries={u.history} />
        </aside>
      </div>
    </div>
  );
}

function AccountActions({
  id,
  name,
  suspended,
  locked,
}: {
  id: string;
  name: string;
  suspended: boolean;
  locked: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const status = useUserStatus(id);
  const reset = useSendPasswordReset(id);
  const toast = useToast();
  const reasonError = status.error instanceof ApiError ? status.error.field("reason") : undefined;
  const otherError = status.error && !reasonError ? status.error.message : null;
  const close = () => {
    setOpen(false);
    setReason("");
    status.reset();
  };
  const submit = () =>
    status.mutate(suspended ? { status: "active" } : { status: "suspended", reason: reason.trim() }, {
      onSuccess: () => {
        toast({
          tone: "success",
          message: suspended ? `Reactivated ${name}'s account.` : `Suspended ${name}'s account.`,
        });
        close();
      },
    });

  return (
    <section aria-labelledby="account-h" className="app-card p-5">
      <h2 id="account-h" className="text-lg font-bold tracking-[-0.02em]">
        Account
      </h2>
      <div className="mt-4 flex flex-col items-start gap-3">
        <Button
          loading={reset.isPending}
          disabled={suspended}
          onClick={() =>
            reset.mutate(undefined, {
              onSuccess: () => toast({ tone: "success", message: `Password reset link sent to ${name}.` }),
            })
          }
        >
          <KeyRound className="size-4" aria-hidden />
          Send password reset link
        </Button>
        {reset.error && <p className="text-sm text-signal-red">{reset.error.message}</p>}
        {locked ? (
          <p className="text-sm text-line-dim">{locked}</p>
        ) : (
          <Button variant={suspended ? "primary" : "danger"} onClick={() => setOpen(true)}>
            {suspended ? (
              <UserCheck className="size-4" aria-hidden />
            ) : (
              <UserX className="size-4" aria-hidden />
            )}
            {suspended ? "Reactivate account" : "Suspend account"}
          </Button>
        )}
      </div>

      <Sheet
        open={open}
        onClose={close}
        title={suspended ? `Reactivate ${name}'s account?` : `Suspend ${name}'s account?`}
        description={
          suspended
            ? "They can sign in again. Nothing else changes."
            : "They're signed out and can't sign in. Their bookings, payments, venues and clubs are kept. They see your reason when they try to sign in."
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button variant={suspended ? "primary" : "danger"} loading={status.isPending} onClick={submit}>
              {suspended ? "Reactivate" : "Suspend"}
            </Button>
          </div>
        }
      >
        {!suspended && (
          <Field
            label="Reason"
            hint="At least 10 characters. They see this when they try to sign in."
            error={reasonError}
          >
            {(p) => <Textarea {...p} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
        )}
        {otherError && (
          <p role="alert" className="mt-3 border-l-2 border-signal-red pl-3 text-sm">
            {otherError}
          </p>
        )}
      </Sheet>
    </section>
  );
}

function primaryEditableRole(roles: UserRole[]): CreatableRole {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("owner")) return "owner";
  if (roles.includes("staff")) return "staff";
  if (roles.includes("organizer")) return "organizer";
  return "player";
}

/** Updates profile details and role assignment on an account. */
function EditUserPanel({
  id,
  name,
  email,
  phone,
  gender,
  roles,
  venueRoles,
  canChangeRole,
}: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  gender: UserGender | null;
  roles: UserRole[];
  venueRoles: AdminUserRow["venue_roles"];
  canChangeRole: boolean;
}) {
  const initialRole = primaryEditableRole(roles);
  const initialVenueId = venueRoles[0]?.club_id ?? "";
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name,
    email,
    phone: phone ?? "",
    gender: (gender ?? "") as UserGender | "",
    role: initialRole,
    venueId: initialVenueId,
  });
  const update = useUpdateAdminUser(id);
  const venues = useAdminVenues({ q: "", status: "" });
  const toast = useToast();
  const chosen = creatableRoles.find((r) => r.value === form.role) ?? creatableRoles[0]!;
  const venueRequired = canChangeRole && needsVenue(form.role);
  const showGender =
    !roles.includes("sysadmin") && !(roles.includes("admin") && !canChangeRole) && form.role !== "admin";
  const error = (field: string) => (update.error instanceof ApiError ? update.error.field(field) : undefined);
  const otherError =
    update.error &&
    !error("name") &&
    !error("email") &&
    !error("phone") &&
    !error("gender") &&
    !error("role") &&
    !error("venue_id")
      ? update.error.message
      : null;
  const close = () => {
    update.reset();
    setOpen(false);
  };
  const roleOrVenueChanged =
    canChangeRole &&
    (form.role !== initialRole || (needsVenue(form.role) && form.venueId !== initialVenueId));
  return (
    <section aria-labelledby="edit-user-h" className="app-card p-5">
      <h2 id="edit-user-h" className="text-lg font-bold tracking-[-0.02em]">
        Profile
      </h2>
      <p className="mt-1 text-sm text-line-dim">Fix a name, email, mobile number, or role.</p>
      <Button
        className="mt-4"
        onClick={() => {
          setForm({
            name,
            email,
            phone: phone ?? "",
            gender: (gender ?? "") as UserGender | "",
            role: initialRole,
            venueId: initialVenueId,
          });
          setOpen(true);
        }}
      >
        <Pencil className="size-4" aria-hidden />
        Edit details
      </Button>
      <Sheet
        open={open}
        onClose={close}
        title={`Edit ${name}`}
        guide="Edit user"
        description="Changes are recorded in the audit log."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              loading={update.isPending}
              disabled={venueRequired && !form.venueId}
              onClick={() =>
                update.mutate(
                  {
                    name: form.name.trim(),
                    email: form.email.trim(),
                    phone: form.phone.trim() || null,
                    ...(showGender ? { gender: form.gender || null } : {}),
                    ...(roleOrVenueChanged
                      ? {
                          role: form.role,
                          venue_id: needsVenue(form.role) ? form.venueId : undefined,
                        }
                      : {}),
                  },
                  {
                    onSuccess: () => {
                      toast({ tone: "success", message: "Account updated." });
                      close();
                    },
                  },
                )
              }
            >
              Save changes
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Full name" error={error("name")}>
            {(p) => (
              <Input
                {...p}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Email" error={error("email")}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Mobile" hint="Optional." error={error("phone")}>
            {(p) => (
              <Input
                {...p}
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                autoComplete="off"
              />
            )}
          </Field>
          {showGender && (
            <Field label="Gender" hint="Optional." error={error("gender")}>
              {(p) => (
                <Select
                  {...p}
                  value={form.gender}
                  onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value as UserGender | "" }))}
                >
                  <option value="">Not specified</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </Select>
              )}
            </Field>
          )}
          <Field
            label="Role"
            hint={canChangeRole ? chosen.hint : "This account's role can't be changed here."}
            error={error("role")}
          >
            {(p) => (
              <Select
                {...p}
                value={form.role}
                disabled={!canChangeRole}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as CreatableRole }))}
              >
                {creatableRoles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {venueRequired && (
            <Field label="Venue" hint="Where they work." error={error("venue_id")}>
              {(p) => (
                <SearchSelect
                  {...p}
                  value={form.venueId}
                  onChange={(venueId) => setForm((f) => ({ ...f, venueId }))}
                  placeholder={venues.isPending ? "Loading venues…" : "Choose a venue"}
                  searchPlaceholder="Search venues…"
                  emptyLabel="No venues match that search"
                  options={(venues.data ?? []).map((v) => ({
                    value: v.id,
                    label: v.name,
                    hint: [v.city, v.province].filter(Boolean).join(", ") || undefined,
                  }))}
                />
              )}
            </Field>
          )}
          {otherError && (
            <p role="alert" className="border-l-2 border-signal-red pl-3 text-sm">
              {otherError}
            </p>
          )}
        </div>
      </Sheet>
    </section>
  );
}

/** Closes an account for good. Bookings and payments stay under an anonymised name. */
function DeleteUserPanel({ id, name, locked }: { id: string; name: string; locked: string | null }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const remove = useDeleteAdminUser(id);
  const toast = useToast();
  const navigate = useNavigate();
  const close = () => {
    remove.reset();
    setOpen(false);
    setReason("");
  };
  return (
    <section aria-labelledby="delete-user-h" className="app-card border-signal-red/25 p-5">
      <h2 id="delete-user-h" className="text-lg font-bold tracking-[-0.02em]">
        Delete account
      </h2>
      <p className="mt-1 text-sm text-line-dim">
        The person can no longer sign in and leaves this list. Bookings, payments and match history stay on
        record under an anonymised name.
      </p>
      {locked ? (
        <p className="mt-4 text-sm text-line-dim">{locked}</p>
      ) : (
        <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" aria-hidden />
          Delete account
        </Button>
      )}
      <Sheet
        open={open}
        onClose={close}
        title={`Delete ${name}'s account?`}
        description="They're signed out everywhere and can't sign in again. This can't be undone."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(
                  { reason: reason.trim() || undefined },
                  {
                    onSuccess: () => {
                      toast({ tone: "success", message: `${name}'s account was deleted.` });
                      close();
                      navigate("/users");
                    },
                  },
                )
              }
            >
              Delete account
            </Button>
          </div>
        }
      >
        <Field label="Reason" hint="Optional. It is kept in the audit log.">
          {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
        {remove.error && (
          <p role="alert" className="mt-3 border-l-2 border-signal-red pl-3 text-sm">
            {remove.error.message}
          </p>
        )}
      </Sheet>
    </section>
  );
}
