import { useState } from "react";
import { ArrowRightLeft, Ban, Layers, Pencil } from "lucide-react";
import type { TournamentDetail, TournamentDivision, TournamentEntry } from "@courtflex/api";
import {
  ApiError,
  divisionRules,
  formatMoney,
  tournamentFormatLabels,
  useCancelDivision,
  useMoveEntry,
  useUpdateTournament,
} from "@courtflex/api";
import { Button, cn, Field, Select, Sheet, Textarea, useToast } from "@courtflex/ui";
import {
  capacityProblem,
  DivisionListFields,
  divisionDraft,
  divisionDraftOf,
  divisionInput,
  divisionsProblem,
  feeProblem,
  firstDivisionProblem,
  gameDraft,
  gameProblem,
  poolsProblem,
  type DivisionDraft,
} from "./TournamentDivisionFields";

const divisionStatus: Record<TournamentDivision["status"], string> = {
  registration: "Taking entries",
  in_progress: "Being played",
  completed: "Finished",
  cancelled: "Cancelled",
};

/** Which division the page is showing. Nothing for a tournament without them. */
export function DivisionPicker({
  tournament: t,
  value,
  onChange,
}: {
  tournament: TournamentDetail;
  value: string | null;
  onChange: (id: string) => void;
}) {
  const divisions = t.divisions ?? [];
  if (divisions.length === 0) return null;
  const shown = divisions.find((d) => d.id === value);
  return (
    <section aria-label="Divisions" className="app-panel p-3 sm:p-4">
      <div role="group" aria-label="Choose a division" className="flex flex-wrap gap-2">
        {divisions.map((d) => (
          <button
            key={d.id}
            type="button"
            aria-pressed={d.id === value}
            onClick={() => onChange(d.id)}
            className={cn(
              "inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors",
              d.id === value
                ? "border-ball/55 bg-ball/10 text-accent"
                : "border-line/15 text-line-dim hover:border-line/30 hover:text-line",
              d.status === "cancelled" && "line-through",
            )}
          >
            <span className="truncate">{d.name}</span>
            <span className="text-xs font-condensed tabular-nums">
              {d.entries_count}/{d.capacity}
            </span>
          </button>
        ))}
      </div>
      {shown && (
        <p className="mt-3 px-1 text-xs leading-relaxed text-line-dim">
          <span className="font-semibold text-line">{divisionStatus[shown.status]}</span>
          {" · "}
          {shown.match_type === "doubles" ? "Doubles" : "Singles"} · {tournamentFormatLabels[shown.format]} ·{" "}
          {divisionRules(shown)} ·{" "}
          {Number(shown.entry_fee) > 0 ? `${formatMoney(shown.entry_fee)} entry` : "Free"}
          {shown.champion && (
            <>
              {" · "}
              <span className="font-semibold text-accent">Champion: {shown.champion.name}</span>
            </>
          )}
          {shown.cancel_reason && <> · {shown.cancel_reason}</>}
        </p>
      )}
    </section>
  );
}

/** The division a player enters, with why they can't enter the others. */
export function DivisionChoice({
  divisions,
  value,
  onChange,
}: {
  divisions: TournamentDivision[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">Division</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {divisions
          .filter((d) => d.status !== "cancelled")
          .map((d) => (
            <label
              key={d.id}
              className={cn(
                "flex min-w-0 flex-col rounded-xl border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                d.id === value ? "border-ball bg-ball/8" : "border-line/15",
                d.can_register ? "cursor-pointer hover:border-line/30" : "cursor-not-allowed",
              )}
            >
              <input
                type="radio"
                name="division"
                className="sr-only"
                disabled={!d.can_register}
                checked={d.id === value}
                onChange={() => onChange(d.id)}
              />
              <span className="flex items-baseline justify-between gap-2 text-sm font-semibold">
                <span className="min-w-0 [overflow-wrap:anywhere]">{d.name}</span>
                <span className="shrink-0">
                  {Number(d.entry_fee) > 0 ? formatMoney(d.entry_fee) : "Free"}
                </span>
              </span>
              <span className="mt-0.5 text-xs leading-relaxed text-line-dim">
                {d.match_type === "doubles" ? "Doubles" : "Singles"} · {divisionRules(d)} ·{" "}
                {Math.max(d.capacity - d.entries_count, 0)} places left
              </span>
              {d.register_note && <span className="mt-1.5 text-xs font-medium">{d.register_note}</span>}
            </label>
          ))}
      </div>
    </fieldset>
  );
}

/** Editing divisions, moving entries between them and calling one off, before the draw. */
export function TournamentDivisionsPanel({ tournament: t }: { tournament: TournamentDetail }) {
  const [sheet, setSheet] = useState<"edit" | "move" | null>(null);
  const [cancelling, setCancelling] = useState<TournamentDivision | null>(null);
  if (t.status !== "registration" || !t.divisions) return null;
  const open = t.divisions.filter((d) => d.status !== "cancelled");
  // Players who entered without a division can't be sorted into new ones.
  if (open.length === 0 && t.entries.length > 0) return null;

  return (
    <section aria-labelledby="divisions-h" className="app-panel overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
          <Layers className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="divisions-h" className="text-base font-bold tracking-[-0.02em]">
            Divisions
          </h2>
          <p className="text-xs text-line-dim">Each has its own players, draw and champion</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {open.length > 1 && t.entries.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setSheet("move")}>
              <ArrowRightLeft className="size-4" aria-hidden />
              Move an entry
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSheet("edit")}>
            <Pencil className="size-4" aria-hidden />
            {open.length > 0 ? "Edit divisions" : "Add divisions"}
          </Button>
        </div>
      </header>
      {open.length === 0 ? (
        <p className="p-4 text-sm text-line-dim sm:p-5">
          Everyone plays in one draw. Add divisions to split players by level, rating or category.
        </p>
      ) : (
        <ul className="divide-y divide-line/8 px-4 sm:px-5">
          {open.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{d.name}</p>
                <p className="text-xs leading-relaxed text-line-dim">
                  {d.entries_count} of {d.capacity} entered · {tournamentFormatLabels[d.format]} ·{" "}
                  {divisionRules(d)}
                </p>
              </div>
              {open.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0 text-signal-red"
                  aria-label={`Cancel ${d.name}`}
                  onClick={() => setCancelling(d)}
                >
                  <Ban className="size-4" aria-hidden />
                  Cancel
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {sheet === "edit" && <EditDivisionsSheet t={t} onClose={() => setSheet(null)} />}
      {sheet === "move" && <MoveEntrySheet t={t} onClose={() => setSheet(null)} />}
      {cancelling && <CancelDivisionSheet t={t} division={cancelling} onClose={() => setCancelling(null)} />}
    </section>
  );
}

function EditDivisionsSheet({ t, onClose }: { t: TournamentDetail; onClose: () => void }) {
  const update = useUpdateTournament(t.id);
  const toast = useToast();
  const [divisions, setDivisions] = useState<DivisionDraft[]>(() => {
    const open = (t.divisions ?? []).filter((d) => d.status !== "cancelled");
    return open.length > 0
      ? open.map((d) => divisionDraftOf(d, t.game))
      : [
          divisionDraft({
            match_type: t.match_type,
            format: t.format,
            pools: String(t.pools ?? 2),
            capacity: String(t.capacity),
            fee: t.entry_fee,
          }),
        ];
  });
  const err = update.error instanceof ApiError ? update.error : null;
  const problem =
    divisionsProblem(divisions) ??
    firstDivisionProblem(
      divisions,
      (d) =>
        capacityProblem(d.capacity) ??
        poolsProblem(d.format, d.pools, d.capacity) ??
        feeProblem(d.fee) ??
        (d.game ? gameProblem(d.game) : null),
    );
  // A refusal about one field shows there. Anything else shows below the list.
  const general =
    err?.field("divisions") ??
    (err && !Object.keys(err.errors).some((f) => f.startsWith("divisions.")) ? err.message : null) ??
    (update.error && !err ? update.error.message : null);

  return (
    <Sheet
      open
      onClose={onClose}
      wide
      title="Divisions"
      description="You can change these until the draw is made."
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Close</Button>
          <Button
            variant="primary"
            disabled={!!problem}
            loading={update.isPending}
            onClick={() =>
              update.mutate(
                { divisions: divisions.map(divisionInput) },
                {
                  onSuccess: () => {
                    toast({ tone: "success", message: "Divisions saved." });
                    onClose();
                  },
                },
              )
            }
          >
            Save divisions
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <DivisionListFields
          id="edit-divisions"
          divisions={divisions}
          parts={["who", "format", "scoring", "fee"]}
          game={gameDraft(t.game)}
          error={(field) => err?.field(field)}
          onChange={setDivisions}
        />
        {problem && <p className="text-sm text-line-dim">{problem}</p>}
        {general && (
          <p role="alert" className="text-sm text-signal-red">
            {general}
          </p>
        )}
      </div>
    </Sheet>
  );
}

function CancelDivisionSheet({
  t,
  division,
  onClose,
}: {
  t: TournamentDetail;
  division: TournamentDivision;
  onClose: () => void;
}) {
  const cancel = useCancelDivision(t.id);
  const toast = useToast();
  const [reason, setReason] = useState("");
  const err = cancel.error instanceof ApiError ? cancel.error : null;
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Cancel ${division.name}?`}
      description={
        division.entries_count > 0
          ? `Its ${division.entries_count} ${division.entries_count === 1 ? "entry is" : "entries are"} withdrawn and told why. Payments stay on record so you can refund them.`
          : "The other divisions go on."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Keep it</Button>
          <Button
            variant="danger"
            loading={cancel.isPending}
            onClick={() =>
              cancel.mutate(
                { divisionId: division.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast({ tone: "success", message: `${division.name} was cancelled.` });
                    onClose();
                  },
                },
              )
            }
          >
            Cancel division
          </Button>
        </div>
      }
    >
      <Field
        label="Reason"
        hint="At least 10 characters. Everyone sees it."
        error={err ? (err.field("reason") ?? err.message) : cancel.error?.message}
      >
        {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
    </Sheet>
  );
}

function MoveEntrySheet({ t, onClose }: { t: TournamentDetail; onClose: () => void }) {
  const move = useMoveEntry(t.id);
  const toast = useToast();
  const divisions = (t.divisions ?? []).filter((d) => d.status !== "cancelled");
  const [entryId, setEntryId] = useState("");
  const [divisionId, setDivisionId] = useState("");
  const entry = t.entries.find((e) => e.id === entryId);
  const err = move.error instanceof ApiError ? move.error : null;
  const ineligible = err?.field("division_id");
  const label = (e: TournamentEntry) =>
    // Entry names are first names, which two players can share.
    `${e.players.map((p) => p.name).join(" & ") || e.name} (${divisions.find((d) => d.id === e.division_id)?.name ?? "no division"})`;
  const save = (allowIneligible: boolean) =>
    move.mutate(
      { entryId, divisionId, allowIneligible },
      {
        onSuccess: () => {
          toast({ tone: "success", message: `${entry?.name ?? "The entry"} was moved and told.` });
          onClose();
        },
      },
    );

  return (
    <Sheet
      open
      onClose={onClose}
      title="Move an entry"
      description="The player is told. Their payment stays as it is, so both divisions must cost the same."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>Close</Button>
          {ineligible && (
            <Button loading={move.isPending} onClick={() => save(true)}>
              Move anyway
            </Button>
          )}
          <Button
            variant="primary"
            disabled={!entryId || !divisionId}
            loading={move.isPending}
            onClick={() => save(false)}
          >
            Move entry
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Entry">
          {(p) => (
            <Select
              {...p}
              value={entryId}
              onChange={(e) => {
                move.reset();
                setEntryId(e.target.value);
                setDivisionId("");
              }}
            >
              <option value="">Choose an entry</option>
              {t.entries.map((e) => (
                <option key={e.id} value={e.id}>
                  {label(e)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Move to">
          {(p) => (
            <Select
              {...p}
              value={divisionId}
              disabled={!entry}
              onChange={(e) => {
                move.reset();
                setDivisionId(e.target.value);
              }}
            >
              <option value="">Choose a division</option>
              {divisions
                .filter((d) => d.id !== entry?.division_id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </Select>
          )}
        </Field>
        {move.error && (
          <p role="alert" className="text-sm text-signal-red">
            {ineligible
              ? `${ineligible} You can move them anyway, and that is recorded.`
              : move.error.message}
          </p>
        )}
      </div>
    </Sheet>
  );
}
