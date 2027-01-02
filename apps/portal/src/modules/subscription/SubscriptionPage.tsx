import { useState } from "react";
import { Check, Receipt, RefreshCw } from "lucide-react";
import type {
  ClubPlan,
  ClubSubscription,
  Entitlement,
  SubscriptionInvoice,
  SubscriptionPaymentMethod,
} from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatMoney,
  useChooseClubPlan,
  useClubPlans,
  usePaySubscriptionInvoice,
  usePlatformSettings,
  useRenewClubSubscription,
  useSubscription,
  useSubscriptionPaymentChannels,
} from "@courtflex/api";
import {
  Button,
  cn,
  DataTable,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Segmented,
  Sheet,
  Skeleton,
  SubscriptionStatusBadge,
  useToast,
} from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";
import { NotFoundPage } from "../clubs/NotFoundPage";

export function SubscriptionPage() {
  const { club, can } = useClubContext();
  const allowed = can("manageClubSubscription");
  const sub = useSubscription(club.id, allowed);
  const plans = useClubPlans(club.id, allowed && sub.data?.status !== "active");

  if (!allowed) return <NotFoundPage message="Only the venue owner can see this venue's plan and billing." />;

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={Receipt}>Your membership</PortalEyebrow>}
        title="Plan & billing"
        description={`For ${club.name} only. Each of your venues has its own plan, trial and invoices.`}
      />

      {sub.isPending && <Skeleton className="mt-7 h-64 rounded-lg" />}
      {/* No plan yet; older servers said so with a 404. */}
      {(sub.data === null || (sub.error instanceof ApiError && sub.error.status === 404)) && (
        <div className="mt-7">
          <EmptyState
            title="This venue has no plan yet"
            body="Contact CourtFlex support to have one set up. Your courts and bookings aren't affected by this page."
          />
        </div>
      )}
      {sub.error && !(sub.error instanceof ApiError && sub.error.status === 404) && (
        <div className="mt-7">
          <ErrorState message={sub.error.message} onRetry={() => sub.refetch()} />
        </div>
      )}
      {sub.data && <Body sub={sub.data} timeZone={club.timezone} plans={plans.data ?? []} />}
    </PortalPage>
  );
}

function Body({ sub, timeZone, plans }: { sub: ClubSubscription; timeZone: string; plans: ClubPlan[] }) {
  const { settings } = usePlatformSettings();
  const [chosenPlan, setChosenPlan] = useState<ClubPlan | null>(null);
  const [paying, setPaying] = useState<SubscriptionInvoice | null>(null);
  const [renewing, setRenewing] = useState(false);
  const renewalPlan: ClubPlan = { ...sub.plan, entitlements: sub.entitlements };
  const openInvoice = sub.invoices.find((inv) => inv.status === "issued" || inv.status === "overdue");

  return (
    <>
      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-start">
        <section className="app-hero p-5 sm:p-7" aria-labelledby="plan-h">
          <div className="relative z-10 flex flex-wrap items-center gap-3">
            <p className="app-eyebrow">Current plan</p>
            <SubscriptionStatusBadge status={sub.status} />
          </div>
          <div className="relative z-10 mt-3 flex flex-wrap items-end justify-between gap-3">
            <h2 id="plan-h" className="text-3xl font-extrabold tracking-[-0.03em]">
              {sub.plan.name}
            </h2>
            <p className="text-3xl font-extrabold font-condensed text-accent tabular-nums">
              {formatMoney(sub.plan.price)}
              <span className="ml-1.5 text-sm font-normal text-line-dim">/ {sub.plan.billing_interval}</span>
            </p>
          </div>

          {sub.status === "trialing" && !sub.trial_starts_at && (
            <p className="relative z-10 mt-5 rounded-2xl border border-signal-amber/40 bg-signal-amber/10 p-4 text-sm">
              Your {settings.trial_days}-day free trial of {sub.plan.name} starts when CourtFlex approves your
              venue. Nothing is charged during the trial.
            </p>
          )}
          {sub.status === "trialing" &&
            sub.trial_starts_at &&
            sub.trial_ends_at &&
            sub.trial_days_left !== null && (
              <TrialTrack
                start={sub.trial_starts_at}
                end={sub.trial_ends_at}
                daysLeft={sub.trial_days_left}
                timeZone={timeZone}
              />
            )}
          {sub.status !== "trialing" && sub.current_period_ends_at && (
            <p className="relative z-10 mt-4 text-sm text-line-dim">
              {sub.status === "expired" || sub.status === "cancelled" || sub.status === "suspended"
                ? `The plan ended ${formatDateShort(sub.current_period_ends_at, timeZone)}. Bookings, payments and courts are kept and can still be viewed; changes resume when the plan is renewed.`
                : `Current period ends ${formatDateShort(sub.current_period_ends_at, timeZone)}.`}
            </p>
          )}
          {sub.status === "active" && !openInvoice && (
            <div className="relative z-10 mt-5 flex flex-wrap items-center gap-3">
              <Button size="sm" onClick={() => setRenewing(true)}>
                <RefreshCw className="size-3.5" aria-hidden />
                Renew plan
              </Button>
              <p className="text-xs text-line-dim">
                Add another month or year. The new term starts after CourtFlex confirms payment.
              </p>
            </div>
          )}
          {sub.status === "active" && openInvoice && (
            <p className="relative z-10 mt-5 text-sm text-signal-amber">
              {openInvoice.invoice_number} is waiting for CourtFlex to confirm its payment. Your next term
              starts once it does.
            </p>
          )}
        </section>

        <section className="app-panel overflow-hidden" aria-labelledby="ent-h">
          <div className="border-b border-line/10 px-5 py-4">
            <h2 id="ent-h" className="text-base font-bold tracking-[-0.02em] sm:text-lg">
              What this plan includes
            </h2>
          </div>
          <dl className="divide-y divide-line/10 px-5 py-1">
            {sub.entitlements.map((e) => (
              <EntitlementRow key={e.feature_key} e={e} />
            ))}
          </dl>
        </section>
      </div>

      {sub.status !== "active" && (
        <section className="mt-6 sm:mt-8" aria-labelledby="choose-h">
          <h2 id="choose-h" className="text-xl font-extrabold tracking-[-0.02em]">
            Choose a plan
          </h2>
          <p className="mt-1 max-w-prose text-sm text-line-dim">
            {sub.status === "trialing"
              ? "When the trial ends the venue becomes read-only until a plan is paid. Pick the plan that fits, then pay monthly or yearly by GCash, Maya or cash."
              : "The venue is read-only until a plan is paid. Pick the plan that fits, then pay monthly or yearly by GCash, Maya or cash."}{" "}
            CourtFlex starts it once the payment is confirmed.
          </p>
          {plans.length === 0 ? (
            <Skeleton className="mt-4 h-44 rounded-2xl" />
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {plans.map((plan) => (
                <PlanCard
                  key={plan.code}
                  plan={plan}
                  current={plan.code === sub.plan.code}
                  onChoose={() => setChosenPlan(plan)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="mt-6 sm:mt-8" aria-labelledby="inv-h">
        <h2 id="inv-h" className="mb-3 text-xl font-extrabold tracking-[-0.02em]">
          Invoices
        </h2>
        <div className="mt-3">
          <DataTable
            caption={`Invoices for this venue's ${sub.plan.name} plan`}
            rows={sub.invoices}
            rowKey={(inv) => inv.id}
            empty={
              <EmptyState
                title="No invoices yet"
                body={
                  sub.status === "trialing"
                    ? "The trial is free. When it ends, choose a plan here to keep taking bookings."
                    : "Choose a plan above to start billing."
                }
              />
            }
            columns={[
              {
                key: "number",
                header: "Invoice",
                cell: (inv) => <span className="font-condensed">{inv.invoice_number}</span>,
              },
              {
                key: "issued",
                header: "Issued",
                cell: (inv) => formatDateShort(inv.issued_at, timeZone),
                hideOnMobile: true,
              },
              { key: "due", header: "Due", cell: (inv) => formatDateShort(inv.due_at, timeZone) },
              {
                key: "status",
                header: "Status",
                cell: (inv) => (
                  <span
                    className={cn(
                      inv.status === "paid"
                        ? "text-success"
                        : inv.status === "overdue"
                          ? "text-signal-red"
                          : "",
                    )}
                  >
                    {inv.status === "paid" && inv.paid_at
                      ? `Paid ${formatDateShort(inv.paid_at, timeZone)}`
                      : inv.status === "issued" && inv.payment_method
                        ? "Awaiting confirmation"
                        : capitalize(inv.status)}
                  </span>
                ),
              },
              {
                key: "amount",
                header: "Amount",
                numeric: true,
                cell: (inv) => (
                  <span>
                    {formatMoney(inv.amount)}
                    {inv.billing_interval && (
                      <span className="ml-1 text-xs text-line-dim">
                        /{inv.billing_interval === "year" ? "yr" : "mo"}
                      </span>
                    )}
                  </span>
                ),
              },
              {
                key: "pay",
                header: "",
                cell: (inv) =>
                  inv.status === "issued" || inv.status === "overdue" ? (
                    <button
                      type="button"
                      onClick={() => setPaying(inv)}
                      className="tap font-semibold text-accent underline underline-offset-4"
                    >
                      Pay
                    </button>
                  ) : null,
              },
            ]}
            minWidth={420}
          />
        </div>
      </section>

      {(chosenPlan || paying || renewing) && (
        <PaymentSheet
          plan={renewing ? renewalPlan : chosenPlan}
          invoice={paying}
          renewing={renewing}
          onClose={() => {
            setChosenPlan(null);
            setPaying(null);
            setRenewing(false);
          }}
        />
      )}
    </>
  );
}

function PlanCard({ plan, current, onChoose }: { plan: ClubPlan; current: boolean; onChoose: () => void }) {
  const limits = plan.entitlements.filter((e) => e.feature_key === "courts" || e.feature_key === "staff");
  const included = plan.entitlements.filter(
    (e) => e.feature_key !== "courts" && e.feature_key !== "staff" && e.limit_value === "included",
  );
  const yearlyOnly = plan.monthly_price === null;

  return (
    <article className="app-card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold tracking-[-0.02em]">{plan.name}</h3>
          <p className="mt-0.5 text-sm text-line-dim">
            {current ? "This is the plan your venue is on." : "For one venue."}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-extrabold font-condensed text-accent tabular-nums">
            {yearlyOnly
              ? `${formatMoney(plan.yearly_price)} /year`
              : `${formatMoney(plan.monthly_price ?? plan.price)} /month`}
          </p>
          {!yearlyOnly && (
            <p className="mt-0.5 text-xs text-line-dim tabular-nums">
              or {formatMoney(plan.yearly_price)} /year
            </p>
          )}
        </div>
      </div>
      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {limits.map((e) => (
          <li key={e.feature_key} className="flex items-center gap-2">
            <Check className="size-4 shrink-0 text-success" aria-hidden />
            <span>
              {e.limit_value === "unlimited" ? "Unlimited" : `Up to ${e.limit_value}`} {e.label.toLowerCase()}
            </span>
          </li>
        ))}
        {included.map((e) => (
          <li key={e.feature_key} className="flex items-center gap-2">
            <Check className="size-4 shrink-0 text-success" aria-hidden />
            <span>{e.label}</span>
          </li>
        ))}
      </ul>
      <Button type="button" className="mt-5 w-full" onClick={onChoose}>
        Choose {plan.name}
      </Button>
    </article>
  );
}

function PaymentSheet({
  plan,
  invoice,
  renewing,
  onClose,
}: {
  plan: ClubPlan | null;
  invoice: SubscriptionInvoice | null;
  renewing: boolean;
  onClose: () => void;
}) {
  const { club } = useClubContext();
  const channels = useSubscriptionPaymentChannels(club.id);
  const choose = useChooseClubPlan(club.id);
  const pay = usePaySubscriptionInvoice(club.id);
  const renew = useRenewClubSubscription(club.id);
  const toast = useToast();
  const [method, setMethod] = useState<SubscriptionPaymentMethod>("gcash");
  const [reference, setReference] = useState(invoice?.payment_reference ?? "");
  const [referenceMissing, setReferenceMissing] = useState(false);
  const [term, setTerm] = useState<"month" | "year">(
    plan?.billing_interval === "year" || plan?.monthly_price === null ? "year" : "month",
  );

  const activeTerm = plan?.monthly_price === null ? "year" : term;
  const termWord = activeTerm === "year" ? "yearly" : "monthly";
  const amount = plan
    ? activeTerm === "year"
      ? plan.yearly_price
      : (plan.monthly_price ?? plan.yearly_price)
    : (invoice?.amount ?? "0.00");
  // Wallet and bank channels come from the admin's active list; cash is always offered.
  const activeChannels = (channels.data ?? []).filter(
    (channel, index, all) =>
      channel.type !== "cash" && all.findIndex((other) => other.type === channel.type) === index,
  );
  const options = [
    ...activeChannels.map((channel) => ({ value: channel.type, label: channel.name })),
    { value: "cash" as const, label: "Cash" },
  ];
  const activeMethod = options.some((o) => o.value === method) ? method : options[0]!.value;
  const channel = activeChannels.find((c) => c.type === activeMethod) ?? null;
  const walletLabel = channel?.name ?? "GCash";
  const walletName = channel?.account_name ?? "";
  const walletNumber = channel?.account_number ?? "";
  const walletQr = channel?.qr_image_url ?? null;
  const error =
    (choose.error instanceof ApiError ? choose.error : null) ??
    (pay.error instanceof ApiError ? pay.error : null) ??
    (renew.error instanceof ApiError ? renew.error : null);
  const busy = choose.isPending || pay.isPending || renew.isPending || channels.isPending;

  const finish = (message: string) => {
    toast({ tone: "success", message });
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        plan
          ? renewing
            ? `Renew ${plan.name}`
            : `Choose ${plan.name}`
          : `Pay ${invoice?.invoice_number ?? "invoice"}`
      }
      guide="Pay for a plan"
      description={`${formatMoney(amount)} for ${club.name}, ${termWord} ${renewing ? "renewal" : "plan"}.`}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (activeMethod !== "cash" && reference.trim().length < 4) {
            setReferenceMissing(true);
            return;
          }
          const input = {
            billing_interval: activeTerm,
            payment_method: activeMethod,
            reference: reference.trim() || undefined,
          };
          if (plan && renewing) {
            renew.mutate(input, {
              onSuccess: () =>
                finish(
                  activeMethod === "cash"
                    ? "Renewal sent. CourtFlex adds the new term once your cash payment is recorded."
                    : "Renewal sent. CourtFlex will confirm your payment and add the new term.",
                ),
            });
            return;
          }
          if (plan) {
            choose.mutate(
              { plan_code: plan.code, ...input },
              {
                onSuccess: () =>
                  finish(
                    activeMethod === "cash"
                      ? "Plan chosen. CourtFlex starts it once your cash payment is recorded."
                      : "Plan chosen. CourtFlex will confirm your payment and start the plan.",
                  ),
              },
            );
            return;
          }
          if (invoice) {
            pay.mutate(
              { invoiceId: invoice.id, ...input },
              {
                onSuccess: () =>
                  finish(
                    activeMethod === "cash"
                      ? "Cash noted. CourtFlex starts the plan once the payment is recorded."
                      : "Payment sent. CourtFlex will confirm it and start the plan.",
                  ),
              },
            );
          }
        }}
      >
        {plan && (
          <div>
            <Segmented<"month" | "year">
              label="Billing term"
              value={activeTerm}
              onChange={setTerm}
              options={[
                ...(plan.monthly_price !== null
                  ? [{ value: "month" as const, label: `Monthly · ${formatMoney(plan.monthly_price)}` }]
                  : []),
                { value: "year" as const, label: `Yearly · ${formatMoney(plan.yearly_price)}` },
              ]}
            />
            <p className="mt-1.5 text-xs text-line-dim">
              {plan.monthly_price !== null
                ? "Yearly is 12 months at the monthly price."
                : "This plan is billed yearly only."}
            </p>
          </div>
        )}
        <div>
          <Segmented<SubscriptionPaymentMethod>
            label="How will you pay?"
            value={activeMethod}
            onChange={(next) => {
              setMethod(next);
              setReferenceMissing(false);
            }}
            options={options}
          />
          {channels.isError && (
            <p role="alert" className="mt-1.5 text-sm text-signal-red">
              Couldn't load the payment channels. Refresh the page and try again.
            </p>
          )}
          {error?.field("payment_method") && (
            <p role="alert" className="mt-1.5 text-sm text-signal-red">
              {error.field("payment_method")}
            </p>
          )}
        </div>

        {activeMethod === "cash" ? (
          <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm leading-relaxed">
            Pay {formatMoney(amount)} in cash to CourtFlex staff.{" "}
            {renewing
              ? `Your next ${termWord} term starts once the payment is recorded.`
              : "Your plan starts once the payment is recorded."}{" "}
            Bring your invoice number {plan ? "with you" : `(${invoice?.invoice_number})`}.
          </p>
        ) : (
          <>
            <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm leading-relaxed">
              Send {formatMoney(amount)} via {walletLabel}
              {walletName || walletNumber ? (
                <>
                  {" to "}
                  <strong className="font-semibold">{walletName || walletLabel}</strong>
                  {walletNumber ? (
                    <>
                      {" · "}
                      <span className="font-condensed">{walletNumber}</span>
                    </>
                  ) : null}
                </>
              ) : null}
              , then enter the reference number from your receipt.
            </p>
            {channel?.instructions ? (
              <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm leading-relaxed text-line-dim">
                {channel.instructions}
              </p>
            ) : null}
            {walletQr ? (
              <div className="flex items-center gap-4 rounded-2xl border border-line/15 bg-court-deep/40 p-4">
                <img
                  src={walletQr}
                  alt={`${walletLabel} payment QR code`}
                  className="size-28 shrink-0 rounded-xl bg-white object-contain p-1.5"
                />
                <p className="text-sm leading-relaxed text-line-dim">
                  <span className="font-semibold text-line">Or scan to pay.</span> Open {walletLabel}, scan
                  this QR code, then enter the reference number below.
                </p>
              </div>
            ) : null}
            <Field
              label="Reference number"
              hint="It is on your payment receipt."
              error={
                referenceMissing ? "Enter the reference number from your receipt." : error?.field("reference")
              }
            >
              {(p) => (
                <Input
                  {...p}
                  value={reference}
                  inputMode="numeric"
                  onChange={(e) => {
                    setReference(e.target.value);
                    setReferenceMissing(false);
                  }}
                />
              )}
            </Field>
          </>
        )}

        {error && !error.field("payment_method") && !error.field("reference") && (
          <p role="alert" className="text-sm text-signal-red">
            {error.message}
          </p>
        )}
        <p className="text-xs text-line-dim">
          CourtFlex checks the payment before {renewing ? "the new term is added" : "the plan starts"}. You
          can keep viewing your venue meanwhile.
        </p>
        <Button type="submit" variant="primary" className="w-full" loading={busy}>
          {plan ? (renewing ? "Renew plan" : `Choose ${plan.name}`) : "Send payment"}
        </Button>
      </form>
    </Sheet>
  );
}

/** The 14 trial days drawn as a row of court segments: used days filled, today marked. */
function TrialTrack({
  start,
  end,
  daysLeft,
  timeZone,
}: {
  start: string;
  end: string;
  daysLeft: number;
  timeZone: string;
}) {
  const total = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000);
  const used = Math.min(Math.max(total - daysLeft, 0), total);
  return (
    <div className="mt-6">
      <p>
        <span className="text-3xl font-bold font-condensed">{daysLeft}</span>{" "}
        <span className="text-line-dim">
          of {total} trial days left. Ends {formatDateShort(end, timeZone)}.
        </span>
      </p>
      <div className="mt-3 flex h-3 gap-1" role="img" aria-label={`${used} of ${total} trial days used`}>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "flex-1 rounded-[1px]",
              i < used ? "bg-line" : i === used ? "bg-ball" : "border border-line-faint",
            )}
          />
        ))}
      </div>
      <p className="mt-3 max-w-prose text-sm text-line-dim">
        Nothing is deleted if the trial ends. The venue becomes read-only until a plan is chosen and paid, and
        every booking and payment record stays available.
      </p>
    </div>
  );
}

function EntitlementRow({ e }: { e: Entitlement }) {
  const value =
    e.limit_value === "included"
      ? "Included"
      : e.limit_value === "not_included"
        ? "Not on this plan"
        : e.limit_value === "unlimited"
          ? "Unlimited"
          : e.usage !== undefined
            ? `${e.usage} of ${e.limit_value} used`
            : `Up to ${e.limit_value}`;
  return (
    <div className="flex justify-between gap-4 py-3 text-sm">
      <dt className="text-line-dim">{e.label}</dt>
      <dd
        className={cn(
          "text-right font-semibold font-condensed",
          e.limit_value === "not_included" && "text-line-dim",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
