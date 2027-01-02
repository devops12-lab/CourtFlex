import { useState } from "react";
import { Link } from "react-router";
import { Banknote, Plus, QrCode, Smartphone, Trash2, Wallet } from "lucide-react";
import type {
  ClubPaymentMethod,
  ClubPaymentMethodInput,
  ClubPaymentMethodType,
} from "@courtflex/api";
import {
  ApiError,
  useDeleteOrganizerPaymentMethod,
  useMe,
  useOrganizerPaymentMethods,
  useSaveOrganizerPaymentMethod,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { LedgerPanel } from "@courtflex/features";
import { PageBack } from "../../components/PageBack";

const types: Array<{ value: ClubPaymentMethodType; label: string }> = [
  { value: "cash", label: "Cash at the venue" },
  { value: "gcash", label: "GCash" },
  { value: "maya", label: "Maya" },
  { value: "qrph", label: "QRPh" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "other", label: "Other" },
];

const empty: ClubPaymentMethodInput = {
  name: "",
  type: "gcash",
  account_name: "",
  account_number: "",
  instructions: "",
};

/**
 * The channels this organizer accepts for the open play sessions and
 * tournaments they host. Money goes to these accounts, not the venue's.
 */
export function OrganizerPaymentsPage() {
  const list = useOrganizerPaymentMethods();
  const me = useMe();
  const [editing, setEditing] = useState<ClubPaymentMethod | "new" | null>(null);
  const rows = list.data ?? [];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col">
      <PageBack to="/organizer" className="mb-0">
        Organizer
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="organizer-payments-h">
        <div className="relative z-10 p-5 sm:p-7">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-2xs font-bold tracking-[0.12em] text-accent uppercase">
            <Wallet className="size-3.5" aria-hidden />
            Payments
          </span>
          <h1
            id="organizer-payments-h"
            className="mt-4 text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] sm:text-4xl"
          >
            Where your fees go
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-line/75">
            Players pay the entry fee for the sessions and tournaments you host into these channels. The
            money is yours, not the venue&apos;s. While the list is empty, your events take cash only.
          </p>
        </div>
      </section>

      <section className="app-panel mt-5 overflow-hidden sm:mt-6" aria-labelledby="channels-h">
        <div className="flex items-start justify-between gap-3 border-b border-line/10 px-5 py-4">
          <div className="min-w-0">
            <h2 id="channels-h" className="text-lg font-bold tracking-[-0.02em]">
              Payment methods
            </h2>
            <p className="mt-1 text-sm text-line-dim">
              Cash, an e-wallet, QRPh or a bank account. Upload the QR so players can scan and pay.
            </p>
          </div>
          {editing === null && (
            <Button onClick={() => setEditing("new")} className="shrink-0">
              <Plus className="size-4" aria-hidden />
              Add
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          {list.isPending ? (
            <Skeleton className="h-24 rounded-xl" />
          ) : list.error ? (
            <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
          ) : rows.length === 0 ? (
            <p className="flex items-center gap-3 rounded-xl border border-dashed border-line/25 bg-court-deep/25 p-4 text-sm text-line-dim">
              <Banknote className="size-5 shrink-0 text-accent" aria-hidden />
              No channels yet. Your events take cash only until you add one here.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map((method) => (
                <MethodRow key={method.id} method={method} onEdit={() => setEditing(method)} />
              ))}
            </ul>
          )}

          {editing !== null && (
            <MethodForm
              key={editing === "new" ? "new" : editing.id}
              method={editing === "new" ? undefined : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </div>
      </section>

      <section className="mt-8" aria-labelledby="received-h">
        <h2 id="received-h" className="mb-3 text-lg font-bold tracking-[-0.02em] sm:text-xl">
          Received from your events
        </h2>
        {me.data && <LedgerPanel type="personal" id={me.data.id} kinds={["session_fee", "tournament_fee"]} />}
        <p className="mt-3 text-sm text-line-dim">
          Events hosted under a club are in that club&apos;s payments. The courts you booked are in{" "}
          <Link to="/me/payments" className="font-semibold text-accent underline underline-offset-4">
            what you paid
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

function MethodRow({ method, onEdit }: { method: ClubPaymentMethod; onEdit: () => void }) {
  const remove = useDeleteOrganizerPaymentMethod();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  return (
    <li
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/12 bg-court-deep/25 px-4 py-3",
        !method.is_active && "opacity-60",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line/12 bg-court-raised/40 text-success">
          {method.type === "cash" ? (
            <Banknote className="size-4" aria-hidden />
          ) : (
            <Smartphone className="size-4" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {method.name}
            <span className="rounded-full border border-line/20 px-2 py-0.5 text-2xs font-bold tracking-wide text-line-dim uppercase">
              {method.type_label}
            </span>
            {!method.is_active && <span className="text-xs text-signal-amber">Paused</span>}
          </p>
          {method.account_number && (
            <p className="mt-0.5 text-sm text-line-dim">
              {method.account_name ? `${method.account_name} · ` : ""}
              {method.account_number}
            </p>
          )}
        </div>
      </div>

      {method.qr_image_url && (
        <img
          src={method.qr_image_url}
          alt={`${method.name} QR code`}
          className="size-14 shrink-0 rounded-xl border border-line/12 bg-white object-contain p-1"
        />
      )}

      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onEdit}>
          Edit
        </Button>
        {confirming ? (
          <>
            <Button
              size="sm"
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(method.id, {
                  onSuccess: () => toast({ tone: "success", message: `${method.name} removed.` }),
                })
              }
            >
              Remove
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Remove ${method.name}`}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-4 text-signal-red/80" aria-hidden />
          </Button>
        )}
      </div>
    </li>
  );
}

function MethodForm({ method, onDone }: { method?: ClubPaymentMethod; onDone: () => void }) {
  const save = useSaveOrganizerPaymentMethod();
  const toast = useToast();
  const online = useOnline();
  const [qrPreview, setQrPreview] = useState<string | null>(method?.qr_image_url ?? null);
  const [v, setV] = useState<ClubPaymentMethodInput>(() =>
    method
      ? {
          name: method.name,
          type: method.type,
          account_name: method.account_name ?? "",
          account_number: method.account_number ?? "",
          instructions: method.instructions ?? "",
          is_active: method.is_active,
        }
      : empty,
  );
  const set = <K extends keyof ClubPaymentMethodInput>(key: K, value: ClubPaymentMethodInput[K]) =>
    setV((x) => ({ ...x, [key]: value }));
  const err = save.error instanceof ApiError ? save.error : null;
  const needsAccount = v.type !== "cash";

  return (
    <form
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-line/15 bg-court-deep/25 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          { id: method?.id, input: v },
          {
            onSuccess: () => {
              toast({ tone: "success", message: method ? `${v.name} saved.` : `${v.name} added.` });
              onDone();
            },
          },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What players see" hint="For example 'GCash - Mara'." error={err?.field("name")}>
          {(p) => (
            <Input {...p} value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={100} />
          )}
        </Field>
        <Field label="Type" error={err?.field("type")}>
          {(p) => (
            <Select
              {...p}
              value={v.type}
              onChange={(e) => set("type", e.target.value as ClubPaymentMethodType)}
            >
              {types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {needsAccount && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account name" error={err?.field("account_name")}>
            {(p) => (
              <Input
                {...p}
                value={v.account_name ?? ""}
                onChange={(e) => set("account_name", e.target.value)}
              />
            )}
          </Field>
          <Field label="Account number" error={err?.field("account_number")}>
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                value={v.account_number ?? ""}
                onChange={(e) => set("account_number", e.target.value)}
              />
            )}
          </Field>
        </div>
      )}

      <Field
        label="Instructions"
        hint="Shown to the player after they pick this channel."
        error={err?.field("instructions")}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            maxLength={2000}
            value={v.instructions ?? ""}
            onChange={(e) => set("instructions", e.target.value)}
          />
        )}
      </Field>

      {needsAccount && (
        <div data-guide="QR code (optional)">
          <p className="text-sm font-medium text-line">QR code (optional)</p>
          <div className="mt-2 flex items-center gap-4">
            <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-line/15 bg-court-deep/40">
              {qrPreview ? (
                <img src={qrPreview} alt="" className="size-full bg-white object-contain p-1.5" />
              ) : (
                <QrCode className="size-6 text-line-dim" aria-hidden />
              )}
            </div>
            <div className="min-w-0">
              <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-line/20 px-4 text-sm font-semibold transition hover:border-line/35 hover:bg-court-raised/40">
                {qrPreview ? "Replace QR" : "Upload QR"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    if (!file) return;
                    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
                      toast({ tone: "error", message: "Use a PNG, JPG or WebP image." });
                      return;
                    }
                    if (file.size > 5_000_000) {
                      toast({ tone: "error", message: "That image is over 5 MB." });
                      return;
                    }
                    set("qr_image", file);
                    setQrPreview(URL.createObjectURL(file));
                  }}
                />
              </label>
              <p className="mt-1.5 text-xs leading-relaxed text-line-dim">
                PNG, JPG or WebP, up to 5 MB. Players scan it when they pay you.
              </p>
            </div>
          </div>
          {err?.field("qr_image") && (
            <p className="mt-1.5 text-sm text-signal-red">{err.field("qr_image")}</p>
          )}
        </div>
      )}

      <label className="flex items-center gap-3 text-sm font-semibold">
        <input
          type="checkbox"
          checked={v.is_active ?? true}
          onChange={(e) => set("is_active", e.target.checked)}
          className="size-4 accent-[var(--color-line)]"
        />
        Offer this to players
      </label>

      {err && !err.field("name") && !err.field("type") && (
        <p role="alert" className="text-sm text-signal-red">
          {err.message}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" loading={save.isPending} disabled={!online}>
          {method ? "Save method" : "Add method"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
