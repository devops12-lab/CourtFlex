import { useId, useRef, useState, type DragEvent } from "react";
import {
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  FileCheck2,
  ImageUp,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import type { GuestAccess, PlayerBooking } from "@courtflex/api";
import { ApiError, formatTime, useGuestReceipt, useSendBookingReceipt } from "@courtflex/api";
import { Button, cn, Field, Input, useOnline, useToast } from "@courtflex/ui";
import { pesos } from "@courtflex/features";
import { TZ } from "./booking-labels";

const label = (m: PlayerBooking["payment_method"]) => (m === "maya" ? "Maya" : "GCash");

/**
 * Paying for a GCash or Maya booking: send the money to the venue's account,
 * then upload the receipt. Staff check it; the upload alone never confirms the booking.
 */
export function WalletPayment({ booking: b, guest }: { booking: PlayerBooking; guest?: GuestAccess }) {
  const receipt = b.receipt;
  const waiting = receipt?.status === "in_review";

  if (waiting && receipt) return <ReceiptReview booking={b} receipt={receipt} />;

  return (
    <section id="payment" aria-labelledby="pay-h" className="scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="app-eyebrow">Payment</p>
          <h2 id="pay-h" className="mt-2 text-2xl font-extrabold tracking-[-0.035em] sm:text-3xl">
            Complete your payment
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">
            Send the amount, then upload the confirmation. Two steps, one held court.
          </p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-field/20 bg-field/[0.06] px-3 py-1.5 text-xs font-semibold text-success sm:inline-flex">
          <ShieldCheck className="size-3.5" aria-hidden />
          Checked by {b.venue.name}
        </span>
      </div>

      {receipt?.status === "rejected" && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-3 rounded-2xl border border-signal-red/35 bg-signal-red/[0.07] p-4"
        >
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-signal-red" aria-hidden />
          <div>
            <p className="font-semibold">The venue turned down your last receipt.</p>
            <p className="mt-0.5 text-sm leading-relaxed text-line-dim">{receipt.rejection_reason}</p>
            <p className="mt-1 text-xs text-line-dim">Send the right receipt below. You have a fresh hold.</p>
          </div>
        </div>
      )}

      <AccountCard booking={b} />
      <ReceiptForm booking={b} guest={guest} />
    </section>
  );
}

function AccountCard({ booking: b }: { booking: PlayerBooking }) {
  const [copied, setCopied] = useState(false);
  const account = b.pay_to;
  const method = label(b.payment_method);

  const copyNumber = () => {
    if (!account || !navigator.clipboard) return;
    void navigator.clipboard
      .writeText(account.account_number)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  return (
    <section className="app-card mt-4 overflow-hidden" aria-labelledby="account-h">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b court-line p-5 sm:p-6">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-ball/25 bg-ball/[0.08] text-accent">
            <Smartphone className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="app-eyebrow">Step 1 · Send the money</p>
            <h3 id="account-h" className="mt-1.5 text-xl font-extrabold tracking-[-0.025em] sm:text-2xl">
              Send {pesos(b.total)} by {method}
            </h3>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-line-dim">
              Open {method}, send the exact amount to the account below, then keep the confirmation screenshot
              for step two.
            </p>
          </div>
        </div>
      </div>

      {account ? (
        <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="min-w-0">
            <dl className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-8">
              <div>
                <dt className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                  Account name
                </dt>
                <dd className="mt-1 font-semibold [overflow-wrap:anywhere]">{account.account_name}</dd>
              </div>
              <div className="sm:text-right">
                <dt className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">Amount</dt>
                <dd className="mt-1 text-xl font-extrabold font-condensed text-accent">{pesos(b.total)}</dd>
              </div>
            </dl>

            <div className="mt-5">
              <p className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                {method} number
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <span className="text-3xl leading-none font-extrabold font-condensed tracking-[0.02em] break-all sm:text-4xl">
                  {account.account_number}
                </span>
                <button
                  type="button"
                  onClick={copyNumber}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line/20 bg-court-raised/25 px-3 text-xs font-semibold text-line transition hover:border-line/35 hover:bg-court-raised"
                  aria-label={`Copy ${method} number`}
                >
                  {copied ? (
                    <Check className="size-3.5 text-success" aria-hidden />
                  ) : (
                    <Copy className="size-3.5 text-line-dim" aria-hidden />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-line-dim">
              <ReceiptText className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
              Keep the confirmation. The receipt is checked against this exact amount.
            </p>
          </div>

          {account.qr_url ? (
            <figure className="w-full max-w-44 justify-self-start rounded-2xl border border-line/15 bg-white p-2 sm:justify-self-end">
              <img
                src={account.qr_url}
                alt={`${method} QR code for ${account.account_name}`}
                width={144}
                height={144}
                loading="lazy"
                decoding="async"
                className="size-36 rounded-xl object-contain"
              />
              <figcaption className="py-1.5 text-center text-[0.62rem] font-bold tracking-wide text-[#4a5562] uppercase">
                Scan to pay
              </figcaption>
            </figure>
          ) : (
            <div className="hidden w-36 flex-col items-center justify-center rounded-[22px] border border-line/12 bg-court-deep/35 px-4 py-5 text-center sm:flex">
              <span className="grid size-12 place-items-center rounded-2xl border border-ball/20 bg-ball/[0.08] text-accent">
                <Smartphone className="size-6" aria-hidden />
              </span>
              <p className="mt-3 text-sm font-bold">{method}</p>
              <p className="mt-1 text-[0.65rem] leading-relaxed text-line-dim">
                Send to the number on the left
              </p>
            </div>
          )}
        </div>
      ) : (
        <p className="m-5 rounded-xl border border-signal-amber/30 bg-signal-amber/[0.07] p-4 text-sm text-signal-amber sm:m-6">
          {b.venue.name} removed this payment account. Call them at {b.venue.contact_phone} to pay.
        </p>
      )}
    </section>
  );
}

function ReceiptForm({ booking: b, guest }: { booking: PlayerBooking; guest?: GuestAccess }) {
  const asPlayer = useSendBookingReceipt(b.id);
  const asGuest = useGuestReceipt(guest ?? null);
  const send = guest ? asGuest : asPlayer;
  const toast = useToast();
  const online = useOnline();
  const [image, setImage] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [missing, setMissing] = useState<{ image?: boolean; reference?: boolean }>({});
  const err = (f: string) => (send.error instanceof ApiError ? send.error.field(f) : undefined);
  const method = label(b.payment_method);

  return (
    <form
      noValidate
      aria-labelledby="up-h"
      className="app-card mt-4 overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        const next = { image: !image, reference: !reference.trim() };
        setMissing(next);
        if (next.image || next.reference) return;
        send.mutate(
          { receipt: image!, reference_number: reference.trim() },
          { onSuccess: () => toast({ tone: "success", message: "Receipt sent. The venue will check it." }) },
        );
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b court-line p-5 sm:p-6">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-field/25 bg-field/[0.07] text-success">
            <FileCheck2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="app-eyebrow">Step 2 · Prove it</p>
            <h3 id="up-h" className="mt-1.5 text-xl font-extrabold tracking-[-0.025em] sm:text-2xl">
              Upload the receipt
            </h3>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-line-dim">
              Add a clear screenshot of the {method} confirmation. The venue matches it to your booking before
              confirming.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line/15 px-3 py-1.5 text-xs font-semibold text-line-dim">
          <span className="size-1.5 rounded-full bg-field" aria-hidden />
          Secure upload
        </span>
      </div>

      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.62fr)] lg:items-start">
        <ReceiptUploader
          value={image}
          onChange={(value) => {
            setImage(value);
            setMissing((m) => ({ ...m, image: false }));
          }}
          error={missing.image ? "Add the screenshot of your receipt." : err("receipt")}
        />

        <div className="flex flex-col gap-4">
          <Field
            label="Reference number"
            hint="From the receipt. The venue uses it to find your payment."
            error={missing.reference ? "Enter the reference number." : err("reference_number")}
          >
            {(f) => (
              <Input
                {...f}
                inputMode="numeric"
                autoComplete="off"
                className="font-condensed"
                value={reference}
                onChange={(e) => {
                  setReference(e.target.value);
                  setMissing((m) => ({ ...m, reference: false }));
                }}
              />
            )}
          </Field>

          <div className="rounded-2xl border border-line/10 bg-court-deep/30 p-4">
            <p className="text-xs font-bold tracking-[0.1em] text-line-dim uppercase">Before you send</p>
            <ul className="mt-3 flex flex-col gap-2.5 text-xs leading-relaxed text-line-dim">
              <li className="flex gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                The full {pesos(b.total)} was sent.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                The reference number is readable.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
                The screenshot shows the amount and recipient.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {send.error && !(send.error instanceof ApiError && send.error.status === 422) && (
        <p role="alert" className="mx-5 mb-4 rounded-xl bg-signal-red/10 p-3 text-sm text-signal-red sm:mx-6">
          {send.error.message}
        </p>
      )}

      <div className="flex flex-col gap-3 border-t court-line bg-court-deep/20 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-line-dim">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
          Your court stays held while the venue checks the receipt.
        </p>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full shrink-0 sm:w-auto"
          loading={send.isPending}
          disabled={!online}
        >
          Send receipt
        </Button>
      </div>
    </form>
  );
}

const RECEIPT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_RECEIPT_BYTES = 5_000_000;

function ReceiptUploader({
  value,
  onChange,
  error,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
}) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const message = problem ?? error;

  const read = (file: File | undefined) => {
    if (!file) return;
    if (!RECEIPT_TYPES.includes(file.type)) {
      setProblem("Use a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setProblem("That image is over 5 MB. Use a smaller one.");
      return;
    }
    setProblem(null);
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.onerror = () => setProblem("That image could not be read. Try another one.");
    reader.readAsDataURL(file);
  };

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    read(event.dataTransfer.files[0]);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-line">
          Receipt screenshot
        </label>
        {value && (
          <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-success">
            <CircleCheck className="size-3.5" aria-hidden />
            Ready to send
          </span>
        )}
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cn(
          "relative overflow-hidden rounded-2xl border transition-colors",
          dragging
            ? "border-ball/65 bg-ball/[0.07]"
            : value
              ? "border-field/25 bg-court-deep/25"
              : "border-dashed border-line/20 bg-court-deep/25 hover:border-line/35 hover:bg-court-raised/20",
        )}
      >
        {value ? (
          <>
            <div className="bg-white/95 p-2">
              <img
                src={value}
                alt="Receipt preview"
                className="mx-auto max-h-64 w-full rounded-xl object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line/10 p-2.5">
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-success">
                <Check className="size-3.5 shrink-0" aria-hidden />
                Receipt attached
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex h-11 items-center rounded-full px-3 text-xs font-semibold text-line-dim hover:bg-court-raised hover:text-line"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange(null);
                    setProblem(null);
                  }}
                  className="inline-flex size-11 items-center justify-center rounded-full text-line-dim hover:bg-court-raised hover:text-line"
                  aria-label="Remove receipt"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-1 px-5 py-8 text-center"
          >
            <span className="grid size-12 place-items-center rounded-2xl border border-line/12 bg-court-raised/40 text-accent">
              <ImageUp className="size-5" aria-hidden />
            </span>
            <span className="mt-1 text-sm font-semibold">Upload payment screenshot</span>
            <span className="text-xs text-line-dim">Tap to choose, or drop an image here</span>
          </button>
        )}

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={RECEIPT_TYPES.join(",")}
          className="sr-only"
          aria-label="Receipt screenshot"
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? errorId : hintId}
          onChange={(event) => {
            read(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>

      {message ? (
        <p id={errorId} className="text-sm text-signal-red">
          {message}
        </p>
      ) : (
        <p id={hintId} className="text-xs text-line-dim">
          PNG, JPG or WebP, up to 5 MB.
        </p>
      )}
    </div>
  );
}

function ReceiptReview({
  booking: b,
  receipt: r,
}: {
  booking: PlayerBooking;
  receipt: NonNullable<PlayerBooking["receipt"]>;
}) {
  return (
    <section aria-labelledby="receipt-h" className="app-card mt-4 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b court-line p-5 sm:p-6">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-field/25 bg-field/[0.07] text-success">
            <FileCheck2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="app-eyebrow">Receipt details</p>
            <h2 id="receipt-h" className="mt-1.5 text-xl font-extrabold tracking-[-0.025em] sm:text-2xl">
              The receipt you sent
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-line-dim">
              {b.venue.name} is checking your {label(b.payment_method)} payment. The court stays held while
              they do.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-signal-amber/30 bg-signal-amber/[0.07] px-3 py-1.5 text-xs font-semibold text-signal-amber">
          <span className="size-1.5 animate-pulse rounded-full bg-current" aria-hidden />
          In review
        </span>
      </div>

      <div className="grid gap-5 p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-6">
        <img
          src={r.image_url}
          alt="The receipt you sent"
          loading="lazy"
          decoding="async"
          className="max-h-64 w-full rounded-2xl border border-line/10 bg-white object-contain p-1 sm:w-48"
        />
        <div className="min-w-0">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                Reference
              </dt>
              <dd className="mt-1 font-semibold font-condensed [overflow-wrap:anywhere]">
                {r.reference_number}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">Sent</dt>
              <dd className="mt-1">{formatTime(r.submitted_at, TZ)}</dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">Amount</dt>
              <dd className="mt-1 font-semibold font-condensed text-accent">{pesos(b.total)}</dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">Payment</dt>
              <dd className="mt-1">{label(b.payment_method)}</dd>
            </div>
          </dl>

          <ReceiptSteps />
        </div>
      </div>

      <p className="flex items-start gap-2 border-t court-line bg-court-deep/20 px-5 py-4 text-xs leading-relaxed text-line-dim sm:px-6">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
        If the venue needs anything else, they will contact you. You can still call them while you wait.
      </p>
    </section>
  );
}

function ReceiptSteps() {
  const steps = [
    { label: "Sent", state: "done" as const },
    { label: "Checking", state: "current" as const },
    { label: "Confirmed", state: "next" as const },
  ];
  return (
    <ol className="mt-5 grid grid-cols-3 gap-1.5" aria-label="Receipt progress">
      {steps.map((step) => (
        <li
          key={step.label}
          aria-current={step.state === "current" ? "step" : undefined}
          className={cn(
            "rounded-xl border px-2 py-2",
            step.state === "done"
              ? "border-field/25 bg-field/[0.045]"
              : step.state === "current"
                ? "border-ball/35 bg-ball/[0.055]"
                : "border-line/10 bg-court-deep/25",
          )}
        >
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full text-[0.58rem] font-bold",
                step.state === "done"
                  ? "bg-field text-court-deep"
                  : step.state === "current"
                    ? "bg-ball text-ball-ink"
                    : "border border-line/15 text-line-dim",
              )}
            >
              {step.state === "done" ? (
                <Check className="size-3" aria-hidden />
              ) : (
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    step.state === "current" ? "bg-ball-ink" : "bg-transparent",
                  )}
                  aria-hidden
                />
              )}
            </span>
            <span
              className={cn(
                "truncate text-[0.65rem] font-semibold",
                step.state === "done"
                  ? "text-success"
                  : step.state === "current"
                    ? "text-accent"
                    : "text-line-dim",
              )}
            >
              {step.label}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
