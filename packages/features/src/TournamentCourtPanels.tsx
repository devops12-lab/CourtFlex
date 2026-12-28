import { useState } from "react";
import { LayoutGrid, Pencil } from "lucide-react";
import type { CourtRule, TournamentDetail, TournamentMatchView } from "@courtflex/api";
import { ApiError, useMoveTournamentMatch, useSaveCourtRules } from "@courtflex/api";
import { Button, Field, Select, Sheet, useToast } from "@courtflex/ui";
import {
  CourtRuleFields,
  courtRuleSummary,
  currentCourtRules,
  type CourtRuleContext,
} from "./CourtRuleFields";

function contextOf(t: TournamentDetail): CourtRuleContext {
  const divisions = (t.divisions ?? []).filter((d) => d.status !== "cancelled");
  return {
    courts: t.courts,
    divisions,
    formats: divisions.length > 0 ? divisions.map((d) => d.format) : [t.format],
  };
}

/** Which matches each court takes, before and during play. */
export function TournamentCourtRulesPanel({ tournament: t }: { tournament: TournamentDetail }) {
  const [editing, setEditing] = useState(false);
  if (!t.court_rules || t.courts.length < 2 || t.status === "completed" || t.status === "cancelled")
    return null;
  const context = contextOf(t);
  return (
    <section aria-labelledby="court-rules-h" className="app-panel overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
          <LayoutGrid className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="court-rules-h" className="text-base font-bold tracking-[-0.02em]">
            Court rules
          </h2>
          <p className="text-xs text-line-dim">Which matches each court takes</p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
          <Pencil className="size-4" aria-hidden />
          Edit court rules
        </Button>
      </header>
      <dl className="divide-y divide-line/8 px-4 text-sm sm:px-5">
        {t.courts.map((c) => (
          <div key={c.id} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="shrink-0 font-semibold">{c.name}</dt>
            <dd className="min-w-0 text-right text-line-dim">
              {courtRuleSummary(
                t.court_rules!.find((r) => r.court_id === c.id),
                context,
              )}
            </dd>
          </div>
        ))}
      </dl>
      {editing && <CourtRulesSheet t={t} context={context} onClose={() => setEditing(false)} />}
    </section>
  );
}

function CourtRulesSheet({
  t,
  context,
  onClose,
}: {
  t: TournamentDetail;
  context: CourtRuleContext;
  onClose: () => void;
}) {
  const save = useSaveCourtRules(t.id);
  const toast = useToast();
  const [rules, setRules] = useState<CourtRule[]>(t.court_rules ?? []);
  const error =
    save.error instanceof ApiError
      ? (save.error.field("court_rules") ?? save.error.message)
      : save.error?.message;
  return (
    <Sheet
      open
      onClose={onClose}
      wide
      title="Court rules"
      description={
        t.status === "in_progress"
          ? "Matches that haven't started move if their court no longer takes them."
          : "Used when the draw is made and for every later round."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Close</Button>
          <Button
            variant="primary"
            loading={save.isPending}
            onClick={() =>
              save.mutate(currentCourtRules(rules, context), {
                onSuccess: () => {
                  toast({ tone: "success", message: "Court rules saved." });
                  onClose();
                },
              })
            }
          >
            Save court rules
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <CourtRuleFields id="court-rules" context={context} rules={rules} onChange={setRules} />
        {error && (
          <p role="alert" className="text-sm text-signal-red">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** Plays one match on another court, until it starts. */
export function MatchCourtPicker({
  tournament: t,
  match: m,
}: {
  tournament: TournamentDetail;
  match: TournamentMatchView;
}) {
  const move = useMoveTournamentMatch(t.id);
  const toast = useToast();
  const [courtId, setCourtId] = useState(m.match?.court_id ?? "");
  if (!t.can_manage || !m.match || m.match.status !== "scheduled" || t.courts.length < 2) return null;
  // A match set up on this device has no place on the server yet.
  if (m.match.id.startsWith("tmp_") || m.match.court_id === undefined) return null;
  const refused = move.error instanceof ApiError ? move.error.field("court_id") : undefined;
  const save = (ignoreRules: boolean) =>
    move.mutate(
      { slotId: m.id, courtId, ignoreRules },
      { onSuccess: () => toast({ tone: "success", message: "The match has a new court." }) },
    );
  return (
    <div className="rounded-xl border border-line/12 bg-court-deep/20 p-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Play on" className="min-w-40 flex-1">
          {(p) => (
            <Select
              {...p}
              value={courtId}
              onChange={(e) => {
                move.reset();
                setCourtId(e.target.value);
              }}
            >
              {!m.match!.court_id && <option value="">Not assigned</option>}
              {t.courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button
          disabled={!courtId || courtId === m.match.court_id}
          loading={move.isPending}
          onClick={() => save(!!refused)}
        >
          {refused ? "Move anyway" : "Move"}
        </Button>
      </div>
      {move.error && (
        <p role="alert" className="mt-2 text-sm text-signal-red">
          {refused ?? move.error.message}
        </p>
      )}
    </div>
  );
}
