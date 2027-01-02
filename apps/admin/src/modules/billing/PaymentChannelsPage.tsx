import { useState } from "react";
import {
  Banknote,
  Landmark,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import type {
  InvoicePaymentMethod,
  PlatformPaymentChannel,
  PlatformPaymentChannelInput,
} from "@courtflex/api";
import {
  ApiError,
  useDeletePlatformPaymentChannel,
  usePlatformPaymentChannels,
  useSavePlatformPaymentChannel,
} from "@courtflex/api";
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

type ChannelType = "gcash" | "maya" | "bank_transfer" | "cash";

const channels: Array<{ value: ChannelType; label: string; hint: string }> = [
  { value: "gcash", label: "GCash", hint: "Owners send their plan payment to this GCash number." },
  { value: "maya", label: "Maya", hint: "Owners send their plan payment to this Maya number." },
  {
    value: "bank_transfer",
    label: "Bank transfer",
    hint: "The bank account owners deposit their plan payment into.",
  },
  { value: "cash", label: "Cash", hint: "Owners hand the money over in person." },
];

/** The tile beside a channel: a wallet for a phone number, a bank for a transfer. */
function ChannelIcon({ type, className }: { type: InvoicePaymentMethod; className?: string }) {
  if (type === "gcash" || type === "maya") return <Smartphone className={className} aria-hidden />;
  if (type === "bank_transfer") return <Landmark className={className} aria-hidden />;
  if (type === "cash") return <Banknote className={className} aria-hidden />;
  return <Wallet className={className} aria-hidden />;
}

const labelFor = (type: InvoicePaymentMethod) =>
  channels.find((c) => c.value === type)?.label ?? "Payment channel";

function activeCopy(c: PlatformPaymentChannel) {
  if (!c.is_active) return "Off. Owners don't see it and payments can't be recorded on it.";
  return c.type === "cash"
    ? "On. Owners see it when they choose a plan."
    : `On. Owners see it when they choose a plan, and the admin records payments on it.`;
}

/**
 * The platform's subscription payment channels: where owners send their plan
 * payment, and which ones the Super Admin can record against an invoice.
 */
export function PaymentChannelsPage() {
  const list = usePlatformPaymentChannels();
  const [editing, setEditing] = useState<PlatformPaymentChannel | "new" | null>(null);
  const [type, setType] = useState<ChannelType>("gcash");
  const saved = list.data ?? [];
  const active = saved.filter((c) => c.is_active).length;

  const add = (next: ChannelType) => {
    setType(next);
    setEditing("new");
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Wallet className="size-3.5" aria-hidden />
                Money in
              </p>
              <h1 className="app-page-title mt-2">Payment channels</h1>
              <p className="mt-1.5 max-w-xl text-sm text-line-dim">
                Where owners send their plan payment. Only active channels are offered on the owner&apos;s
                Plan &amp; billing page and accepted when you record an invoice payment.
              </p>
            </div>
            <Button variant="primary" onClick={() => add("gcash")}>
              <Plus className="size-4" aria-hidden />
              Add channel
            </Button>
          </div>
          <dl className="grid max-w-md grid-cols-2 gap-2 sm:gap-3">
            <div className="rounded-2xl border border-line/10 bg-court-deep/30 px-4 py-3">
              <dt className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">Active</dt>
              <dd className="mt-0.5 text-2xl font-extrabold font-condensed text-success tabular-nums">
                {list.isPending ? "—" : active}
              </dd>
            </div>
            <div className="rounded-2xl border border-line/10 bg-court-deep/30 px-4 py-3">
              <dt className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
                Configured
              </dt>
              <dd className="mt-0.5 text-2xl font-extrabold font-condensed tabular-nums">
                {list.isPending ? "—" : saved.length}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-field/20 bg-field/[0.05] px-4 py-3">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        <p className="text-xs leading-relaxed text-line-dim">
          <span className="font-semibold text-line">GCash and Maya are the ones owners expect.</span> Add them
          first; add cash or a bank account when owners also pay those ways.
        </p>
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2" aria-busy="true">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : saved.length === 0 ? (
        <>
          <EmptyState
            title="No payment channel yet"
            body="Without one, owners can choose a plan but no payment can be confirmed. Add GCash or Maya first, then cash or a bank account if owners pay those ways."
            action={
              <Button variant="primary" onClick={() => add("gcash")}>
                <Plus className="size-4" aria-hidden />
                Add a channel
              </Button>
            }
          />
        </>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {saved.map((c) => (
            <ChannelCard key={c.id} channel={c} onEdit={() => setEditing(c)} />
          ))}
        </ul>
      )}

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add a payment channel" : "Edit payment channel"}
        description={
          editing === "new"
            ? "Owners will see this on their Plan & billing page."
            : "Changes reach owners as soon as you save."
        }
      >
        {editing !== null && (
          <ChannelForm
            key={editing === "new" ? `new-${type}` : editing.id}
            channel={editing === "new" ? undefined : editing}
            initialType={editing === "new" ? type : undefined}
            nextSortOrder={saved.length + 1}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  );
}

function ChannelCard({ channel, onEdit }: { channel: PlatformPaymentChannel; onEdit: () => void }) {
  const save = useSavePlatformPaymentChannel(channel.id);
  const remove = useDeletePlatformPaymentChannel();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const details = [channel.account_name, channel.account_number].filter(Boolean).join(" · ");

  const toggle = () =>
    save.mutate(
      {
        name: channel.name,
        type: channel.type,
        account_name: channel.account_name,
        account_number: channel.account_number,
        instructions: channel.instructions,
        is_active: !channel.is_active,
        sort_order: channel.sort_order,
      },
      {
        onSuccess: (r) =>
          toast({
            tone: "success",
            message: r.is_active ? `${r.name} is on.` : `${r.name} is off.`,
          }),
      },
    );

  return (
    <li className="app-card flex flex-col overflow-hidden">
      <div className="flex items-start gap-3.5 p-4 sm:p-5">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl border",
            channel.is_active
              ? "border-field/25 bg-field/10 text-success"
              : "border-line/15 bg-court-raised/40 text-line-dim",
          )}
        >
          <ChannelIcon type={channel.type} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-bold">{channel.name}</h2>
            <span
              className={cn(
                "inline-flex h-5 items-center rounded-full border px-2 text-2xs font-bold tracking-wide uppercase",
                channel.is_active
                  ? "border-field/40 bg-field/10 text-success"
                  : "border-line/20 bg-court-raised/40 text-line-dim",
              )}
            >
              {channel.is_active ? "Active" : "Off"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-line-dim">{channel.type_label}</p>
          {details && <p className="mt-2 truncate text-sm font-semibold font-condensed">{details}</p>}
          {channel.instructions && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-line-dim">{channel.instructions}</p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-line-dim">{activeCopy(channel)}</p>
        </div>
        {channel.qr_image_url && (
          <img
            src={channel.qr_image_url}
            alt={`${channel.name} QR code`}
            className="size-16 shrink-0 rounded-xl border border-line/10 bg-white object-contain p-1"
          />
        )}
      </div>

      {confirming ? (
        <div className="mt-auto border-t border-signal-red/20 bg-signal-red/5 px-4 py-3 sm:px-5">
          <p className="text-sm">
            Delete “{channel.name}” for good? It can no longer be used to record payments.
          </p>
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(channel.id, {
                  onSuccess: () => {
                    setConfirming(false);
                    toast({ tone: "success", message: `Deleted ${channel.name}.` });
                  },
                })
              }
            >
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-line/10 px-4 py-3 sm:px-5">
          <Button size="sm" onClick={onEdit}>
            <Pencil className="size-3.5" aria-hidden />
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={save.isPending}
            onClick={toggle}
            aria-label={channel.is_active ? `Turn off ${channel.name}` : `Turn on ${channel.name}`}
          >
            {channel.is_active ? (
              <Pause className="size-3.5" aria-hidden />
            ) : (
              <Play className="size-3.5" aria-hidden />
            )}
            {channel.is_active ? "Turn off" : "Turn on"}
          </Button>
          <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
            <Trash2 className="size-3.5" aria-hidden />
            Delete
          </Button>
        </div>
      )}
      {(save.error || remove.error) && (
        <p role="alert" className="border-t border-signal-red/20 px-4 py-2.5 text-sm text-signal-red sm:px-5">
          {(save.error ?? remove.error)?.message}
        </p>
      )}
    </li>
  );
}

function ChannelForm({
  channel,
  initialType,
  nextSortOrder,
  onDone,
}: {
  channel?: PlatformPaymentChannel;
  initialType?: ChannelType;
  nextSortOrder: number;
  onDone: () => void;
}) {
  const save = useSavePlatformPaymentChannel(channel?.id);
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [v, setV] = useState({
    type: (initialType ?? channel?.type ?? "gcash") as ChannelType,
    name: channel?.name ?? "",
    account_name: channel?.account_name ?? "",
    account_number: channel?.account_number ?? "",
    instructions: channel?.instructions ?? "",
    active: channel?.is_active ?? true,
  });

  const pickFile = (next: File | null) => {
    if (!next) {
      setFile(null);
      setPreview(null);
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(next.type)) {
      toast({ tone: "error", message: "Use a PNG, JPG or WebP image." });
      return;
    }
    if (next.size > 5_000_000) {
      toast({ tone: "error", message: "That image is over 5 MB." });
      return;
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
  };

  const err = save.error instanceof ApiError ? save.error : null;
  const qr = preview ?? channel?.qr_image_url ?? null;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const input: PlatformPaymentChannelInput = {
          name: v.name.trim() || labelFor(v.type),
          type: v.type,
          account_name: v.type === "cash" ? null : v.account_name.trim() || null,
          account_number: v.type === "cash" ? null : v.account_number.trim() || null,
          instructions: v.instructions.trim() || null,
          is_active: v.active,
          sort_order: channel?.sort_order ?? nextSortOrder,
          qr_image: file,
        };
        save.mutate(input, {
          onSuccess: (r) => {
            toast({ tone: "success", message: channel ? `Saved ${r.name}.` : `Added ${r.name}.` });
            onDone();
          },
        });
      }}
    >
      <div>
        <Segmented<ChannelType>
          label="Channel"
          value={v.type}
          onChange={(type) => setV((cur) => ({ ...cur, type }))}
          options={channels.map((c) => ({ value: c.value, label: c.label }))}
        />
        <p className="mt-1.5 text-xs text-line-dim">{channels.find((c) => c.value === v.type)?.hint}</p>
      </div>

      <Field label="Name owners see" error={err?.field("name")}>
        {(p) => (
          <Input
            {...p}
            placeholder={labelFor(v.type)}
            value={v.name}
            onChange={(e) => setV({ ...v, name: e.target.value })}
          />
        )}
      </Field>

      {v.type !== "cash" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account name" error={err?.field("account_name")}>
            {(p) => (
              <Input
                {...p}
                placeholder="Account name"
                value={v.account_name}
                onChange={(e) => setV({ ...v, account_name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Account number" error={err?.field("account_number")}>
            {(p) => (
              <Input
                {...p}
                className="font-condensed"
                placeholder="09xx xxx xxxx"
                value={v.account_number}
                onChange={(e) => setV({ ...v, account_number: e.target.value })}
              />
            )}
          </Field>
        </div>
      )}

      <Field
        label="Instructions (optional)"
        hint="Shown with the account details, for example when to send the receipt."
        error={err?.field("instructions")}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            maxLength={2000}
            value={v.instructions}
            onChange={(e) => setV({ ...v, instructions: e.target.value })}
          />
        )}
      </Field>

      {v.type !== "cash" && (
        <div data-guide="QR code (optional)">
          <p className="mb-2 text-sm font-medium text-line">QR code (optional)</p>
          <div className="flex items-center gap-4">
            <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line/12 bg-court-deep/40">
              {qr ? (
                <img src={qr} alt="" className="size-full bg-white object-contain p-1.5" />
              ) : (
                <QrCode className="size-6 text-line-dim" aria-hidden />
              )}
            </div>
            <div className="min-w-0">
              <label className="inline-flex h-10 cursor-pointer items-center rounded-full border border-line/20 px-4 text-sm font-semibold transition hover:border-line/35 hover:bg-court-raised/40">
                {qr ? "Replace QR" : "Upload QR"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <p className="mt-1.5 text-xs text-line-dim">PNG, JPG or WebP, up to 5 MB.</p>
            </div>
          </div>
          {err?.field("qr_image") && (
            <p className="mt-1.5 text-sm text-signal-red">{err.field("qr_image")}</p>
          )}
        </div>
      )}

      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-[var(--color-ball)]"
          checked={v.active}
          onChange={(e) => setV({ ...v, active: e.target.checked })}
        />
        Show this channel to owners
      </label>

      {err && !err.field("name") && !err.field("type") && (
        <p role="alert" className="text-sm text-signal-red">
          {err.message}
        </p>
      )}

      <Button type="submit" variant="primary" loading={save.isPending}>
        {channel ? "Save channel" : "Add channel"}
      </Button>
    </form>
  );
}
