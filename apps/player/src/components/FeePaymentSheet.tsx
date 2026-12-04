import { useId, useRef, useState } from "react";
import { CircleCheck, ImageUp, X } from "lucide-react";
import type { ClubPaymentMethod } from "@courtflex/api";
import { ApiError } from "@courtflex/api";
import { Button, Field, Input, Segmented, Sheet, cn } from "@courtflex/ui";
import { pesos } from "@courtflex/features";

export interface FeePaymentValues {
  payment_method: string;
  reference?: string;
  receipt?: string;
}

/**
 * Ask for the session or entry fee: pick a channel the host accepts, read the
 * account or QR, then enter the receipt reference. Cash stays available.
 */
export function FeePaymentSheet({
  open,
  onClose,
  title,
  description,
  channels,
  amount,
  pending,
  error,
  submitLabel,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** The host's active channels, as the session or tournament payload returns them. */
  channels: ClubPaymentMethod[];
  amount: string;
  pending: boolean;
  error: unknown;
  submitLabel: string;
  onSubmit: (values: FeePaymentValues) => void;
}) {
  const [method, setMethod] = useState<string>("");
  const [reference, setReference] = useState("");
  const [referenceMissing, setReferenceMissing] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [receiptMissing, setReceiptMissing] = useState(false);

  const online = channels.filter(
    (channel, index, all): channel is ClubPaymentMethod =>
      channel.type !== "cash" && all.findIndex((other) => other.type === channel.type) === index,
  );
  const options = [
    ...online.map((channel) => ({ value: channel.type as string, label: channel.name })),
    { value: "cash", label: "Cash at the venue" },
  ];
  const activeMethod = options.some((option) => option.value === method) ? method : options[0]!.value;
  const channel = online.find((item) => item.type === activeMethod) ?? null;
  const apiError = error instanceof ApiError ? error : null;
  const busy = pending;

  const close = () => {
    setReference("");
    setReferenceMissing(false);
    setReceipt(null);
    setReceiptMissing(false);
    setMethod("");
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title={title} description={description}>
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (activeMethod !== "cash" && reference.trim().length < 4) {
            setReferenceMissing(true);
            return;
          }
          if (activeMethod !== "cash" && !receipt) {
            setReceiptMissing(true);
            return;
          }
          onSubmit({
            payment_method: activeMethod,
            reference: activeMethod === "cash" ? undefined : reference.trim(),
            receipt: activeMethod === "cash" ? undefined : (receipt ?? undefined),
          });
        }}
      >
        <div className="rounded-2xl border border-line/15 bg-court-deep/40 p-4">
          <p className="text-xs font-semibold tracking-[0.12em] text-line-dim uppercase">Fee</p>
          <p className="mt-1 text-3xl font-extrabold font-condensed tabular-nums">{pesos(amount)}</p>
          <p className="mt-1 text-sm text-line-dim">
            Your spot is held the moment you register. The host confirms the payment before the session
            starts.
          </p>
        </div>

        <div>
          <Segmented<string>
            label="How will you pay?"
            value={activeMethod}
            onChange={(next) => {
              setMethod(next);
              setReferenceMissing(false);
              setReceiptMissing(false);
            }}
            options={options}
          />
          {apiError?.field("payment_method") && (
            <p role="alert" className="mt-1.5 text-sm text-signal-red">
              {apiError.field("payment_method")}
            </p>
          )}
        </div>

        {activeMethod === "cash" ? (
          <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm leading-relaxed">
            Pay {pesos(amount)} in cash at the venue. The host marks it paid when they take the money.
            {online.length === 0
              ? " This host hasn't added an online payment channel yet, so cash is the only option."
              : ""}
          </p>
        ) : (
          <>
            <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm leading-relaxed">
              Send {pesos(amount)} via {channel?.name ?? activeMethod}
              {channel?.account_name || channel?.account_number ? (
                <>
                  {" to "}
                  <strong className="font-semibold">{channel.account_name || channel.name}</strong>
                  {channel.account_number ? (
                    <>
                      {" · "}
                      <span className="font-condensed">{channel.account_number}</span>
                    </>
                  ) : null}
                </>
              ) : null}
              , then enter the reference number and add a screenshot of your receipt.
            </p>
            {channel?.instructions ? (
              <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm leading-relaxed text-line-dim">
                {channel.instructions}
              </p>
            ) : null}
            {channel?.qr_image_url ? (
              <div className="flex items-center gap-4 rounded-2xl border border-line/15 bg-court-deep/40 p-4">
                <img
                  src={channel.qr_image_url}
                  alt={`${channel.name} payment QR code`}
                  className="size-28 shrink-0 rounded-xl bg-white object-contain p-1.5"
                />
                <p className="text-sm leading-relaxed text-line-dim">
                  <span className="font-semibold text-line">Or scan to pay.</span> Open the app, scan this QR
                  code, then enter the reference below.
                </p>
              </div>
            ) : null}
            <Field
              label="Reference number"
              hint="It is on your payment receipt."
              error={
                referenceMissing
                  ? "Enter the reference number from your receipt."
                  : apiError?.field("reference")
              }
            >
              {(props) => (
                <Input
                  {...props}
                  value={reference}
                  inputMode="numeric"
                  onChange={(event) => {
                    setReference(event.target.value);
                    setReferenceMissing(false);
                  }}
                />
              )}
            </Field>
            <ReceiptField
              value={receipt}
              onChange={(next) => {
                setReceipt(next);
                setReceiptMissing(false);
              }}
              error={
                receiptMissing ? "Add a screenshot of your payment receipt." : apiError?.field("receipt")
              }
            />
          </>
        )}

        {apiError &&
          !apiError.field("payment_method") &&
          !apiError.field("reference") &&
          !apiError.field("receipt") && (
            <p role="alert" className="text-sm text-signal-red">
              {apiError.message}
            </p>
          )}

        <Button type="submit" variant="primary" className="w-full" loading={busy}>
          {submitLabel}
        </Button>
      </form>
    </Sheet>
  );
}

const RECEIPT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_RECEIPT_BYTES = 5_000_000;

/** A screenshot of the GCash or Maya confirmation, sent with the fee. */
function ReceiptField({
  value,
  onChange,
  error,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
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

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold">
          Payment receipt
        </label>
        {value && (
          <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-success">
            <CircleCheck className="size-3.5" aria-hidden />
            Ready to send
          </span>
        )}
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-2xl border transition-colors",
          value
            ? "border-field/25 bg-court-deep/25"
            : "border-dashed border-line/20 bg-court-deep/25 hover:border-line/35",
        )}
      >
        {value ? (
          <>
            <div className="bg-white/95 p-2">
              <img
                src={value}
                alt="Receipt preview"
                className="mx-auto max-h-52 w-full rounded-xl object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line/10 p-2.5">
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-success">
                <CircleCheck className="size-3.5 shrink-0" aria-hidden />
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
            className="flex w-full flex-col items-center justify-center gap-1 px-5 py-7 text-center"
          >
            <span className="grid size-11 place-items-center rounded-2xl border border-line/12 bg-court-raised/40 text-accent">
              <ImageUp className="size-5" aria-hidden />
            </span>
            <span className="mt-1 text-sm font-semibold">Upload payment screenshot</span>
            <span className="text-xs text-line-dim">PNG, JPG or WebP · up to 5 MB</span>
          </button>
        )}

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={RECEIPT_TYPES.join(",")}
          className="sr-only"
          onChange={(event) => {
            read(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>

      {message ? (
        <p role="alert" className="text-sm text-signal-red">
          {message}
        </p>
      ) : (
        <p className="text-xs text-line-dim">
          The host checks the screenshot against the reference before confirming your spot.
        </p>
      )}
    </div>
  );
}
