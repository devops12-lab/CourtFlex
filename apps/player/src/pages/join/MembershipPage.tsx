import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  Clock3,
  Copy,
  FileCheck2,
  HandCoins,
  Hourglass,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ClubProfile, MemberPayment, MemberSummary, WalletAccount } from "@courtflex/api";
import { ApiError, formatDateShort, useClubProfile, useSendMembershipReceipt } from "@courtflex/api";
import { Button, cn, ErrorState, Field, Input, Skeleton, useOnline, useToast } from "@courtflex/ui";
import {
  ClubCover,
  ClubLogo,
  memberPaymentLabels,
  memberStatusLabels,
  payMethodLabels,
  pesos,
} from "@courtflex/features";
import { NotFound } from "../NotFound";
import { PageBack } from "../../components/PageBack";
import { ReceiptUploader } from "../../components/ReceiptUploader";
import { useReceiptUpload } from "../../lib/use-receipt-upload";

const TZ = "Asia/Manila";

/** Where a player's membership stands: paying, waiting for the club, or in. */
export function MembershipPage() {
  const { slug } = useParams();
  const profile = useClubProfile("community", slug);
  if (profile.isPending) return <Skeleton className="mx-auto h-96 max-w-6xl" />;
  if (profile.error) {
    return profile.error instanceof ApiError && profile.error.status === 404 ? (
      <NotFound message="This club doesn't exist, or it isn't public yet." />
    ) : (
      <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} />
    );
  }
  const club = profile.data;
  const m = club.me.membership;

  return (
    <div className="mx-auto w-full max-w-6xl pb-10">
      <PageBack to={`/clubs/community/${club.slug}`}>Back to {club.name}</PageBack>

      <header className="app-panel overflow-hidden">
        <div className="relative h-24 overflow-hidden bg-court-outer sm:h-28">
          <ClubCover name={club.name} url={club.cover_url} className="h-full w-full" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-court-surface via-court-surface/25 to-transparent"
          />
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-4 px-5 pb-5 sm:flex sm:flex-wrap sm:px-6">
          <ClubLogo
            name={club.name}
            url={club.logo_url}
            size="lg"
            className="-mt-10 bg-court-deep ring-4 ring-court-surface"
          />
          <div className="min-w-0 pt-1 sm:flex-1">
            <p className="app-eyebrow">Your membership</p>
            <h1 className="mt-1 text-2xl leading-tight font-extrabold tracking-[-0.035em] [overflow-wrap:anywhere] sm:text-3xl">
              {club.name}
            </h1>
          </div>
          {m && (
            <div className="col-span-2 justify-self-start sm:col-auto">
              <StatusPill m={m} />
            </div>
          )}
        </div>
      </header>

      <div className="mt-5">{m ? <Standing club={club} m={m} /> : <NotJoined club={club} />}</div>
    </div>
  );
}

function StatusPill({ m }: { m: MemberSummary }) {
  const label =
    m.status === "active"
      ? "Active member"
      : m.payment?.status === "in_review"
        ? "Receipt in review"
        : m.payment?.status === "awaiting_receipt" ||
            m.payment?.status === "rejected" ||
            m.payment?.status === "pay_in_person"
          ? "Payment due"
          : memberStatusLabels[m.status];
  const tone =
    m.status === "active"
      ? "border-field/30 bg-field/10 text-success"
      : m.status === "pending"
        ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
        : "border-signal-red/30 bg-signal-red/10 text-signal-red";
  return (
    <span
      className={cn(
        "mb-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.65rem] font-semibold",
        tone,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

function NotJoined({ club }: { club: ClubProfile }) {
  const plan = club.plans.find((p) => p.recommended) ?? club.plans[0];
  return (
    <section className="app-hero overflow-hidden p-6 sm:p-9">
      <div className="relative z-10 grid gap-7 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="app-eyebrow">
            <Sparkles className="size-3.5" aria-hidden />
            Your seat is open
          </p>
          <h2 className="mt-3 max-w-[18ch] text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] sm:text-4xl">
            You're not a member of {club.name} yet.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-line/75">
            Join to get member rates, club sessions and a regular group to play with. It takes about three
            minutes.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              to={`/clubs/community/${club.slug}/join`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ball px-5 font-bold text-ball-ink shadow-[0_14px_34px_-16px_rgb(252_191_14/0.65)] transition hover:bg-ball-bright active:scale-[0.98]"
            >
              Join {club.name}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <span className="inline-flex items-center gap-1.5 text-xs text-line-dim">
              <ShieldCheck className="size-3.5 text-success" aria-hidden />
              Only club admins see your details
            </span>
          </div>
        </div>
        {plan && (
          <div className="w-full rounded-2xl border border-ball/25 bg-court-deep/55 p-4 backdrop-blur lg:w-64">
            <p className="text-[0.6rem] font-bold tracking-[0.14em] text-accent uppercase">Starting plan</p>
            <p className="mt-2 text-lg font-extrabold">{plan.name}</p>
            <p className="mt-1 text-sm text-line-dim">
              {pesos(plan.price)}
              {plan.duration_days ? ` · ${plan.duration_days === 365 ? "year" : "month"}` : ""}
            </p>
            <p className="mt-4 border-t border-line/10 pt-3 text-xs leading-relaxed text-line/60">
              {club.join_policy === "approval"
                ? "The club reviews each application before you're in."
                : "Open membership — apply and you're in."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function Standing({ club, m }: { club: ClubProfile; m: MemberSummary }) {
  const p = m.payment;
  const plan = club.plans.find((x) => x.id === m.plan?.id);
  const needsPayment = !!plan && Number(plan.price) > 0;
  if (m.status === "active") return <ActiveMembership club={club} m={m} />;
  if (m.status !== "pending") return <EndedMembership club={club} m={m} />;
  if (!p)
    return (
      <PendingMembership
        club={club}
        m={m}
        title="Application sent"
        body={`${club.name}'s admins review new members. We'll update this page when you're in.`}
        steps={
          needsPayment
            ? [
                { label: "Application", state: "done" },
                { label: "Club review", state: "current" },
                { label: "Payment", state: "next" },
                { label: "You're in", state: "next" },
              ]
            : [
                { label: "Application", state: "done" },
                { label: "Club review", state: "current" },
                { label: "You're in", state: "next" },
              ]
        }
      />
    );
  if (p.status === "confirmed")
    return (
      <PendingMembership
        club={club}
        m={m}
        title="Payment confirmed"
        body={`Your payment is in. ${club.name} will finish checking your application, then you're in.`}
        steps={[
          { label: "Application", state: "done" },
          { label: "Payment", state: "done" },
          { label: "Club review", state: "current" },
          { label: "You're in", state: "next" },
        ]}
      />
    );
  if (p.status === "pay_in_person")
    return (
      <PendingMembership
        club={club}
        m={m}
        title={`Pay ${pesos(p.amount)} in person`}
        body="Hand it to a club admin at any session. Your membership starts when they record it."
        steps={[
          { label: "Application", state: "done" },
          { label: "Payment", state: "current" },
          { label: "Club review", state: "next" },
          { label: "You're in", state: "next" },
        ]}
        aside={
          <div className="rounded-2xl border border-signal-amber/25 bg-signal-amber/[0.06] p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-signal-amber">
              <HandCoins className="size-4" aria-hidden />
              Amount due at the club
            </p>
            <p className="mt-2 text-3xl font-extrabold font-condensed">{pesos(p.amount)}</p>
            {club.payment_options.instructions && (
              <p className="mt-2 text-xs leading-relaxed text-line-dim">
                {club.payment_options.instructions}
              </p>
            )}
          </div>
        }
      />
    );
  if (p.status === "in_review")
    return (
      <section className="grid gap-5">
        <StatusPanel tone="wait" icon={FileCheck2} eyebrow="Payment sent" title="Receipt sent">
          {club.name}'s admins check it against their {payMethodLabels[p.method]} account. Your membership
          starts once they confirm it.
        </StatusPanel>
        <Journey
          steps={[
            { label: "Application", state: "done" },
            { label: "Payment", state: "done" },
            { label: "Club review", state: "current" },
            { label: "You're in", state: "next" },
          ]}
        />
        <PaymentSummary club={club} m={m} payment={p} />
        {p.receipt_url && (
          <section className="app-card p-4 sm:p-5">
            <p className="flex items-center gap-2 text-xs font-semibold text-line">
              <ReceiptText className="size-4 text-accent" aria-hidden />
              Receipt you sent
            </p>
            <img
              src={p.receipt_url}
              alt="Your receipt"
              loading="lazy"
              decoding="async"
              className="mt-3 max-h-80 w-auto rounded-xl border border-line/10 bg-white object-contain p-1"
            />
          </section>
        )}
      </section>
    );
  return <PayAndUpload club={club} payment={p} m={m} />;
}

function ActiveMembership({ club, m }: { club: ClubProfile; m: MemberSummary }) {
  const plan = club.plans.find((p) => p.id === m.plan?.id);
  return (
    <section className="app-hero overflow-hidden p-5 sm:p-8">
      <div className="relative z-10 grid gap-7 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="app-eyebrow">
            <Sparkles className="size-3.5" aria-hidden />
            Membership active
          </p>
          <h2 className="mt-3 text-3xl leading-[1.02] font-extrabold tracking-[-0.045em] sm:text-4xl">
            You're in.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-line/75">
            Your {m.plan?.name ? `${m.plan.name} membership` : "membership"} at {club.name} is active
            {m.expires_at ? ` until ${formatDateShort(m.expires_at, TZ)}` : " with no expiry"}. Member rates
            and club sessions are open to you.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-field/25 bg-field/[0.07] px-3 py-1 text-xs font-semibold text-success">
              <CircleCheck className="size-3.5" aria-hidden />
              {m.plan?.name ?? "Member"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-deep/30 px-3 py-1 text-xs text-line-dim">
              <CalendarDays className="size-3.5 text-accent" aria-hidden />
              {m.expires_at ? `Until ${formatDateShort(m.expires_at, TZ)}` : "No expiry"}
            </span>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to="/sessions"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink shadow-[0_12px_30px_-16px_rgb(252_191_14/0.7)] transition hover:bg-ball-bright active:scale-[0.98]"
            >
              Find a session
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              to={`/clubs/community/${club.slug}`}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line/25 bg-court-raised/40 px-5 text-sm font-semibold text-line transition hover:border-line/40 hover:bg-court-raised"
            >
              Club page
            </Link>
          </div>
        </div>
        <MemberCard club={club} planName={plan?.name ?? m.plan?.name ?? "Member"} m={m} />
      </div>
    </section>
  );
}

function MemberCard({ club, planName, m }: { club: ClubProfile; planName: string; m: MemberSummary }) {
  return (
    <div className="relative w-full max-w-xs overflow-hidden rounded-[22px] border border-ball/25 bg-court-deep/60 p-4 shadow-[0_24px_60px_-30px_rgb(0_0_0/0.95)] backdrop-blur">
      <div
        aria-hidden
        className="absolute -top-12 -right-10 size-32 rounded-full bg-[radial-gradient(closest-side,rgb(252_191_14/0.22),transparent)]"
      />
      <div className="relative flex items-center gap-2.5">
        <ClubLogo name={club.name} url={club.logo_url} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-xs font-bold">{club.name}</p>
          <p className="text-[0.6rem] tracking-[0.12em] text-line-dim uppercase">Member</p>
        </div>
      </div>
      <p className="relative mt-6 text-lg font-extrabold tracking-[-0.02em]">{planName}</p>
      <p className="relative mt-0.5 text-xs text-line-dim">
        {m.expires_at ? `Valid until ${formatDateShort(m.expires_at, TZ)}` : "No expiry"}
      </p>
      <div className="relative mt-6 flex items-end justify-between gap-3 border-t border-line/10 pt-3">
        <span className="text-[0.58rem] font-bold tracking-[0.14em] text-line-dim uppercase">Status</span>
        <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-success">
          <span className="size-1.5 rounded-full bg-field" aria-hidden />
          Active
        </span>
      </div>
    </div>
  );
}

function PendingMembership({
  club,
  m,
  title,
  body,
  steps,
  aside,
}: {
  club: ClubProfile;
  m: MemberSummary;
  title: string;
  body: string;
  steps: Array<{ label: string; state: "done" | "current" | "next" }>;
  aside?: ReactNode;
}) {
  return (
    <section className="grid gap-5">
      <StatusPanel tone="wait" icon={Hourglass} eyebrow="Application in progress" title={title}>
        {body}
      </StatusPanel>
      <Journey steps={steps} />
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
        <PaymentSummary club={club} m={m} payment={m.payment} />
        {aside}
      </div>
    </section>
  );
}

function EndedMembership({ club, m }: { club: ClubProfile; m: MemberSummary }) {
  const canReapply = m.status === "rejected" || m.status === "expired";
  return (
    <section className="grid gap-5">
      <StatusPanel
        tone="bad"
        icon={CircleAlert}
        eyebrow="Membership update"
        title={memberStatusLabels[m.status]}
      >
        {m.status === "rejected"
          ? `${club.name} turned down your request. You can apply again with updated details.`
          : m.status === "expired"
            ? "Your membership ended. Apply again to keep member rates and club sessions."
            : `Your membership is suspended. Contact ${club.name} if you think this is a mistake.`}
      </StatusPanel>
      <div className="app-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="text-xs font-semibold text-line-dim">Your last plan</p>
          <p className="mt-1 text-lg font-bold">{m.plan?.name ?? "Club membership"}</p>
        </div>
        {canReapply ? (
          <Link
            to={`/clubs/community/${club.slug}/join`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink transition hover:bg-ball-bright"
          >
            Apply again
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <a
            href={`tel:${club.contact_phone.replace(/\s/g, "")}`}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line/25 bg-court-raised/40 px-5 text-sm font-semibold transition hover:border-line/40"
          >
            Contact the club
          </a>
        )}
      </div>
    </section>
  );
}

function StatusPanel({
  tone,
  icon: Icon,
  eyebrow,
  title,
  children,
}: {
  tone: "wait" | "bad";
  icon: typeof Hourglass;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      role="status"
      className={cn(
        "relative overflow-hidden rounded-[24px] border p-5 sm:p-7",
        tone === "wait"
          ? "border-line/12 bg-court-surface/80 shadow-[var(--shadow-panel)]"
          : "border-signal-red/30 bg-signal-red/[0.055]",
      )}
    >
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl border",
            tone === "wait"
              ? "border-signal-amber/25 bg-signal-amber/10 text-signal-amber"
              : "border-signal-red/25 bg-signal-red/10 text-signal-red",
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">{eyebrow}</p>
          <h2 className="mt-2 text-2xl leading-tight font-extrabold tracking-[-0.03em] sm:text-3xl">
            {title}
          </h2>
          <div className="mt-2 max-w-2xl text-sm leading-relaxed text-line-dim">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Journey({ steps }: { steps: Array<{ label: string; state: "done" | "current" | "next" }> }) {
  return (
    <ol
      aria-label="Membership progress"
      className={cn("grid grid-cols-2 gap-2.5", steps.length >= 4 ? "sm:grid-cols-4" : "sm:grid-cols-3")}
    >
      {steps.map((s, i) => (
        <li
          key={s.label}
          aria-current={s.state === "current" ? "step" : undefined}
          className={cn(
            "rounded-2xl border p-3",
            steps.length === 3 && i === 2 && "col-span-2 sm:col-span-1",
            s.state === "done"
              ? "border-field/25 bg-field/[0.045]"
              : s.state === "current"
                ? "border-ball/35 bg-ball/[0.055]"
                : "border-line/10 bg-court-deep/25",
          )}
        >
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full text-[0.62rem] font-bold",
                s.state === "done"
                  ? "bg-field text-court-deep"
                  : s.state === "current"
                    ? "bg-ball text-ball-ink"
                    : "border border-line/15 text-line-dim",
              )}
            >
              {s.state === "done" ? <Check className="size-3" aria-hidden /> : i + 1}
            </span>
            <span
              className={cn(
                "truncate text-xs font-semibold",
                s.state === "done" ? "text-success" : s.state === "current" ? "text-accent" : "text-line-dim",
              )}
            >
              {s.label}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function PaymentSummary({
  club,
  m,
  payment,
}: {
  club: ClubProfile;
  m: MemberSummary;
  payment: MemberPayment | null;
}) {
  const plan = club.plans.find((p) => p.id === m.plan?.id);
  return (
    <section className="app-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="app-eyebrow">Your application</p>
          <h2 className="mt-2 text-lg font-bold">{m.plan?.name ?? "Club membership"}</h2>
          <p className="mt-0.5 text-sm text-line-dim">{club.name}</p>
        </div>
        {plan && (
          <p className="shrink-0 text-right">
            <span className="block text-xl font-extrabold font-condensed">{pesos(plan.price)}</span>
            {plan.duration_days && (
              <span className="text-[0.65rem] text-line-dim">
                {plan.duration_days === 365 ? "per year" : "per month"}
              </span>
            )}
          </p>
        )}
      </div>
      <dl className="mt-4 grid gap-3 border-t border-line/10 pt-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-line-dim">Membership status</dt>
          <dd className="mt-0.5 font-semibold">{memberStatusLabels[m.status]}</dd>
        </div>
        <div>
          <dt className="text-xs text-line-dim">Payment</dt>
          <dd className="mt-0.5 font-semibold">
            {payment
              ? `${payMethodLabels[payment.method]} · ${memberPaymentLabels[payment.status]}`
              : plan && Number(plan.price) > 0
                ? "Due after approval"
                : "Free"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function PayAndUpload({
  club,
  payment: p,
  m,
}: {
  club: ClubProfile;
  payment: MemberPayment;
  m: MemberSummary;
}) {
  const send = useSendMembershipReceipt(club.id);
  const toast = useToast();
  const online = useOnline();
  const [missing, setMissing] = useState(false);
  const upload = useReceiptUpload();
  const account = p.method === "gcash" ? club.payment_options.gcash : club.payment_options.maya;
  const label = payMethodLabels[p.method];
  const err = (f: string) => (send.error instanceof ApiError ? send.error.field(f) : undefined);

  return (
    <div className="grid gap-5">
      {p.status === "rejected" && (
        <div
          role="alert"
          className="rounded-2xl border border-signal-red/35 bg-signal-red/[0.07] p-4 text-sm"
        >
          <strong className="font-semibold">The club turned down your last receipt.</strong>{" "}
          {p.rejection_reason} Send another one below.
        </div>
      )}

      <Journey
        steps={[
          { label: "Application", state: "done" },
          { label: "Payment", state: "current" },
          { label: "Club review", state: "next" },
          { label: "You're in", state: "next" },
        ]}
      />

      <section aria-labelledby="pay-h" className="app-hero overflow-hidden p-5 sm:p-7">
        <div className="relative z-10">
          <p className="app-eyebrow">
            <HandCoins className="size-3.5" aria-hidden />
            Membership payment
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="pay-h"
                className="text-2xl leading-tight font-extrabold tracking-[-0.035em] sm:text-3xl"
              >
                Send {pesos(p.amount)} by {label}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-line/70">
                Send the exact amount, keep the confirmation, then upload it below. {club.name}'s admins check
                it before your membership starts.
              </p>
            </div>
            <div className="rounded-2xl border border-ball/25 bg-court-deep/45 px-4 py-3 text-right backdrop-blur">
              <p className="text-[0.6rem] font-bold tracking-[0.14em] text-accent uppercase">Amount due</p>
              <p className="mt-1 text-3xl font-extrabold font-condensed tracking-[-0.03em]">
                {pesos(p.amount)}
              </p>
            </div>
          </div>

          {account ? (
            <AccountCard account={account} label={label} />
          ) : (
            <p className="mt-4 rounded-xl border border-signal-amber/30 bg-signal-amber/[0.07] p-3 text-sm text-signal-amber">
              The club removed its {label} account. Ask an admin how to pay.
            </p>
          )}
          {club.payment_options.instructions && (
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-line/60">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
              {club.payment_options.instructions}
            </p>
          )}
        </div>
      </section>

      <form
        noValidate
        aria-labelledby="up-h"
        className="app-card p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!upload.image) return setMissing(true);
          if (upload.busy) return;
          send.mutate(
            {
              receipt: upload.image,
              reference_number: upload.reference.trim() || undefined,
              receipt_text: upload.text,
            },
            {
              onSuccess: () =>
                toast({ tone: "success", message: "Receipt sent. The club will check it." }),
            },
          );
        }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-ball/20 bg-ball/[0.07] text-accent">
            <Upload className="size-4" aria-hidden />
          </span>
          <div>
            <h2 id="up-h" className="text-xl font-extrabold tracking-[-0.025em]">
              Upload the receipt
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-line-dim">
              A screenshot of the {label} confirmation, showing the amount and reference number.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-start">
          <ReceiptUploader
            upload={upload}
            hint="PNG, JPG or WebP, up to 5 MB. We read the reference for you."
            error={!upload.image && missing ? "Add the screenshot of your receipt." : err("receipt")}
          />
          <Field
            label="Reference number (optional)"
            hint="Helps the club find your payment quickly."
            error={err("reference_number")}
          >
            {(f) => (
              <Input
                {...f}
                autoComplete="off"
                className="font-condensed"
                value={upload.reference}
                onChange={(e) => upload.setReference(e.target.value)}
              />
            )}
          </Field>
        </div>

        {send.error && !(send.error instanceof ApiError && send.error.status === 422) && (
          <p role="alert" className="mt-4 text-sm text-signal-red">
            {send.error.message}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line/10 pt-5">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={send.isPending}
            disabled={!online || upload.busy}
          >
            Send receipt
          </Button>
          <span className="inline-flex items-center gap-1.5 text-xs text-line-dim">
            <Clock3 className="size-3.5 text-success" aria-hidden />
            Usually checked within a day
          </span>
        </div>
      </form>

      <PaymentSummary club={club} m={m} payment={p} />
    </div>
  );
}

function AccountCard({ account, label }: { account: WalletAccount; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-5 grid gap-4 rounded-2xl border border-line/15 bg-court-deep/35 p-4 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="grid size-36 place-items-center overflow-hidden rounded-xl border border-line/10 bg-white/95 p-2">
        {account.qr_url ? (
          <img
            src={account.qr_url}
            alt={`${label} QR code for ${account.account_name}`}
            width={144}
            height={144}
            loading="lazy"
            decoding="async"
            className="size-full object-contain"
          />
        ) : (
          <div className="text-center text-court-deep">
            <QrCode className="mx-auto size-10" aria-hidden />
            <p className="mt-2 text-[0.6rem] font-bold tracking-wide uppercase">Scan to pay</p>
          </div>
        )}
      </div>
      <dl className="min-w-0 flex-1 gap-3 sm:grid sm:grid-cols-2">
        <div>
          <dt className="text-[0.62rem] font-semibold tracking-[0.1em] text-line-dim uppercase">
            Account name
          </dt>
          <dd className="mt-1 font-semibold">{account.account_name}</dd>
        </div>
        <div>
          <dt className="text-[0.62rem] font-semibold tracking-[0.1em] text-line-dim uppercase">
            {label} number
          </dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold font-condensed tracking-wide break-all">
              {account.account_number}
            </span>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard?.writeText(account.account_number).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })
              }
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line/20 bg-court-raised/35 px-2.5 text-xs font-semibold transition hover:border-line/35 hover:bg-court-raised"
            >
              {copied ? (
                <Check className="size-3.5 text-success" aria-hidden />
              ) : (
                <Copy className="size-3.5 text-line-dim" aria-hidden />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          </dd>
        </div>
        <div className="text-xs leading-relaxed text-line-dim sm:col-span-2">
          Send the exact amount and keep the confirmation screenshot for the next step.
        </div>
      </dl>
    </div>
  );
}
