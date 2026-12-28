import { useState, type ReactNode } from "react";
import type { ParticipantAction, SessionDetail, SessionParticipant, SkillLevel } from "@courtflex/api";
import {
  ApiError,
  useAddGuest,
  usePlayerDirectory,
  useRegistrationStep,
  useSessionPaymentDecision,
} from "@courtflex/api";
import { Button, Field, Input, Select, Sheet, Textarea, useOnline, useToast } from "@courtflex/ui";
import { attendanceLabels, eventPaymentLabels, pesos, registrationLabels, skillLabels } from "./labels";

const levels = (Object.keys(skillLabels) as SkillLevel[]).filter((level) => level !== "all");

interface SheetProps {
  session: SessionDetail;
  participant: SessionParticipant | null;
  onClose: () => void;
}

const fieldError = (error: unknown, name: string) =>
  error instanceof ApiError ? error.field(name) : undefined;

function LevelSelect({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  return (
    <Field label="Skill level (optional)" hint="Used to pick a group and fair matches." error={error}>
      {(p) => (
        <Select {...p} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Not sure</option>
          {levels.map((level) => (
            <option key={level} value={level}>
              {skillLabels[level]}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/** Everything about one player in this session, and what the host can still do. */
export function PlayerDetailsSheet({
  session,
  participant: p,
  canRefund,
  busy,
  lineLength,
  onClose,
  onAction,
  onMove,
  onOpen,
}: SheetProps & {
  canRefund: boolean;
  busy: boolean;
  lineLength: number;
  onAction: (p: SessionParticipant, action: ParticipantAction, done: string) => void;
  onMove: (p: SessionParticipant, position: number) => void;
  onOpen: (kind: "group" | "replace" | "remove" | "refund", p: SessionParticipant) => void;
}) {
  const online = useOnline();
  const open = session.status === "published" || session.status === "live";
  const groups = session.skill_groups?.groups ?? [];
  const seated = p?.status === "registered" || p?.status === "checked_in";
  const declared = p?.declared_level as SkillLevel | null | undefined;
  const facts: Array<[string, ReactNode]> = p
    ? [
        ["Registration", p.registration_status ? registrationLabels[p.registration_status] : null],
        ["Payment", p.payment_status ? eventPaymentLabels[p.payment_status] : null],
        ["Attendance", p.attendance_status ? attendanceLabels[p.attendance_status] : null],
        ["Level they chose", declared ? (skillLabels[declared] ?? declared) : "Not set"],
        ["Level you set", p.event_level ? skillLabels[p.event_level] : null],
        ["CourtFlex rating", p.rating != null ? p.rating.toFixed(2) : "No results yet"],
        ["DUPR ID (not checked)", p.dupr_id || null],
        ["Group", groups.length > 0 ? (groups.find((g) => g.id === p.group_id)?.name ?? "None yet") : null],
        ["Court", p.court_name],
        [
          "Fee",
          Number(p.fee_due) > 0
            ? `${pesos(p.fee_due)}, ${Number(p.fee_paid) > 0 ? `${pesos(p.fee_paid)} paid` : "nothing paid yet"}`
            : "No fee",
        ],
        ["Brought by", p.invited_by],
        ["Plays instead of", p.substitute_for],
        ["Reason", p.decision_reason],
      ]
    : [];

  return (
    <Sheet open={p !== null} onClose={onClose} title={p?.player.name ?? "Player"} description={session.title}>
      {p && (
        <div className="flex flex-col gap-5">
          <dl className="divide-y divide-line/10 rounded-2xl border border-line/15 bg-court-deep/40 px-4 text-sm">
            {facts
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-line-dim">{label}</dt>
                  <dd className="min-w-0 text-right font-semibold break-words">{value}</dd>
                </div>
              ))}
          </dl>

          {p.status === "waitlisted" && open && session.join_rules && p.waitlist_position && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-sm font-semibold">
                Number {p.waitlist_position} of {lineLength} in line
              </span>
              <Button
                size="sm"
                disabled={!online || busy || p.waitlist_position <= 1}
                onClick={() => onMove(p, p.waitlist_position! - 1)}
              >
                Move up
              </Button>
              <Button
                size="sm"
                disabled={!online || busy || p.waitlist_position >= lineLength}
                onClick={() => onMove(p, p.waitlist_position! + 1)}
              >
                Move down
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {groups.length > 0 && open && seated && (
              <Button disabled={!online || p.queue_state === "playing"} onClick={() => onOpen("group", p)}>
                Change group
              </Button>
            )}
            {open && seated && session.join_rules && (
              <Button disabled={!online || p.queue_state === "playing"} onClick={() => onOpen("replace", p)}>
                Replace player
              </Button>
            )}
            {p.status === "checked_in" && p.queue_state !== "playing" && (
              <Button
                disabled={!online || busy}
                onClick={() => onAction(p, "undo-check-in", `Check-in undone for ${p.player.name}.`)}
              >
                Undo check-in
              </Button>
            )}
            {p.status === "registered" && open && new Date(session.starts_at) <= new Date() && (
              <Button
                disabled={!online || busy}
                onClick={() => onAction(p, "no-show", `${p.player.name} marked no-show.`)}
              >
                Mark no-show
              </Button>
            )}
            {canRefund && Number(p.fee_paid) > 0 && (p.status === "cancelled" || p.status === "no_show") && (
              <Button disabled={!online} onClick={() => onOpen("refund", p)}>
                Record refund
              </Button>
            )}
            {(p.status === "registered" || p.status === "waitlisted") && open && (
              <Button variant="danger" disabled={!online || busy} onClick={() => onOpen("remove", p)}>
                Remove
              </Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** Confirm or turn down a payment. The player reads the reason and can send a new receipt. */
export function PaymentAnswerSheet({
  session,
  participant: p,
  decision,
  onClose,
}: SheetProps & { decision: "confirm" | "reject" }) {
  const decide = useSessionPaymentDecision(session.id);
  const toast = useToast();
  const [reason, setReason] = useState("");
  const confirming = decision === "confirm";
  const close = () => {
    decide.reset();
    setReason("");
    onClose();
  };
  return (
    <Sheet
      open={p !== null}
      onClose={close}
      title={confirming ? "Confirm this payment?" : "Turn down this payment?"}
    >
      {p && (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            decide.mutate(
              { participantId: p.id, decision, reason: confirming ? undefined : reason.trim() || undefined },
              {
                onSuccess: () => {
                  toast({
                    tone: "success",
                    message: confirming
                      ? `${p.player.name}'s payment is confirmed.`
                      : `${p.player.name}'s payment was turned down.`,
                  });
                  close();
                },
              },
            );
          }}
        >
          <p className="text-line-dim">
            {confirming
              ? `Check that ${pesos(Number(p.fee_due))} from ${p.player.name} reached your account first. The fee is marked paid.`
              : `The payment from ${p.player.name} is marked as not received. They can send a new receipt.`}
          </p>
          {!confirming && (
            <Field label="Reason (optional)" hint="The player sees this.">
              {(f) => (
                <Textarea
                  {...f}
                  rows={2}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="The amount doesn't match"
                />
              )}
            </Field>
          )}
          {decide.error && (
            <p role="alert" className="text-sm text-signal-red">
              {decide.error.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Go back</Button>
            <Button type="submit" variant={confirming ? "primary" : "danger"} loading={decide.isPending}>
              {confirming ? "Confirm payment" : "Turn down payment"}
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

export function DeclineSheet({ session, participant: p, onClose }: SheetProps) {
  const step = useRegistrationStep(session.id);
  const toast = useToast();
  const [reason, setReason] = useState("");
  const close = () => {
    step.reset();
    setReason("");
    onClose();
  };
  return (
    <Sheet open={p !== null} onClose={close} title={`Decline ${p?.player.name ?? "this player"}?`}>
      {p && (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            step.mutate(
              { participantId: p.id, step: "decline", reason: reason.trim() || undefined },
              {
                onSuccess: () => {
                  toast({ tone: "success", message: `${p.player.name}'s request was declined.` });
                  close();
                },
              },
            );
          }}
        >
          <p className="text-line-dim">
            They're told, and can't ask again for this session. You can still approve them later.
          </p>
          <Field
            label="Reason (optional)"
            hint="The player sees this."
            error={fieldError(step.error, "reason")}
          >
            {(f) => (
              <Textarea
                {...f}
                rows={2}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="This one is for club members"
              />
            )}
          </Field>
          {step.error && !fieldError(step.error, "reason") && (
            <p role="alert" className="text-sm text-signal-red">
              {step.error.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Go back</Button>
            <Button type="submit" variant="danger" loading={step.isPending}>
              Decline request
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

/** Someone else takes the spot: a CourtFlex player, or a guest by name. */
export function ReplaceSheet({ session, participant: p, onClose }: SheetProps) {
  const step = useRegistrationStep(session.id);
  const toast = useToast();
  const online = useOnline();
  const [query, setQuery] = useState("");
  const [guest, setGuest] = useState("");
  const [level, setLevel] = useState("");
  const players = usePlayerDirectory(query);
  const taken = new Set(
    session.participants
      .filter((row) => ["registered", "checked_in", "completed", "no_show"].includes(row.status))
      .map((row) => row.player.id),
  );
  const close = () => {
    step.reset();
    setQuery("");
    setGuest("");
    setLevel("");
    onClose();
  };
  const submit = (who: { player_id: string } | { guest_name: string; level?: string }, name: string) =>
    step.mutate(
      { participantId: p!.id, step: "replace", ...who },
      {
        onSuccess: () => {
          toast({ tone: "success", message: `${name} now plays instead of ${p!.player.name}.` });
          close();
        },
      },
    );
  return (
    <Sheet
      open={p !== null}
      onClose={close}
      title={`Replace ${p?.player.name ?? "player"}`}
      description="The new player keeps the same group and partner, and pays their own fee."
    >
      {p && (
        <div className="flex flex-col gap-5">
          {Number(p.fee_paid) > 0 && (
            <p className="rounded-2xl border border-signal-amber/30 bg-signal-amber/6 p-3 text-sm">
              {p.player.name} paid {pesos(p.fee_paid)}. Give it back yourself if you agreed to, then record
              the refund on the Cancelled tab.
            </p>
          )}
          <Field label="Player's name or email" error={fieldError(step.error, "player_id")}>
            {(f) => (
              <Input
                {...f}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="At least 2 letters"
              />
            )}
          </Field>
          {(players.data?.length ?? 0) > 0 && (
            <ul className="border-t court-line">
              {players.data!.map((player) => (
                <li
                  key={player.id}
                  className="flex items-center justify-between gap-3 border-b court-line py-2.5"
                >
                  <span className="min-w-0 truncate font-semibold">{player.name}</span>
                  {taken.has(player.id) ? (
                    <span className="text-sm text-line-dim">Has a spot</span>
                  ) : (
                    <Button
                      size="sm"
                      disabled={!online || step.isPending}
                      onClick={() => submit({ player_id: player.id }, player.name)}
                    >
                      Choose
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            noValidate
            className="flex flex-col gap-4 border-t border-line/10 pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (guest.trim()) submit({ guest_name: guest.trim(), level: level || undefined }, guest.trim());
            }}
          >
            <Field label="Or a guest without an account" error={fieldError(step.error, "guest_name")}>
              {(f) => (
                <Input
                  {...f}
                  maxLength={80}
                  value={guest}
                  onChange={(e) => setGuest(e.target.value)}
                  placeholder="Guest's name"
                />
              )}
            </Field>
            {guest.trim() && (
              <LevelSelect value={level} onChange={setLevel} error={fieldError(step.error, "level")} />
            )}
            <Button type="submit" disabled={!online || !guest.trim()} loading={step.isPending}>
              Use this guest
            </Button>
          </form>
          {step.error && !(step.error instanceof ApiError && step.error.errors) && (
            <p role="alert" className="text-sm text-signal-red">
              {step.error.message}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** Adds someone without an account, for the host or for a player who brings a guest. */
export function AddGuestSheet({
  session,
  open,
  onClose,
  description = "Someone without a CourtFlex account. They take a spot like anyone else, and their matches don't count toward rankings.",
}: {
  session: SessionDetail;
  open: boolean;
  onClose: () => void;
  description?: string;
}) {
  const add = useAddGuest(session.id);
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const close = () => {
    add.reset();
    setName("");
    setLevel("");
    onClose();
  };
  const known = ["name", "level"].some((f) => fieldError(add.error, f));
  return (
    <Sheet open={open} onClose={close} title="Add a guest" description={description}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(
            { name: name.trim(), level: level || undefined },
            {
              onSuccess: () => {
                toast({ tone: "success", message: `${name.trim()} was added.` });
                close();
              },
            },
          );
        }}
      >
        <Field label="Guest's name" error={fieldError(add.error, "name")}>
          {(p) => (
            <Input
              {...p}
              maxLength={80}
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <LevelSelect value={level} onChange={setLevel} error={fieldError(add.error, "level")} />
        {add.error && !known && (
          <p role="alert" className="text-sm text-signal-red">
            {add.error.message}
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={add.isPending}
          disabled={!online || name.trim().length < 2}
        >
          Add guest
        </Button>
      </form>
    </Sheet>
  );
}
