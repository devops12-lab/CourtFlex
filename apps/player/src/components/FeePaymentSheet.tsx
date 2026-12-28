import { useState } from "react";
import type { ClubPaymentMethod } from "@courtflex/api";
import { ApiError } from "@courtflex/api";
import { Button, Field, Input, Segmented, Sheet } from "@courtflex/ui";
import { pesos } from "@courtflex/features";
import { useReceiptUpload } from "../lib/use-receipt-upload";
import { ReceiptUploader } from "./ReceiptUploader";

export interface FeePaymentValues {
  payment_method: string;
  reference?: string;
  receipt?: string;
  /** The text the player's phone read off the screenshot; the server validates it. */
  receipt_text?: string;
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
  registered = false,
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
  /** They already have the spot and only send a receipt, so cash isn't a choice here. */
  registered?: boolean;
  onSubmit: (values: FeePaymentValues) => void;
}) {
  const [method, setMethod] = useState<string>("");
  const [referenceMissing, setReferenceMissing] = useState(false);
  const upload = useReceiptUpload();
  const [receiptMissing, setReceiptMissing] = useState(false);

  const online = channels.filter(
    (channel, index, all): channel is ClubPaymentMethod =>
      channel.type !== "cash" && all.findIndex((other) => other.type === channel.type) === index,
  );
  const options = [
    ...online.map((channel) => ({ value: channel.type as string, label: channel.name })),
    ...(registered ? [] : [{ value: "cash", label: "Cash at the venue" }]),
  ];
  const activeMethod = options.some((option) => option.value === method)
    ? method
    : (options[0]?.value ?? "cash");
  const channel = online.find((item) => item.type === activeMethod) ?? null;
  // Cash is not "sent", so the button must not promise a payment.
  const submitText = activeMethod === "cash" ? "Register and pay at the venue" : submitLabel;
  const apiError = error instanceof ApiError ? error : null;
  const busy = pending;

  const close = () => {
    upload.reset();
    setReferenceMissing(false);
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
          const reference = upload.reference.trim();
          if (activeMethod !== "cash" && reference.length < 4) {
            setReferenceMissing(true);
            return;
          }
          if (activeMethod !== "cash" && !upload.image) {
            setReceiptMissing(true);
            return;
          }
          if (activeMethod !== "cash" && upload.busy) {
            return;
          }
          onSubmit({
            payment_method: activeMethod,
            reference: activeMethod === "cash" ? undefined : reference,
            receipt: activeMethod === "cash" ? undefined : (upload.image ?? undefined),
            receipt_text: activeMethod === "cash" ? undefined : upload.text,
          });
        }}
      >
        <div className="rounded-2xl border border-line/15 bg-court-deep/40 p-4">
          <p className="text-xs font-semibold tracking-[0.12em] text-line-dim uppercase">Fee</p>
          <p className="mt-1 text-3xl font-extrabold font-condensed tabular-nums">{pesos(amount)}</p>
          <p className="mt-1 text-sm text-line-dim">
            {registered
              ? "The host checks your receipt, then marks the fee paid."
              : activeMethod === "cash"
                ? "Your spot is held the moment you register. Pay the host when you arrive."
                : "Your spot is held the moment you register. The host confirms the payment before the session starts."}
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
              hint="We fill it in from your screenshot."
              error={
                referenceMissing
                  ? "Enter the reference number from your receipt."
                  : apiError?.field("reference")
              }
            >
              {(props) => (
                <Input
                  {...props}
                  value={upload.reference}
                  autoComplete="off"
                  onChange={(event) => {
                    upload.setReference(event.target.value);
                    setReferenceMissing(false);
                  }}
                />
              )}
            </Field>
            <ReceiptUploader
              upload={upload}
              label="Payment receipt"
              hint="The host checks the screenshot against the booking before confirming your spot."
              compact
              error={
                receiptMissing && !upload.image
                  ? "Add a screenshot of your payment receipt."
                  : apiError?.field("receipt")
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

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={busy}
          disabled={activeMethod !== "cash" && upload.busy}
        >
          {submitText}
        </Button>
      </form>
    </Sheet>
  );
}
