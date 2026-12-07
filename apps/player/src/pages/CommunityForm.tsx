import { useId, useState, type ReactNode } from "react";
import type { ClubProfile, CommunityInput, WalletAccount } from "@courtflex/api";
import { ApiError, useClubDirectory, useUploadCommunityMedia } from "@courtflex/api";
import { Button, Field, Input, SearchSelect, Segmented, Select, Textarea, useOnline } from "@courtflex/ui";
import { ImagePicker } from "@courtflex/features";
import { MapPin, ShieldCheck, UsersRound, Wallet, type LucideIcon } from "lucide-react";

const STARTER_WAIVER = `Membership agreement

1. Sportsmanship. Play fair, call your own lines honestly and respect other players, hosts and venue staff.
2. Court safety. Wear non-marking court shoes. Pickleball carries a risk of injury; you play at your own risk and stop if you feel unwell.
3. Venue rules. Follow the rules of each venue the club plays at, including their hours and fees.
4. Fees. Membership fees cover the period of your plan and aren't refunded once it starts.
5. Conduct. Admins can suspend members who break these rules, with a reason.`;

const emptyWallet: WalletAccount = { account_name: "", account_number: "", qr_url: null };

/** Which picture a picker holds. Both upload as files and save only the URL. */
type MediaKind = "logo" | "cover";

/** The server takes logos up to 5 MB and covers up to 10 MB. */
const MAX_LOGO_BYTES = 5_000_000;
const MAX_COVER_BYTES = 10_000_000;

/** A payment QR is small, and the server keeps it inline in the club row. */
const MAX_QR_BYTES = 500_000;

/** A blank club, or the values of an existing one, ready for the form. */
export function communityDraft(initial?: ClubProfile): CommunityInput {
  return {
    name: initial?.name ?? "",
    tagline: initial?.tagline ?? "",
    description: initial?.description ?? "",
    city: initial?.city ?? "",
    province: initial?.province ?? "Quezon",
    home_venue_id: initial?.home_venue?.id ?? null,
    contact_email: initial?.contact_email ?? "",
    contact_phone: initial?.contact_phone ?? "",
    rules: initial?.rules ?? "",
    join_policy: initial?.join_policy ?? "open",
    cancellation_hours: initial?.cancellation_hours ?? 6,
    logo_url: initial?.logo_url ?? null,
    cover_url: initial?.cover_url ?? null,
    waiver: initial?.waiver || STARTER_WAIVER,
    payment_options: initial?.payment_options ?? {
      in_person: true,
      gcash: null,
      maya: null,
      instructions: "",
    },
  };
}

/** The details of a community club, for starting one or editing it. */
export function CommunityForm({
  initial,
  pending,
  error,
  submitLabel,
  footerNote,
  step,
  formId,
  onChange,
  onSubmit,
}: {
  initial?: ClubProfile;
  pending: boolean;
  error: Error | null;
  submitLabel: string;
  /** Zero-based step to show, for a guided setup. Omit to show every section at once. */
  step?: number;
  /** Id for the form itself, so footer buttons outside it can submit it. */
  formId?: string;
  /** A short line beside the submit button, for example what is still missing. */
  footerNote?: ReactNode;
  /** Reports every edit, so a page can preview the club as it is being typed. */
  onChange?: (input: CommunityInput) => void;
  onSubmit: (input: CommunityInput) => void;
}) {
  const online = useOnline();
  const venues = useClubDirectory({ type: "venue" });
  const [v, setV] = useState<CommunityInput>(() => communityDraft(initial));
  const pay = v.payment_options;
  const set = <K extends keyof CommunityInput>(k: K, value: CommunityInput[K]) => {
    setV((x) => ({ ...x, [k]: value }));
    onChange?.({ ...v, [k]: value });
  };
  const setPay = (next: Partial<CommunityInput["payment_options"]>) =>
    set("payment_options", { ...v.payment_options, ...next });
  const err = (f: string) => (error instanceof ApiError ? error.field(f) : undefined);
  /** Guided setup shows one step at a time; the edit form shows everything. */
  const at = (index: number) => step === undefined || step === index;

  // Logo and cover travel as files; the club keeps only the uploaded URL.
  const logoUpload = useUploadCommunityMedia();
  const coverUpload = useUploadCommunityMedia();
  const [mediaProblem, setMediaProblem] = useState<Partial<Record<MediaKind, string>>>({});
  const [preview, setPreview] = useState<Partial<Record<MediaKind, string | null>>>({});
  const mediaUpload = (kind: MediaKind) => (kind === "logo" ? logoUpload : coverUpload);
  const setMediaUrl = (kind: MediaKind, url: string | null) =>
    kind === "logo" ? set("logo_url", url) : set("cover_url", url);

  /** Picked: show the file at once, then swap in the URL the server returns. */
  const pickMedia = (kind: MediaKind) => (file: File | null) => {
    if (file === null) return;
    const previous = kind === "logo" ? v.logo_url : v.cover_url;
    setMediaProblem((p) => ({ ...p, [kind]: undefined }));

    mediaUpload(kind).mutate(
      { kind, file },
      {
        onSuccess: ({ url }) => {
          setPreview((p) => ({ ...p, [kind]: url }));
          setMediaUrl(kind, url);
        },
        onError: (e) => {
          setPreview((p) => ({ ...p, [kind]: previous }));
          setMediaProblem((p) => ({
            ...p,
            [kind]: e instanceof ApiError ? (e.field("image") ?? e.message) : "The image didn't upload.",
          }));
        },
      },
    );
  };

  /** Remove clears both the preview and the stored URL; a pick only previews. */
  const showMedia = (kind: MediaKind) => (dataUrl: string | null) => {
    if (dataUrl !== null) return setPreview((p) => ({ ...p, [kind]: dataUrl }));
    setPreview((p) => ({ ...p, [kind]: null }));
    setMediaProblem((p) => ({ ...p, [kind]: undefined }));
    setMediaUrl(kind, null);
  };

  const uploadBusy = logoUpload.isPending || coverUpload.isPending;
  const mediaHint = (kind: MediaKind, rest: string) =>
    mediaUpload(kind).isPending ? "Uploading image…" : rest;

  return (
    <form
      id={formId}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        // Submitting mid-upload would save the club with the previous picture.
        if (uploadBusy) {
          setMediaProblem({ logo: "Wait for the image to finish uploading." });
          return;
        }
        onSubmit(v);
      }}
    >
      {at(0) && (
        <FormSection
          icon={UsersRound}
          flat={step !== undefined}
          title="The club"
          description="What players see first: your name, your look and one line about you."
        >
          <Field label="Club name" error={err("name")}>
            {(p) => (
              <Input
                {...p}
                value={v.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Tara Pikol Mauban"
                autoComplete="organization"
              />
            )}
          </Field>
          <Field
            label="One line about the club"
            hint={
              <span className="flex items-center justify-between gap-3">
                <span>Shown on your card in the directory.</span>
                <span className="shrink-0 text-xs font-condensed tabular-nums">{v.tagline.length}/90</span>
              </span>
            }
            error={err("tagline")}
          >
            {(p) => (
              <Input
                {...p}
                maxLength={90}
                value={v.tagline}
                onChange={(e) => set("tagline", e.target.value)}
                placeholder="Friendly rallies after work"
              />
            )}
          </Field>
          <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-start">
            <ImagePicker
              label="Logo"
              hint={mediaHint("logo", "PNG, JPG or WebP up to 5 MB.")}
              value={preview.logo ?? v.logo_url}
              onChange={showMedia("logo")}
              onFile={pickMedia("logo")}
              maxBytes={MAX_LOGO_BYTES}
              disabled={logoUpload.isPending}
              error={err("logo_url") ?? mediaProblem.logo}
            />
            <ImagePicker
              label="Cover image"
              hint={mediaHint(
                "cover",
                "Optional. Without one, your card shows a court drawing. Up to 10 MB.",
              )}
              shape="wide"
              value={preview.cover ?? v.cover_url}
              onChange={showMedia("cover")}
              onFile={pickMedia("cover")}
              maxBytes={MAX_COVER_BYTES}
              disabled={coverUpload.isPending}
              error={err("cover_url") ?? mediaProblem.cover}
            />
          </div>
          <Field label="About the club">
            {(p) => (
              <Textarea
                {...p}
                value={v.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Who you are, when you play, who's welcome."
              />
            )}
          </Field>
        </FormSection>
      )}

      {at(1) && (
        <FormSection
          icon={MapPin}
          flat={step !== undefined}
          title="Where you play"
          description="Your area and the venue you call home."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City or municipality" error={err("city")}>
              {(p) => (
                <Input
                  {...p}
                  value={v.city}
                  onChange={(e) => set("city", e.target.value)}
                  placeholder="Mauban"
                  autoComplete="address-level2"
                />
              )}
            </Field>
            <Field label="Province" error={err("province")}>
              {(p) => <Input {...p} value={v.province} onChange={(e) => set("province", e.target.value)} />}
            </Field>
          </div>
          <Field
            label="Usual venue (optional)"
            hint="Shown on your club card. You can host sessions at any venue that allows it."
            error={err("home_venue_id")}
          >
            {(p) => (
              <SearchSelect
                {...p}
                value={v.home_venue_id ?? ""}
                onChange={(value) => set("home_venue_id", value || null)}
                placeholder={venues.isPending ? "Loading venues…" : "No usual venue"}
                searchPlaceholder="Search venues…"
                emptyLabel="No venues match that search"
                clearLabel="No usual venue"
                disabled={venues.isPending}
                options={(venues.data ?? []).map((x) => ({ value: x.id, label: x.name, hint: x.city }))}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact phone (optional)">
              {(p) => (
                <Input
                  {...p}
                  type="tel"
                  value={v.contact_phone}
                  onChange={(e) => set("contact_phone", e.target.value)}
                  autoComplete="tel"
                />
              )}
            </Field>
            <Field label="Contact email (optional)" error={err("contact_email")}>
              {(p) => (
                <Input
                  {...p}
                  type="email"
                  value={v.contact_email}
                  onChange={(e) => set("contact_email", e.target.value)}
                  autoComplete="email"
                />
              )}
            </Field>
          </div>
        </FormSection>
      )}

      {at(2) && (
        <FormSection
          icon={ShieldCheck}
          flat={step !== undefined}
          title="House rules"
          description="How people join, and how late they can back out."
        >
          <Segmented
            label="How people join"
            value={v.join_policy}
            onChange={(x) => set("join_policy", x)}
            options={[
              { value: "open", label: "Anyone can join" },
              { value: "approval", label: "I approve each member" },
            ]}
          />
          <Field label="Players can cancel a session up to" error={err("cancellation_hours")}>
            {(p) => (
              <Select
                {...p}
                value={v.cancellation_hours}
                onChange={(e) => set("cancellation_hours", Number(e.target.value))}
                className="sm:w-60"
              >
                {[0, 1, 3, 6, 12, 24, 48].map((h) => (
                  <option key={h} value={h}>
                    {h === 0 ? "Until it starts" : `${h} ${h === 1 ? "hour" : "hours"} before`}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Club rules (optional)">
            {(p) => (
              <Textarea
                {...p}
                value={v.rules}
                onChange={(e) => set("rules", e.target.value)}
                placeholder="Paddle stack rotation. Call your own lines."
              />
            )}
          </Field>
        </FormSection>
      )}

      {at(3) && (
        <FormSection
          icon={Wallet}
          flat={step !== undefined}
          title="Joining and payments"
          description="The agreement members sign, and how they pay for plans."
        >
          <Field
            label="Membership agreement"
            hint="New members read this and sign it when they join. Edit the starter text to fit your club."
            error={err("waiver")}
          >
            {(p) => (
              <Textarea {...p} rows={10} value={v.waiver} onChange={(e) => set("waiver", e.target.value)} />
            )}
          </Field>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold">How members pay for paid plans</legend>
            {err("payment_options") && <p className="text-sm text-signal-red">{err("payment_options")}</p>}
            <Toggle
              checked={pay.in_person}
              onChange={(on) => setPay({ in_person: on })}
              title="In person"
              body="They pay an admin at a session, and the admin records it."
            />
            {(["gcash", "maya"] as const).map((key) => (
              <WalletFields
                key={key}
                label={key === "gcash" ? "GCash" : "Maya"}
                value={pay[key]}
                onChange={(w) => setPay({ [key]: w })}
                err={(f) => err(`${key}_${f}`)}
              />
            ))}
            <Field
              label="Payment notes (optional)"
              hint="Shown with your accounts, for example who to hand cash to."
              error={err("payment_instructions")}
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={2}
                  maxLength={300}
                  value={pay.instructions}
                  onChange={(e) => setPay({ instructions: e.target.value })}
                />
              )}
            </Field>
          </fieldset>
        </FormSection>
      )}

      {error && !(error instanceof ApiError && error.status === 422) && (
        <p role="alert" className="border-l-2 border-signal-red pl-3 text-sm">
          {error.message}
        </p>
      )}

      {/* Stays in reach on a phone: the one action that matters, above the dock. */}
      {step === undefined && (
        <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex flex-col gap-3 rounded-md border border-line/15 bg-court-deep/90 p-3 shadow-[var(--shadow-float)] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between lg:bottom-4">
          <p className="px-1 text-xs leading-relaxed text-line-dim">
            {footerNote ??
              (online ? "Your changes are saved when you submit." : "You're offline. Reconnect to submit.")}
          </p>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={pending}
            disabled={!online}
            className="max-sm:w-full"
          >
            {submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}

/** One card of the form: icon, title, a sentence, then the fields. */
function FormSection({
  icon: Icon,
  flat = false,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  /** Sits inside the guided setup's panel, so it drops the raised header and card shadow. */
  flat?: boolean;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={flat ? "rounded-2xl border border-line/10 bg-court-deep/25" : "app-card"}
    >
      <header
        className={
          flat
            ? "flex items-start gap-3 p-4 sm:p-5"
            : "flex items-start gap-3 rounded-t-md border-b border-line/10 bg-court-raised/15 px-5 py-4 sm:px-6"
        }
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
          <Icon className="size-[1.15rem]" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id={id} className="text-base font-bold tracking-[-0.02em] sm:text-lg">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">{description}</p>
        </div>
      </header>
      <div
        className={
          flat
            ? "flex flex-col gap-5 px-4 pb-4 sm:px-5 sm:pb-5"
            : "flex flex-col gap-5 px-5 py-5 sm:px-6 sm:py-6"
        }
      >
        {children}
      </div>
    </section>
  );
}

/** A checkbox drawn as a card, so the chosen payment methods read at a glance. */
function Toggle({
  checked,
  onChange,
  title,
  body,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  body: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-sm border border-line-faint/70 bg-court-deep/40 p-4 transition-colors hover:border-line-dim/40 has-[:checked]:border-ball/40 has-[:checked]:bg-ball/6">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-4 shrink-0 accent-[var(--color-ball)]"
      />
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-line-dim">{body}</span>
      </span>
    </label>
  );
}

/** One e-wallet: on or off, with the account members send money to. */
function WalletFields({
  label,
  value,
  onChange,
  err,
}: {
  label: string;
  value: WalletAccount | null;
  onChange: (w: WalletAccount | null) => void;
  err: (field: string) => string | undefined;
}) {
  return (
    <div className="rounded-sm border border-line-faint/70 bg-court-deep/40 p-4 transition-colors has-[:checked]:border-ball/40 has-[:checked]:bg-ball/6">
      <Toggle
        checked={!!value}
        onChange={(on) => onChange(on ? emptyWallet : null)}
        title={label}
        body="Members send money to this account and upload the receipt. An admin checks it before they're in."
      />
      {value && (
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <Field label={`${label} account name`} error={err("name")}>
            {(p) => (
              <Input
                {...p}
                value={value.account_name}
                onChange={(e) => onChange({ ...value, account_name: e.target.value })}
              />
            )}
          </Field>
          <Field label={`${label} number`} error={err("number")}>
            {(p) => (
              <Input
                {...p}
                type="tel"
                inputMode="numeric"
                placeholder="09171234567"
                className="font-condensed"
                value={value.account_number}
                onChange={(e) => onChange({ ...value, account_number: e.target.value })}
              />
            )}
          </Field>
          <ImagePicker
            label="QR code (optional)"
            hint="PNG, JPG or WebP up to 500 KB."
            value={value.qr_url}
            onChange={(x) => onChange({ ...value, qr_url: x })}
            maxBytes={MAX_QR_BYTES}
            error={err("qr")}
          />
        </div>
      )}
    </div>
  );
}
