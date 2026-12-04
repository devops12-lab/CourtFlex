import { useMemo, useState } from "react";
import {
  BadgeCheck,
  CalendarClock,
  Check,
  Clock3,
  MapPin,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import type { OrganizerApplication, OrganizerStatus } from "@courtflex/api";
import { ApiError, useOrganizerDecision, useOrganizerQueue } from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Segmented,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { ago } from "../../shared/time";

const FILTERS: Array<{ value: OrganizerStatus; label: string }> = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Declined" },
];

/** A crew name only earns a line when it's different from the person applying. */
const crewName = (application: OrganizerApplication) =>
  application.community_name.trim() && application.community_name !== application.applicant.name
    ? application.community_name
    : null;

/** A place, when the application carried one. */
const placeOf = (application: OrganizerApplication) =>
  [application.city, application.province].filter(Boolean).join(", ");

const crewNotes = (application: OrganizerApplication) =>
  application.about && application.about !== "Applied to organize on CourtFlex."
    ? application.about
    : null;

const initials = (name: string | null) =>
  (name ?? "Organizer")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

function StatusPill({ status }: { status: OrganizerStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[0.68rem] font-bold whitespace-nowrap",
        status === "pending"
          ? "border-signal-amber/40 bg-signal-amber/10 text-signal-amber"
          : status === "approved"
            ? "border-field/40 bg-field/10 text-success"
            : "border-signal-red/40 bg-signal-red/10 text-signal-red",
      )}
    >
      {status === "pending" ? (
        <Clock3 className="size-3" aria-hidden />
      ) : status === "approved" ? (
        <BadgeCheck className="size-3" aria-hidden />
      ) : (
        <X className="size-3" aria-hidden />
      )}
      {status === "pending" ? "Waiting" : status === "approved" ? "Approved" : "Declined"}
    </span>
  );
}

/**
 * Super Admin: approve or decline organizer sign-ups. A pending organizer cannot
 * sign in until it is approved here.
 */
export function OrganizerRequestsPage() {
  const [status, setStatus] = useState<OrganizerStatus>("pending");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<OrganizerApplication | null>(null);
  const queue = useOrganizerQueue({ status, q });

  const counts = queue.data?.counts;
  const rows = queue.data?.applications ?? [];
  const options = useMemo(
    () =>
      FILTERS.map((f) => ({
        ...f,
        label: counts ? `${f.label} (${counts[f.value]})` : f.label,
      })),
    [counts],
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="min-w-0">
            <p className="app-eyebrow">
              <UsersRound className="size-3.5" aria-hidden />
              Community
            </p>
            <h1 className="app-page-title mt-2">Organizer requests</h1>
            <p className="mt-1.5 max-w-prose text-sm text-line-dim">
              People who run clubs, crews and academies. Their account stays locked, and they cannot sign in,
              until you approve it.
            </p>
          </div>
          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Waiting" value={counts ? counts.pending : "—"} />
            <HeroStat label="Approved" value={counts ? counts.approved : "—"} />
            <HeroStat label="Declined" value={counts ? counts.rejected : "—"} />
          </dl>
        </div>
      </section>

      <div className="app-card flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between">
        <Segmented
          label="Show"
          value={status}
          onChange={(value) => setStatus(value)}
          options={options}
          className="sm:max-w-md"
        />
        <Field label="Search" className="sm:w-64">
          {(p) => (
            <Input
              {...p}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, crew or place"
            />
          )}
        </Field>
      </div>

      {queue.isPending ? (
        <QueueSkeleton />
      ) : queue.isError ? (
        <ErrorState message={queue.error.message} onRetry={() => queue.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            q
              ? "No applications match"
              : status === "pending"
                ? "Nothing waiting"
                : status === "approved"
                  ? "No approved organizers yet"
                  : "No declined applications"
          }
          body={
            q
              ? "Try a different name, crew or place."
              : status === "pending"
                ? "Every organizer application has been reviewed. New ones show up here."
                : "Applications you decide on are kept here with the reason."
          }
        />
      ) : (
        <>
          <p aria-live="polite" className="text-xs text-line-dim">
            {rows.length} {rows.length === 1 ? "application" : "applications"}
            {q ? ` · matching “${q}”` : ""}
          </p>
          <ul className="grid gap-4 md:grid-cols-2">
            {rows.map((application) => (
              <li key={application.id}>
                <ApplicationCard application={application} onOpen={() => setOpen(application)} />
              </li>
            ))}
          </ul>
        </>
      )}

      <ReviewSheet application={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function ApplicationCard({
  application,
  onOpen,
}: {
  application: OrganizerApplication;
  onOpen: () => void;
}) {
  const name = application.applicant.name ?? "Organizer";
  return (
    <article className="app-panel flex h-full flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-2xl border border-field/20 bg-field/10 text-sm font-extrabold text-success"
        >
          {initials(application.applicant.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold">{name}</p>
              <p className="truncate text-xs text-line-dim">{application.applicant.email}</p>
            </div>
            <StatusPill status={application.status} />
          </div>
          {crewName(application) && (
            <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-line">
              <Sparkles className="size-3.5 text-accent" aria-hidden />
              {crewName(application)}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-line-dim">
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="size-3.5" aria-hidden />
              Applied {ago(application.submitted_at)}
            </span>
            {placeOf(application) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden />
                {placeOf(application)}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line/10 pt-3 max-sm:mt-4">
        <p className="text-[0.65rem] font-semibold tracking-[0.12em] text-line-dim uppercase">
          {application.reference}
        </p>
        <Button onClick={onOpen} className="h-9 px-4">
          {application.status === "pending" ? "Review application" : "View decision"}
        </Button>
      </div>
    </article>
  );
}

/** The full application, with the two decisions. A decline needs a reason. */
function ReviewSheet({
  application,
  onClose,
}: {
  application: OrganizerApplication | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!application} onClose={onClose} title="Organizer application">
      {application && <ReviewBody application={application} onClose={onClose} />}
    </Sheet>
  );
}

function ReviewBody({
  application,
  onClose,
}: {
  application: OrganizerApplication;
  onClose: () => void;
}) {
  const toast = useToast();
  const decide = useOrganizerDecision(application.id);
  const [mode, setMode] = useState<"review" | "decline">("review");
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const pending = application.status === "pending";

  const serverField =
    decide.error instanceof ApiError
      ? (decide.error.field("reason") ?? decide.error.field("decision") ?? decide.error.message)
      : decide.error?.message;

  const approve = () =>
    decide.mutate(
      { decision: "approve" },
      {
        onSuccess: () => {
          toast({
            tone: "success",
            message: `${application.applicant.name ?? "The organizer"} is approved and can sign in now.`,
          });
          onClose();
        },
      },
    );

  const decline = () => {
    if (reason.trim().length < 10) {
      setLocalError("Give a reason of at least 10 characters. The applicant sees it.");
      return;
    }
    setLocalError(null);
    decide.mutate(
      { decision: "reject", reason: reason.trim() },
      {
        onSuccess: () => {
          toast({ tone: "success", message: "Application declined. The applicant was emailed the reason." });
          onClose();
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-5 pb-2">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-2xl border border-field/20 bg-field/10 text-sm font-extrabold text-success"
        >
          {initials(application.applicant.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl leading-tight font-extrabold tracking-[-0.03em]">
            {application.applicant.name ?? "Organizer"}
          </h2>
          <p className="mt-0.5 text-sm text-line-dim">Organizer account</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusPill status={application.status} />
            <span className="text-[0.65rem] font-semibold tracking-[0.12em] text-line-dim uppercase">
              {application.reference}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Detail icon={Mail} label="Email" value={application.applicant.email ?? "—"} />
        <Detail icon={Phone} label="Mobile" value={application.applicant.phone ?? "—"} />
        <Detail icon={CalendarClock} label="Applied" value={ago(application.submitted_at)} />
        {placeOf(application) && (
          <Detail icon={MapPin} label="Place" value={placeOf(application)} />
        )}
      </div>

      {(crewName(application) || crewNotes(application) || application.social_link) && (
        <section className="rounded-2xl border border-line/12 bg-court-deep/30 p-4">
          {crewName(application) && (
            <>
              <h3 className="text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
                Runs
              </h3>
              <p className="mt-1.5 text-sm font-semibold">{crewName(application)}</p>
            </>
          )}
          {crewNotes(application) && (
            <>
              <h3 className="mt-4 text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
                Notes
              </h3>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-line/90">
                {crewNotes(application)}
              </p>
            </>
          )}
          {application.experience && (
            <>
              <h3 className="mt-4 text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
                Experience
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-line/80">{application.experience}</p>
            </>
          )}
          {application.social_link && (
            <>
              <h3 className="mt-4 text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
                Find them online
              </h3>
              <p className="mt-1.5 text-sm break-all text-line/80">{application.social_link}</p>
            </>
          )}
        </section>
      )}

      {!pending && (
        <section
          className={cn(
            "rounded-2xl border p-4",
            application.status === "approved"
              ? "border-field/30 bg-field/8"
              : "border-signal-red/30 bg-signal-red/8",
          )}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            {application.status === "approved" ? (
              <BadgeCheck className="size-4 text-success" aria-hidden />
            ) : (
              <X className="size-4 text-signal-red" aria-hidden />
            )}
            {application.status === "approved" ? "Approved" : "Declined"}
            {application.reviewed_by ? ` by ${application.reviewed_by}` : ""}
          </p>
          {application.reviewed_at && (
            <p className="mt-1 text-xs text-line-dim">{ago(application.reviewed_at)}</p>
          )}
          {application.review_note && (
            <p className="mt-2 text-sm leading-relaxed text-line/85">{application.review_note}</p>
          )}
        </section>
      )}

      {pending && mode === "review" && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start gap-2 rounded-xl border border-line/12 bg-court-deep/25 px-3 py-2.5 text-xs leading-relaxed text-line-dim">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            Approving opens their account right away and emails them. Declining keeps it locked and sends
            your reason.
          </div>
          <Button variant="primary" size="lg" loading={decide.isPending} onClick={approve}>
            <Check className="size-4" aria-hidden />
            Approve organizer
          </Button>
          <Button size="lg" disabled={decide.isPending} onClick={() => setMode("decline")}>
            <X className="size-4" aria-hidden />
            Decline with a reason
          </Button>
        </div>
      )}

      {pending && mode === "decline" && (
        <div className="flex flex-col gap-3">
          <Field
            label="Why not?"
            error={localError ?? serverField}
            hint="At least 10 characters. The applicant sees this, so be clear and kind."
          >
            {(p) => (
              <Textarea
                {...p}
                rows={4}
                value={reason}
                maxLength={600}
                onChange={(e) => {
                  setReason(e.target.value);
                  setLocalError(null);
                }}
                placeholder="We couldn't confirm the venue you play at. Apply again once you have a regular home court."
              />
            )}
          </Field>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="danger"
              size="lg"
              loading={decide.isPending}
              onClick={decline}
              className="sm:flex-1"
            >
              <X className="size-4" aria-hidden />
              Decline application
            </Button>
            <Button size="lg" disabled={decide.isPending} onClick={() => setMode("review")}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line/10 bg-court-raised/25 px-3 py-2.5">
      <Icon className="size-4 shrink-0 text-line-dim" aria-hidden />
      <div className="min-w-0">
        <p className="text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">{label}</p>
        <p className="text-sm font-medium break-words">{value}</p>
      </div>
    </div>
  );
}

function QueueSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-hidden>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="app-panel p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Skeleton className="size-11 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40 max-w-full rounded-full" />
              <Skeleton className="h-3 w-52 max-w-full rounded-full" />
              <Skeleton className="h-3 w-32 rounded-full" />
            </div>
          </div>
          <Skeleton className="mt-4 h-3 w-full rounded-full" />
          <Skeleton className="mt-2 h-3 w-3/4 rounded-full" />
        </div>
      ))}
    </div>
  );
}

