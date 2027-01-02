import { useState, type ReactNode } from "react";
import { Building2, CalendarDays, FileText, Settings as SettingsIcon, Trophy } from "lucide-react";
import type { ClubUpdateInput } from "@courtflex/api";
import { useUpdateClub } from "@courtflex/api";
import {
  Button,
  cn,
  Field,
  Input,
  PageHeader,
  Segmented,
  Select,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { NotFoundPage } from "../clubs/NotFoundPage";
import { ImagePicker } from "@courtflex/features";
import { FormError, ReadOnlyNote, fieldError } from "../../shared/FormFeedback";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";
import { PaymentMethodsSection } from "./PaymentMethodsSection";

const fieldNames = [
  "name",
  "tagline",
  "description",
  "rules",
  "logo_url",
  "cover_url",
  "settings.open_play_cancellation_hours",
  "contact_phone",
  "contact_email",
  "address",
  "settings.default_slot_minutes",
  "settings.booking_window_days",
  "settings.player_cancellation_hours",
  "settings.cancellation_policy",
  "settings.payment_instructions",
];

/** The server stores the picture on its disk and keeps the link, up to 5 MB. */
const MAX_IMAGE_BYTES = 5_000_000;

export function SettingsPage() {
  const { club, can } = useClubContext();
  if (!can("updateClub")) return <NotFoundPage message="Only the venue owner can change venue settings." />;
  return <SettingsForm key={club.id} />;
}

function SettingsForm() {
  const { club } = useClubContext();
  const update = useUpdateClub(club.id);
  const toast = useToast();
  const online = useOnline();
  const [v, setV] = useState<ClubUpdateInput>({
    name: club.name,
    tagline: club.tagline,
    description: club.description,
    rules: club.rules,
    logo_url: club.logo_url,
    cover_url: club.cover_url,
    contact_phone: club.contact_phone,
    contact_email: club.contact_email,
    address: club.address,
    settings: { ...club.settings },
  });
  const set = <K extends keyof ClubUpdateInput>(key: K, value: ClubUpdateInput[K]) =>
    setV((x) => ({ ...x, [key]: value }));
  const setRule = <K extends keyof ClubUpdateInput["settings"]>(
    key: K,
    value: ClubUpdateInput["settings"][K],
  ) => setV((x) => ({ ...x, settings: { ...x.settings, [key]: value } }));
  const err = (f: string) => fieldError(update.error, f);
  const disabled = club.read_only;

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={SettingsIcon}>Venue profile</PortalEyebrow>}
        title="Settings"
        description={`What players see about ${club.name}, and the rules bookings follow.`}
      />
      <div className="mt-4 max-w-4xl">
        <ReadOnlyNote />
      </div>

      <form
        noValidate
        className="mt-7 flex max-w-4xl flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(v, { onSuccess: () => toast({ tone: "success", message: "Venue settings saved." }) });
        }}
      >
        <fieldset disabled={disabled} className="flex flex-col gap-5">
          <Section
            icon={Building2}
            title="Venue profile"
            note="Shown on your venue page and in court search results."
          >
            <Field label="Venue name" error={err("name")}>
              {(p) => <Input {...p} value={v.name} onChange={(e) => set("name", e.target.value)} />}
            </Field>
            <Field
              label="One line about the venue"
              hint="Shown on your directory card."
              error={err("tagline")}
            >
              {(p) => (
                <Input
                  {...p}
                  maxLength={90}
                  value={v.tagline}
                  onChange={(e) => set("tagline", e.target.value)}
                />
              )}
            </Field>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
              <ImagePicker
                label="Logo"
                hint="PNG, JPG or WebP up to 5 MB."
                value={v.logo_url}
                onChange={(x) => set("logo_url", x)}
                maxBytes={MAX_IMAGE_BYTES}
                disabled={disabled}
                error={err("logo_url")}
              />
              <ImagePicker
                label="Cover image"
                hint="Without one, your card shows a court drawing. PNG, JPG or WebP up to 5 MB."
                shape="wide"
                value={v.cover_url}
                onChange={(x) => set("cover_url", x)}
                maxBytes={MAX_IMAGE_BYTES}
                disabled={disabled}
                error={err("cover_url")}
              />
            </div>
            <Field
              label="Description"
              hint="One or two sentences: courts, parking, paddle rental."
              error={err("description")}
            >
              {(p) => (
                <Textarea {...p} value={v.description} onChange={(e) => set("description", e.target.value)} />
              )}
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Phone" error={err("contact_phone")}>
                {(p) => (
                  <Input
                    {...p}
                    type="tel"
                    value={v.contact_phone}
                    onChange={(e) => set("contact_phone", e.target.value)}
                  />
                )}
              </Field>
              <Field label="Email (optional)" error={err("contact_email")}>
                {(p) => (
                  <Input
                    {...p}
                    type="email"
                    value={v.contact_email}
                    onChange={(e) => set("contact_email", e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Field label="Street address" error={err("address")}>
              {(p) => <Input {...p} value={v.address} onChange={(e) => set("address", e.target.value)} />}
            </Field>
            <p className="text-sm text-line-dim">
              {[club.city, club.province].filter(Boolean).join(", ")}. The city and province decide which
              local rankings your matches count toward, so changing them needs a support request.
            </p>
          </Section>

          <Section icon={CalendarDays} title="Bookings">
            <Toggle
              label="Take walk-in bookings"
              description="Front desk can book players who show up without a reservation."
              checked={v.settings.allow_walk_ins}
              onChange={(c) => setRule("allow_walk_ins", c)}
            />
            <Toggle
              label="Take bookings in the app"
              description="Players can book your courts online. Off: your venue is still listed, marked not bookable yet."
              checked={v.settings.allow_online_booking}
              onChange={(c) => setRule("allow_online_booking", c)}
            />
            <Toggle
              label="Let people book without an account"
              description="Guests give their name, mobile and email, and confirm with a code sent to that email. They find their booking with its code and email."
              checked={v.settings.allow_guest_booking}
              disabled={!v.settings.allow_online_booking}
              onChange={(c) => setRule("allow_guest_booking", c)}
            />
            <Toggle
              label="Accept part payments"
              description="Staff can record less than the full balance, for example a deposit."
              checked={v.settings.allow_partial_payments}
              onChange={(c) => setRule("allow_partial_payments", c)}
            />
            <Segmented
              label="Booking length step"
              value={String(v.settings.default_slot_minutes) as "30" | "60" | "90"}
              onChange={(m) => setRule("default_slot_minutes", Number(m))}
              options={[
                { value: "30", label: "30 min" },
                { value: "60", label: "1 hour" },
                { value: "90", label: "1.5 hours" },
              ]}
            />
            <Field label="Players can book up to" error={err("settings.booking_window_days")}>
              {(p) => (
                <Select
                  {...p}
                  value={v.settings.booking_window_days}
                  onChange={(e) => setRule("booking_window_days", Number(e.target.value))}
                  className="sm:w-60"
                >
                  {[3, 7, 14, 30, 60].map((d) => (
                    <option key={d} value={d}>
                      {d} days ahead
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field
              label="Players can cancel a booking in the app up to"
              hint="After that, the app asks them to call you."
              error={err("settings.player_cancellation_hours")}
            >
              {(p) => (
                <Select
                  {...p}
                  value={v.settings.player_cancellation_hours}
                  onChange={(e) => setRule("player_cancellation_hours", Number(e.target.value))}
                  className="sm:w-60"
                >
                  {[0, 2, 6, 12, 24, 48, 72].map((h) => (
                    <option key={h} value={h}>
                      {h === 0 ? "Until it starts" : `${h} hours before`}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field
              label="Cancellation policy"
              hint="Players see this before they book and when they cancel. Say what happens after the deadline."
              error={err("settings.cancellation_policy")}
            >
              {(p) => (
                <Textarea
                  {...p}
                  value={v.settings.cancellation_policy}
                  onChange={(e) => setRule("cancellation_policy", e.target.value)}
                />
              )}
            </Field>
            <Field
              label="Payment notes"
              hint="Extra notes on every booking confirmation, for example where the desk is or who to look for."
              error={err("settings.payment_instructions")}
            >
              {(p) => (
                <Textarea
                  {...p}
                  value={v.settings.payment_instructions}
                  onChange={(e) => setRule("payment_instructions", e.target.value)}
                />
              )}
            </Field>
          </Section>

          <Section icon={FileText} title="Venue rules">
            <Field label="Venue rules" hint="Shown on your venue page." error={err("rules")}>
              {(p) => <Textarea {...p} value={v.rules} onChange={(e) => set("rules", e.target.value)} />}
            </Field>
          </Section>

          <Section icon={Trophy} title="Open play">
            <Field
              label="Players can cancel a registration up to"
              hint="After that, they need to message the host."
              error={err("settings.open_play_cancellation_hours")}
            >
              {(p) => (
                <Select
                  {...p}
                  value={v.settings.open_play_cancellation_hours}
                  onChange={(e) => setRule("open_play_cancellation_hours", Number(e.target.value))}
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
            <Toggle
              label="Players can host open play"
              description="Players create sessions and reserve a court here. Your rates and hours still apply."
              checked={v.settings.allow_player_open_play}
              onChange={(c) => setRule("allow_player_open_play", c)}
            />
            <Toggle
              label="Approve sessions before they're public"
              description="New player sessions wait for staff approval before others can join."
              checked={v.settings.require_open_play_approval && v.settings.allow_player_open_play}
              disabled={!v.settings.allow_player_open_play}
              onChange={(c) => setRule("require_open_play_approval", c)}
            />
          </Section>
        </fieldset>

        <FormError error={update.error} fields={fieldNames} />
        {!disabled && (
          <div className="sticky bottom-24 z-10 rounded-2xl border border-line/15 bg-court-deep/90 p-3 shadow-[var(--shadow-float)] backdrop-blur-xl md:bottom-4">
            <div className="flex items-center justify-between gap-4">
              <p className="hidden text-sm text-line-dim sm:block">
                Changes go live on your public venue page right away.
              </p>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={update.isPending}
                disabled={!online}
                className="w-full sm:w-auto"
              >
                Save settings
              </Button>
            </div>
          </div>
        )}
      </form>

      <div className="mt-8 max-w-4xl">
        <PaymentMethodsSection />
      </div>
    </PortalPage>
  );
}

function Section({
  title,
  note,
  icon: Icon,
  children,
}: {
  title: string;
  note?: string;
  icon: typeof Building2;
  children: ReactNode;
}) {
  return (
    <section className="app-panel overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line/10 px-5 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-[-0.02em]">{title}</h2>
          {note && <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">{note}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-5 p-5 sm:p-6">{children}</div>
    </section>
  );
}

/** A labelled on/off switch built on a checkbox, so it works with any form and screen reader. */
function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start justify-between gap-6",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-line-dim">{description}</span>
      </span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={cn(
            "h-6 w-11 rounded-full border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ball",
            checked ? "border-ball bg-ball" : "border-line-faint bg-court-deep",
          )}
        />
        <span
          aria-hidden
          className={cn(
            "absolute top-1 left-1 size-4 rounded-full transition-transform",
            checked ? "translate-x-5 bg-court-deep" : "bg-line-dim",
          )}
        />
      </span>
    </label>
  );
}
