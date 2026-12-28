import { useState } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import type { TournamentDetail } from "@courtflex/api";
import { ApiError, useCancelTournament, useDeleteTournament, useUpdateTournament } from "@courtflex/api";
import { Button, cn, Field, Input, Sheet, Textarea, useToast } from "@courtflex/ui";
import { EventPlaceFields, eventPlaceDraft, eventPlaceInput, eventPlaceMissing } from "./EventPlaceFields";
import { fromLocal, toLocalInput, zoneLabel } from "./wall-time";

/**
 * The organizer's controls on a tournament page: edit the details before the
 * draw, delete it, or cancel it. Rendered only when the viewer runs it.
 */
export function TournamentOrganizerActions({
  tournament: t,
  timeZone,
  onDeleted,
  className,
}: {
  tournament: TournamentDetail;
  timeZone: string;
  onDeleted: () => void;
  className?: string;
}) {
  const update = useUpdateTournament(t.id);
  const remove = useDeleteTournament(t.id);
  const cancel = useCancelTournament(t.id);
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [name, setName] = useState(t.name);
  const [description, setDescription] = useState(t.description);
  const [startsAt, setStartsAt] = useState(() => toLocalInput(t.starts_at, timeZone));
  const [closesAt, setClosesAt] = useState(() => toLocalInput(t.registration_closes_at, timeZone));
  const [capacity, setCapacity] = useState(String(t.capacity));
  const [fee, setFee] = useState(t.entry_fee);
  const [reason, setReason] = useState("");
  const [place, setPlace] = useState(() => eventPlaceDraft(t));
  // Moving to an outside place is the way out when a venue turns the courts down.
  const [elsewhere, setElsewhere] = useState(!!t.venue.external);
  const hasDivisions = !!t.divisions?.length;
  const canMoveOut = t.host.type !== "venue";
  const placeProblem = elsewhere ? eventPlaceMissing(place) : null;

  const updateErr = update.error instanceof ApiError ? update.error : null;
  const cancelErr = cancel.error instanceof ApiError ? cancel.error : null;
  const canChange = t.status === "registration";
  const canCancel = t.status === "registration" || t.status === "in_progress";

  if (!canChange && !canCancel) return null;

  const openEdit = () => {
    update.reset();
    setName(t.name);
    setDescription(t.description);
    setStartsAt(toLocalInput(t.starts_at, timeZone));
    setClosesAt(toLocalInput(t.registration_closes_at, timeZone));
    setCapacity(String(t.capacity));
    setFee(t.entry_fee);
    setPlace(eventPlaceDraft(t));
    setElsewhere(!!t.venue.external);
    setEditing(true);
  };

  const save = () => {
    update.mutate(
      {
        name: name.trim(),
        description: description.trim(),
        starts_at: fromLocal(startsAt, timeZone),
        registration_closes_at: fromLocal(closesAt, timeZone),
        // Divisions have a field and a fee of their own.
        ...(hasDivisions ? {} : { capacity: Number(capacity), entry_fee: fee || "0" }),
        ...(elsewhere ? eventPlaceInput(place) : {}),
      },
      {
        onSuccess: (saved) => {
          setEditing(false);
          toast({
            tone: "success",
            message:
              saved.court_request?.status === "pending"
                ? `Saved. ${saved.venue.name} has to approve the courts for the new time.`
                : "Tournament updated.",
          });
        },
      },
    );
  };

  const closeCancel = () => {
    cancel.reset();
    setCancelling(false);
    setReason("");
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {canChange && (
        <Button variant="ghost" size="sm" onClick={openEdit} disabled={update.isPending}>
          <Pencil className="size-4" aria-hidden />
          Edit
        </Button>
      )}
      {canChange && (
        <Button
          variant="ghost"
          size="sm"
          className="text-signal-red hover:bg-signal-red/10 hover:text-signal-red"
          onClick={() => {
            remove.reset();
            setDeleting(true);
          }}
          disabled={remove.isPending}
        >
          <Trash2 className="size-4" aria-hidden />
          Delete
        </Button>
      )}
      {canCancel && (
        <Button
          variant="ghost"
          size="sm"
          className="text-signal-red hover:bg-signal-red/10 hover:text-signal-red"
          onClick={() => setCancelling(true)}
          disabled={cancel.isPending}
        >
          <X className="size-4" aria-hidden />
          Cancel
        </Button>
      )}

      <Sheet
        open={editing}
        onClose={() => {
          update.reset();
          setEditing(false);
        }}
        title="Edit tournament"
        description={
          canMoveOut
            ? "Name, schedule, field size, fee and place."
            : "Name, schedule, field size and fee. The draw and courts stay as they are."
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => {
                update.reset();
                setEditing(false);
              }}
            >
              Keep it
            </Button>
            <Button variant="primary" loading={update.isPending} disabled={!!placeProblem} onClick={save}>
              Save changes
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          <Field label="Name" error={updateErr?.field("name")}>
            {(p) => <Input {...p} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="About it (optional)">
            {(p) => (
              <Textarea
                {...p}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" hint={`${zoneLabel(timeZone)} time.`} error={updateErr?.field("starts_at")}>
              {(p) => (
                <Input
                  {...p}
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              )}
            </Field>
            <Field label="Registration closes" error={updateErr?.field("registration_closes_at")}>
              {(p) => (
                <Input
                  {...p}
                  type="datetime-local"
                  value={closesAt}
                  onChange={(e) => setClosesAt(e.target.value)}
                />
              )}
            </Field>
          </div>
          {!hasDivisions && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t.match_type === "doubles" ? "Teams" : "Players"}
                hint={`At least ${t.entries_count}, up to 32.`}
                error={updateErr?.field("capacity")}
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))}
                  />
                )}
              </Field>
              <Field
                label="Entry fee (₱)"
                hint="Paid at the venue. 0 for free."
                error={updateErr?.field("entry_fee")}
              >
                {(p) => (
                  <Input {...p} inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
                )}
              </Field>
            </div>
          )}
          {canMoveOut && !t.venue.external && (
            <label
              htmlFor="play-elsewhere"
              className="flex items-start gap-3 rounded-xl border border-line/15 p-3 text-sm"
            >
              <input
                id="play-elsewhere"
                type="checkbox"
                className="mt-0.5 size-4 accent-ball"
                checked={elsewhere}
                onChange={(e) => setElsewhere(e.target.checked)}
              />
              <span>
                <span className="font-semibold">Play somewhere that isn&apos;t on CourtFlex</span>
                <span className="mt-0.5 block text-xs text-line-dim">
                  Leaves {t.venue.name}. You add the address and courts.
                </span>
              </span>
            </label>
          )}
          {elsewhere && (
            <EventPlaceFields
              value={place}
              onChange={setPlace}
              error={(field) => updateErr?.field(field) ?? undefined}
            />
          )}
          {placeProblem && <p className="text-sm text-line-dim">{placeProblem}</p>}
          {updateErr &&
            !Object.keys(updateErr.errors).some((key) => key.startsWith("external_")) &&
            !["name", "capacity", "entry_fee", "starts_at", "registration_closes_at"].some((key) =>
              updateErr.field(key),
            ) && (
              <p role="alert" className="text-sm text-signal-red">
                {updateErr.message}
              </p>
            )}
        </div>
      </Sheet>

      <Sheet
        open={deleting}
        onClose={() => {
          remove.reset();
          setDeleting(false);
        }}
        title="Delete this tournament?"
        description={t.name}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => {
                remove.reset();
                setDeleting(false);
              }}
            >
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => {
                    setDeleting(false);
                    toast({ tone: "success", message: "Tournament deleted." });
                    onDeleted();
                  },
                })
              }
            >
              Delete tournament
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-sm leading-relaxed">
          <p>
            This removes <strong>{t.name}</strong> and its {t.entries_count}{" "}
            {t.match_type === "doubles" ? "team entries" : "player entries"}. This cannot be undone.
          </p>
          <p className="rounded-xl border border-signal-amber/25 bg-signal-amber/8 p-3 text-line-dim">
            Deleting is only for a tournament that has not started. If play is underway, cancel it instead so
            completed results stay in everyone&apos;s history.
          </p>
          {remove.error && (
            <p role="alert" className="text-signal-red">
              {remove.error.message}
            </p>
          )}
        </div>
      </Sheet>

      <Sheet
        open={cancelling}
        onClose={closeCancel}
        title="Cancel this tournament?"
        description="Matches not played yet are voided. Finished ones stay in everyone's history and ratings."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={closeCancel}>Keep it</Button>
            <Button
              variant="danger"
              loading={cancel.isPending}
              onClick={() =>
                cancel.mutate(
                  { reason: reason.trim() },
                  {
                    onSuccess: () => {
                      closeCancel();
                      toast({ tone: "success", message: "Tournament cancelled." });
                    },
                  },
                )
              }
            >
              Cancel tournament
            </Button>
          </div>
        }
      >
        <Field
          label="Reason"
          hint="At least 10 characters. Everyone sees it."
          error={cancelErr?.field("reason")}
        >
          {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Sheet>
    </div>
  );
}
