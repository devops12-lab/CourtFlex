import { useState } from "react";
import { CalendarClock, Shuffle } from "lucide-react";
import type {
  SavedSchedule,
  ScheduledMatch,
  SchedulePreview,
  SchedulePreviewLine,
  ScheduleSettings,
  ScheduleTarget,
  SessionDetail,
} from "@courtflex/api";
import {
  formatTime,
  usePreviewSchedule,
  useRemoveSchedule,
  useSaveSchedule,
  useSchedule,
  useScheduledMatchAction,
} from "@courtflex/api";
import {
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { currentRound, ScheduleRounds } from "./ScheduleRounds";

const formats = { rotating: "Rotating partners", fixed: "Fixed teams", singles: "Singles" };
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  return [hours > 0 && `${hours} h`, (minutes % 60 > 0 || hours === 0) && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");
};

/**
 * The host plans round-robin rounds for the session or for each skill group:
 * preview, save, follow, and rebuild whatever hasn't started.
 */
export function SchedulePanel({ session }: { session: SessionDetail }) {
  const schedule = useSchedule(session.id, session.status === "live");
  const preview = usePreviewSchedule(session.id);
  const remove = useRemoveSchedule(session.id);
  const toast = useToast();
  const online = useOnline();
  const [previews, setPreviews] = useState<SchedulePreview[] | null>(null);
  const [removing, setRemoving] = useState<SavedSchedule | null>(null);

  if (schedule.isPending) return <Skeleton className="h-48 rounded-[20px]" />;
  if (schedule.error)
    return <ErrorState message={schedule.error.message} onRetry={() => schedule.refetch()} />;

  const over = session.status === "completed" || session.status === "cancelled";
  const groups = session.skill_groups?.groups ?? [];
  const lines =
    groups.length > 0
      ? groups.map((g) => ({ id: g.id as string | null, name: g.name }))
      : [{ id: null, name: "" }];
  const saved = schedule.data;
  const without = lines.filter((line) => !saved.some((s) => s.group_id === line.id));
  const open = (request: SchedulePreviewLine[]) =>
    preview.mutate(request, {
      onSuccess: setPreviews,
      onError: (e) => toast({ tone: "error", message: e.message }),
    });

  if (previews) {
    return (
      <PreviewEditor
        session={session}
        initial={previews}
        saved={saved}
        onClose={() => {
          preview.reset();
          setPreviews(null);
        }}
      />
    );
  }

  const make = (
    <Button
      variant="primary"
      disabled={!online}
      loading={preview.isPending}
      onClick={() => open(without.map((line) => ({ group_id: line.id })))}
    >
      <CalendarClock className="size-4" aria-hidden />
      {saved.length > 0 ? `Plan ${without.map((line) => line.name).join(", ")}` : "Plan the rounds"}
    </Button>
  );

  if (saved.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <EmptyState
          title="No schedule yet"
          body="Matches come from the queue as courts free up. Plan the rounds instead to share games, partners and rest evenly from the start."
        />
        {!over && make}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {saved.map((line) => (
        <section key={line.group_id ?? "all"} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold">{line.group_name ?? "All players"}</h3>
              <p className="text-sm text-line-dim">
                {formats[line.format]} · {plural(line.rounds.length, "round")}
                {line.settings.synchronized && " · courts wait for each other"}
              </p>
            </div>
            {!over && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={!online}
                  loading={preview.isPending}
                  onClick={() => open([{ group_id: line.group_id, ...line.settings, ...leftToPlay(line) }])}
                >
                  Rebuild the rest
                </Button>
                <Button size="sm" variant="ghost" disabled={!online} onClick={() => setRemoving(line)}>
                  Remove
                </Button>
              </div>
            )}
          </div>
          <ScheduleRounds
            rounds={line.rounds}
            from={currentRound(line.rounds)}
            actions={over ? undefined : (match) => <MatchActions session={session} match={match} />}
          />
        </section>
      ))}
      {!over && without.length > 0 && <div>{make}</div>}

      <ConfirmSheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this schedule?"
        body="Matches come from the queue again. Results and matches on court stay."
        confirmLabel="Remove schedule"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(removing!.group_id, {
            onSuccess: () => toast({ tone: "success", message: "Schedule removed." }),
            onError: (e) => toast({ tone: "error", message: e.message }),
            onSettled: () => setRemoving(null),
          })
        }
      />
    </div>
  );
}

/** Rebuilding by rounds plans only the rounds not started yet. */
function leftToPlay(line: SavedSchedule): Partial<ScheduleSettings> {
  if (line.settings.target !== "rounds") return {};
  const unstarted = line.rounds.filter((r) =>
    r.matches.every((m) => m.state === "planned" || m.state === "blocked" || m.state === "skipped"),
  );
  return { amount: Math.max(1, unstarted.length) };
}

function MatchActions({ session, match }: { session: SessionDetail; match: ScheduledMatch }) {
  const act = useScheduledMatchAction(session.id);
  const toast = useToast();
  const online = useOnline();
  const run = (action: "play" | "skip" | "restore", done: string) =>
    act.mutate(
      { id: match.id, action },
      {
        onSuccess: () => toast({ tone: "success", message: done }),
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );
  const disabled = !online || act.isPending;

  if (match.state === "skipped") {
    return (
      <Button
        size="sm"
        className="self-start"
        disabled={disabled}
        onClick={() => run("restore", "Match put back.")}
      >
        Put back
      </Button>
    );
  }

  if (match.state !== "planned" && match.state !== "blocked") return null;

  return (
    <div className="flex flex-wrap gap-2">
      {session.status === "live" && match.waiting_for.length === 0 && (
        <Button size="sm" disabled={disabled} onClick={() => run("play", "Players called.")}>
          Call now
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={disabled} onClick={() => run("skip", "Match skipped.")}>
        Skip
      </Button>
    </div>
  );
}

/** The settings form keeps text, so a number can be cleared and retyped. */
type Form = Omit<ScheduleSettings, "amount" | "minutes" | "break"> & {
  amount: string;
  minutes: string;
  break: string;
};

const formOf = (s: ScheduleSettings): Form => ({
  ...s,
  amount: s.amount === null ? "" : String(s.amount),
  minutes: String(s.minutes),
  break: String(s.break),
});

const lineOf = (form: Form, preview: SchedulePreview): SchedulePreviewLine => ({
  group_id: preview.group_id,
  seed: preview.seed,
  target: form.target,
  amount: form.target === "everyone" || form.amount.trim() === "" ? null : Number(form.amount),
  minutes: Number(form.minutes),
  break: Number(form.break),
  synchronized: form.synchronized,
});

function PreviewEditor({
  session,
  initial,
  saved,
  onClose,
}: {
  session: SessionDetail;
  initial: SchedulePreview[];
  saved: SavedSchedule[];
  onClose: () => void;
}) {
  const save = useSaveSchedule(session.id);
  const toast = useToast();
  const online = useOnline();
  const [previews, setPreviews] = useState(initial);
  // Lines whose settings changed since their preview.
  const [stale, setStale] = useState<string[]>([]);
  const ready = previews.filter((p) => p.problems.length === 0 && p.rounds.length > 0);
  const rebuilding = previews.some((p) => saved.some((s) => s.group_id === p.group_id));
  const key = (p: SchedulePreview) => p.group_id ?? "all";
  const skipped = previews.filter((p) => !ready.includes(p));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-lg font-bold">{rebuilding ? "Rebuild the rest" : "Preview the schedule"}</h3>
        <p className="text-sm text-line-dim">
          {rebuilding
            ? "Only matches that haven't started are replaced. Results and matches on court stay and count toward even games."
            : session.status === "live"
              ? "Nothing changes until you save. Matches are called as courts free up."
              : "Nothing changes until you save. Rebuild it on the day if some players don't show up."}
        </p>
      </div>
      {previews.map((p) => (
        <PreviewLine
          key={key(p)}
          session={session}
          preview={p}
          onStale={(isStale) =>
            setStale((now) => [...now.filter((k) => k !== key(p)), ...(isStale ? [key(p)] : [])])
          }
          onUpdate={(next) => setPreviews((now) => now.map((old) => (key(old) === key(p) ? next : old)))}
        />
      ))}
      {ready.length > 0 && skipped.length > 0 && (
        <p className="text-sm text-line-dim">
          {skipped.map((p) => p.group_name).join(", ")} won't be saved until it has a schedule that works.
        </p>
      )}
      {save.error && (
        <p role="alert" className="text-sm text-signal-red">
          {save.error.message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="primary"
          disabled={!online || ready.length === 0 || stale.length > 0}
          loading={save.isPending}
          onClick={() =>
            save.mutate(
              ready.map((p) => ({ group_id: p.group_id, seed: p.seed, token: p.token, ...p.settings })),
              {
                onSuccess: () => {
                  toast({ tone: "success", message: "Schedule saved." });
                  onClose();
                },
              },
            )
          }
        >
          Save schedule
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
      {stale.length > 0 && (
        <p className="text-sm text-line-dim">Update the preview to see your changes before you save.</p>
      )}
    </div>
  );
}

function PreviewLine({
  session,
  preview: p,
  onStale,
  onUpdate,
}: {
  session: SessionDetail;
  preview: SchedulePreview;
  onStale: (isStale: boolean) => void;
  onUpdate: (next: SchedulePreview) => void;
}) {
  const refresh = usePreviewSchedule(session.id);
  const online = useOnline();
  const [form, setForm] = useState(formOf(p.settings));
  const [isStale, setIsStale] = useState(false);
  const mark = (value: boolean) => {
    setIsStale(value);
    onStale(value);
  };
  const change = (patch: Partial<Form>) => {
    setForm({ ...form, ...patch });
    mark(true);
  };
  const update = (patch: Partial<SchedulePreviewLine> = {}) =>
    refresh.mutate([{ ...lineOf(form, p), ...patch }], {
      onSuccess: ([next]) => {
        if (!next) return;
        setForm(formOf(next.settings));
        mark(false);
        onUpdate(next);
      },
    });
  const s = p.summary;

  return (
    <section className="app-card flex min-w-0 flex-col gap-5 p-4 sm:p-5">
      <div>
        <h4 className="font-bold">{p.group_name ?? "All players"}</h4>
        <p className="text-sm text-line-dim">
          {formats[p.format]} · {plural(s.players, "player")} · {plural(s.courts, "court")}
        </p>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          update();
        }}
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Field label="Plan by">
            {(props) => (
              <Select
                {...props}
                value={form.target}
                onChange={(e) => {
                  const target = e.target.value as ScheduleTarget;
                  change({ target, amount: form.amount || "6" });
                }}
              >
                <option value="rounds">Rounds</option>
                <option value="games">Games per player</option>
                {p.format !== "rotating" && <option value="everyone">Everyone meets once</option>}
              </Select>
            )}
          </Field>
          {form.target !== "everyone" && (
            <Field label={form.target === "rounds" ? "Rounds" : "Games each"}>
              {(props) => (
                <Input
                  {...props}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={60}
                  required
                  value={form.amount}
                  onChange={(e) => change({ amount: e.target.value })}
                />
              )}
            </Field>
          )}
          <Field label="Match minutes">
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="numeric"
                min={5}
                max={90}
                required
                value={form.minutes}
                onChange={(e) => change({ minutes: e.target.value })}
              />
            )}
          </Field>
          <Field label="Break minutes">
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                required
                value={form.break}
                onChange={(e) => change({ break: e.target.value })}
              />
            )}
          </Field>
        </div>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-ball"
            checked={form.synchronized}
            onChange={(e) => change({ synchronized: e.target.checked })}
          />
          <span className="text-sm">
            <span className="block font-semibold">Start each round together</span>
            <span className="block text-line-dim">Off: a court goes on as soon as it's free.</span>
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={!online || !isStale} loading={refresh.isPending}>
            Update preview
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!online || refresh.isPending || p.rounds.length === 0}
            onClick={() => update({ seed: undefined })}
          >
            <Shuffle className="size-4" aria-hidden />
            Shuffle
          </Button>
        </div>
        {refresh.error && (
          <p role="alert" className="text-sm text-signal-red">
            {refresh.error.message}
          </p>
        )}
      </form>

      {p.problems.map((problem) => (
        <div
          key={problem.message}
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm"
        >
          <p>{problem.message}</p>
          {problem.options.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-line-dim">Try</span>
              {problem.options.map((o) => (
                <Button
                  key={o.label}
                  size="sm"
                  disabled={!online || refresh.isPending}
                  onClick={() => update({ target: o.target, amount: o.amount })}
                >
                  {o.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      ))}

      {p.rounds.length > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
            <Fact label="Rounds" value={String(s.rounds)} />
            <Fact label="Matches" value={String(s.matches)} />
            <Fact
              label="Games each"
              value={s.games_min === s.games_max ? String(s.games_min) : `${s.games_min} to ${s.games_max}`}
            />
            <Fact label="Courts in use" value={`${s.court_use}%`} />
            <Fact
              label="Time needed"
              value={`${duration(s.minutes)}${s.ends_at ? `, to ${formatTime(s.ends_at, "Asia/Manila")}` : ""}`}
            />
            <Fact label="Longest rest" value={plural(s.longest_rest, "round")} />
          </dl>
          {p.warnings.length > 0 && (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-line-dim">
              {p.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <ScheduleRounds rounds={p.rounds} />
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">Games and rests per player</summary>
            <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {p.players.map((player) => (
                <li key={player.participant_id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{player.name}</span>
                  <span className="shrink-0 text-line-dim">
                    {plural(player.games, "game")}, {plural(player.rests, "rest")}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      {p.rounds.length === 0 && p.warnings.length > 0 && (
        <p className="text-sm text-line-dim">{p.warnings.join(" ")}</p>
      )}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-line-dim">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
