import { useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  ExternalLink,
  MapPin,
  Phone,
  Receipt,
  ShieldCheck,
  Sun,
  TriangleAlert,
  UserRound,
  Users,
} from "lucide-react";
import {
  ApiError,
  formatDateShort,
  formatMoney,
  useAdminClub,
  useAdminVenue,
  useDeleteAdminClub,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  SectionHeader,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { HeroStat, InfoRow } from "../../shared/detail";
import { DecisionPanel, History, OrgStatusBadge, place } from "../../shared/org";
import { ago, TZ } from "../../shared/time";

function Shell({ back, backLabel, children }: { back: string; backLabel: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        to={back}
        className="group tap inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-line-dim transition-colors hover:text-line"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
        {backLabel}
      </Link>
      {children}
    </div>
  );
}

const loading = (
  <div className="flex flex-col gap-6" aria-busy>
    <Skeleton className="h-52 rounded-[28px] sm:h-44" />
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-40 rounded-full" />
        <Skeleton className="h-72 rounded-md" />
        <Skeleton className="h-7 w-32 rounded-full" />
        <Skeleton className="h-36 rounded-md" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-44 rounded-md" />
        <Skeleton className="h-32 rounded-md" />
      </div>
    </div>
  </div>
);

/** A link to manage it with full access. Opens the owner portal or the player app (another app). */
function ManageLink({
  href,
  title,
  children,
  note,
}: {
  href: string;
  title: string;
  children: ReactNode;
  note: string;
}) {
  return (
    <section className="app-card p-5">
      <h2 className="text-lg font-bold tracking-[-0.02em]">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-line-dim">{note}</p>
      <a
        href={href}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-4 text-sm font-semibold transition-[background-color,border-color] hover:border-line/40 hover:bg-court-raised"
      >
        {children}
        <ExternalLink className="size-4" aria-hidden />
      </a>
    </section>
  );
}

const monthYear = new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: TZ });

export function VenueDetailPage() {
  const { id } = useParams();
  const q = useAdminVenue(id);
  if (q.isPending)
    return (
      <Shell back="/venues" backLabel="All venues">
        {loading}
      </Shell>
    );
  if (q.error)
    return (
      <Shell back="/venues" backLabel="All venues">
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      </Shell>
    );
  const v = q.data;
  const pending = v.status === "pending_review";
  const subscription = v.subscription_status.replace("_", " ");
  return (
    <Shell back="/venues" backLabel="All venues">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Building2 className="size-3.5" aria-hidden />
                Venue
              </p>
              <h1 className="app-page-title mt-2 break-words">{v.name}</h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-line-dim">
                <MapPin className="size-3.5" aria-hidden />
                {place(v.city, v.province)}
                <span className="text-line-faint" aria-hidden>
                  ·
                </span>
                <span className="capitalize">{v.plan} plan</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <OrgStatusBadge status={v.status} />
              <span className="app-kicker">
                <Receipt className="size-3.5" aria-hidden />
                <span className="capitalize">{subscription}</span>
              </span>
            </div>
          </div>

          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Courts" value={v.court_list.length} />
            <HeroStat label="Bookings, 7 days" value={v.bookings_next_7_days} />
            <HeroStat
              label="Signed up"
              value={v.submitted_at ? monthYear.format(new Date(v.submitted_at)) : "—"}
            />
          </dl>

          {pending && v.submitted_at && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-signal-amber">
              <TriangleAlert className="size-3.5" aria-hidden />
              Waiting since {ago(v.submitted_at)}.
              <a href="#decision-h" className="tap underline underline-offset-4 hover:text-accent">
                Decide below
              </a>
            </p>
          )}
        </div>
      </section>

      <div
        className="rise grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
        style={{ "--rise-delay": "120ms" } as CSSProperties}
      >
        <div className="flex flex-col gap-8">
          <section aria-labelledby="about-h">
            <SectionHeader
              id="about-h"
              title="At a glance"
              description="The owner, the address, and the plan paying for it."
            />
            <dl className="app-card divide-y divide-line/10 overflow-hidden">
              <InfoRow icon={UserRound} label="Owner">
                {v.owner ? (
                  <>
                    <span className="font-semibold">{v.owner.name}</span>
                    <span className="mt-0.5 block text-xs text-line-dim">{v.owner.email}</span>
                  </>
                ) : (
                  <span className="text-line-dim">No owner linked yet.</span>
                )}
              </InfoRow>
              <InfoRow icon={Phone} label="Contact">
                {v.contact_phone || "No phone given"}
                {v.contact_email && (
                  <span className="mt-0.5 block text-xs break-all text-line-dim">{v.contact_email}</span>
                )}
              </InfoRow>
              <InfoRow icon={MapPin} label="Address">
                {v.address}, {v.city}, {v.province}
                {v.pin && (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${v.pin.lat}&mlon=${v.pin.lng}#map=17/${v.pin.lat}/${v.pin.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 tap inline-flex items-center gap-1 text-xs font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
                  >
                    Open map
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                )}
              </InfoRow>
              <InfoRow icon={Receipt} label="Plan">
                <Link
                  to={`/billing?tab=subscriptions&q=${encodeURIComponent(v.name)}`}
                  className="font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
                >
                  {v.plan}
                </Link>
                <span className="text-line-dim capitalize"> · {subscription}</span>
              </InfoRow>
              <InfoRow icon={CalendarClock} label="Signed up">
                {v.submitted_at ? formatDateShort(v.submitted_at, TZ) : "Before sign-up in the app"}
              </InfoRow>
            </dl>
          </section>

          <section aria-labelledby="courts-h">
            <SectionHeader
              id="courts-h"
              title={`Courts (${v.court_list.length})`}
              description="What players can book, and at what price."
            />
            {v.court_list.length === 0 ? (
              <p className="app-card p-5 text-sm text-line-dim">
                No courts listed yet. The owner adds them from the owner portal.
              </p>
            ) : (
              <ul className="app-card divide-y divide-line/10 overflow-hidden">
                {v.court_list.map((c) => {
                  const indoor = c.indoor_outdoor === "indoor";
                  const active = c.status === "active";
                  return (
                    <li key={c.id} className="flex items-center gap-3.5 px-4 py-3.5 sm:px-5">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-xl border",
                          indoor
                            ? "border-field/25 bg-field/10 text-success"
                            : "border-ball/25 bg-ball/10 text-accent",
                        )}
                      >
                        {indoor ? <Building2 className="size-4" /> : <Sun className="size-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{c.name}</p>
                        <p className="text-xs text-line-dim">
                          {indoor ? "Indoor" : "Outdoor"}
                          {!active && <span className="text-signal-amber"> · {c.status}</span>}
                        </p>
                      </div>
                      <p className="shrink-0 text-right text-sm font-condensed tabular-nums">
                        {formatMoney(c.base_price)}
                        <span className="text-line-dim"> / hour</span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <DecisionPanel kind="venue" id={v.id} name={v.name} status={v.status} decision={v.decision} />
          <ManageLink
            href={`/owner/v/${v.slug}`}
            title="Owner access"
            note="Opens the owner portal with full access. Changes you make there are recorded in the audit log."
          >
            Manage this venue
          </ManageLink>
          <History entries={v.history} />
        </aside>
      </div>
    </Shell>
  );
}

export function ClubDetailPage() {
  const { id } = useParams();
  const q = useAdminClub(id);
  const navigate = useNavigate();
  if (q.isPending)
    return (
      <Shell back="/clubs" backLabel="All clubs">
        {loading}
      </Shell>
    );
  if (q.error) {
    // Reading a club that was just deleted answers 404. That is a result, not a
    // broken page, so say what happened instead of "endpoint not found".
    if (q.error instanceof ApiError && q.error.status === 404) {
      return (
        <Shell back="/clubs" backLabel="All clubs">
          <section className="app-card p-6 sm:p-8">
            <p className="app-eyebrow">
              <TriangleAlert className="size-3.5" aria-hidden /> No longer here
            </p>
            <h1 className="mt-2 text-2xl leading-tight font-extrabold tracking-[-0.03em]">
              This club was deleted
            </h1>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-line-dim">
              It is gone from CourtFlex, along with its members and the sessions and tournaments it hosted. The
              audit log keeps who removed it and why.
            </p>
            <Button variant="primary" className="mt-5" onClick={() => navigate("/clubs")}>
              Back to all clubs
            </Button>
          </section>
        </Shell>
      );
    }
    return (
      <Shell back="/clubs" backLabel="All clubs">
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      </Shell>
    );
  }
  const c = q.data;
  const pending = c.status === "pending_review";
  const open = c.join_policy === "open";
  return (
    <Shell back="/clubs" backLabel="All clubs">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Users className="size-3.5" aria-hidden />
                Club
              </p>
              <h1 className="app-page-title mt-2 break-words">{c.name}</h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-line-dim">
                <MapPin className="size-3.5" aria-hidden />
                {place(c.city, c.province)}
                <span className="text-line-faint" aria-hidden>
                  ·
                </span>
                {open ? "Anyone can join" : "Admins approve members"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <OrgStatusBadge status={c.status} />
              {c.home_venue && (
                <span className="app-kicker">
                  <MapPin className="size-3.5" aria-hidden />
                  {c.home_venue.name}
                </span>
              )}
            </div>
          </div>

          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Members" value={c.members} />
            <HeroStat label="Join policy" value={open ? "Open" : "Approval"} />
            <HeroStat label="Started" value={monthYear.format(new Date(c.submitted_at))} />
          </dl>

          {pending && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-signal-amber">
              <TriangleAlert className="size-3.5" aria-hidden />
              Waiting since {ago(c.submitted_at)}.
              <a href="#decision-h" className="tap underline underline-offset-4 hover:text-accent">
                Decide below
              </a>
            </p>
          )}
        </div>
      </section>

      <div
        className="rise grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
        style={{ "--rise-delay": "120ms" } as CSSProperties}
      >
        <div className="flex flex-col gap-8">
          {(c.tagline || c.description) && (
            <section aria-labelledby="about-h">
              <SectionHeader id="about-h" title="About" description="What the club says about itself." />
              <div className="app-card p-5">
                {c.tagline && <p className="text-[0.95rem] leading-relaxed font-semibold">{c.tagline}</p>}
                {c.description && (
                  <p className={cn("text-sm leading-relaxed text-line-dim", c.tagline ? "mt-2" : undefined)}>
                    {c.description}
                  </p>
                )}
              </div>
            </section>
          )}

          <section aria-labelledby="details-h">
            <SectionHeader
              id="details-h"
              title="At a glance"
              description="Who runs it, how to reach them, and where it plays."
            />
            <dl className="app-card divide-y divide-line/10 overflow-hidden">
              <InfoRow icon={UserRound} label="Created by">
                {c.created_by ? (
                  <>
                    <span className="font-semibold">{c.created_by.name}</span>
                    <span className="mt-0.5 block text-xs break-all text-line-dim">{c.created_by.email}</span>
                  </>
                ) : (
                  <span className="text-line-dim">No creator linked.</span>
                )}
              </InfoRow>
              <InfoRow icon={Phone} label="Contact">
                {c.contact_phone || "No phone given"}
                {c.contact_email && (
                  <span className="mt-0.5 block text-xs break-all text-line-dim">{c.contact_email}</span>
                )}
              </InfoRow>
              <InfoRow icon={MapPin} label="Home venue">
                {c.home_venue ? (
                  <Link
                    to={`/venues/${c.home_venue.id}`}
                    className="font-semibold text-accent underline underline-offset-4 hover:text-accent-strong"
                  >
                    {c.home_venue.name}
                  </Link>
                ) : (
                  <span className="text-line-dim">No home venue set.</span>
                )}
              </InfoRow>
              <InfoRow icon={ShieldCheck} label="Joining">
                {open ? "Anyone can join" : "An admin approves each new member"}
              </InfoRow>
              <InfoRow icon={CalendarClock} label="Started">
                {formatDateShort(c.submitted_at, TZ)}
              </InfoRow>
            </dl>
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <DecisionPanel kind="club" id={c.id} name={c.name} status={c.status} decision={c.decision} />
          <DeleteClubPanel id={c.id} name={c.name} />
          <ManageLink
            href={`/clubs/community/${c.slug}/manage`}
            title="Club tools"
            note="Opens the club's management page in the player app, with full access."
          >
            Manage this club
          </ManageLink>
          <History entries={c.history} />
        </aside>
      </div>
    </Shell>
  );
}

/** Removes a community club and the events it hosted. Kept in the audit log with a reason. */
function DeleteClubPanel({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteAdminClub(id, () => {
    toast({ tone: "success", message: `${name} was deleted.` });
    setOpen(false);
    setReason("");
    // Replace, so Back doesn't land on the club that no longer exists.
    navigate("/clubs", { replace: true });
  });
  const reasonError = remove.error instanceof ApiError ? remove.error.field("reason") : undefined;
  const otherError = remove.error && !reasonError ? remove.error.message : null;
  const close = () => {
    remove.reset();
    setOpen(false);
    setReason("");
  };
  return (
    <section aria-labelledby="delete-club-h" className="app-card border-signal-red/25 p-5">
      <h2 id="delete-club-h" className="text-lg font-bold tracking-[-0.02em]">
        Delete club
      </h2>
      <p className="mt-1 text-sm text-line-dim">
        Removes {name}, its members and the sessions and tournaments it hosted. Recorded payments stay in the
        ledger. This can't be undone.
      </p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        Delete club
      </Button>
      <Sheet
        open={open}
        onClose={close}
        title={`Delete ${name}?`}
        description="Members lose the club and every session and tournament it hosted is deleted. This can't be undone."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Keep club</Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              disabled={reason.trim().length < 10}
              onClick={() => remove.mutate({ reason: reason.trim() })}
            >
              Delete club
            </Button>
          </div>
        }
      >
        <Field label="Reason" hint="At least 10 characters. It stays in the audit log." error={reasonError}>
          {(p) => <Textarea {...p} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
        {otherError && (
          <p role="alert" className="mt-3 border-l-2 border-signal-red pl-3 text-sm">
            {otherError}
          </p>
        )}
      </Sheet>
    </section>
  );
}
