import { useState } from "react";
import { CopyPlus } from "lucide-react";
import type { DateProblem, SessionDetail } from "@courtflex/api";
import {
  formatTime,
  repeatDates,
  shiftDate,
  todayIn,
  useCheckCopyDates,
  useCopySession,
} from "@courtflex/api";
import { Button, Field, Input, Select, Sheet, useOnline, useToast } from "@courtflex/ui";
import { Choices } from "./SessionFormParts";
import { shortDay } from "./labels";

const TZ = "Asia/Manila";

/** Repeating counts the first date too. */
export const REPEAT_COUNTS = [2, 3, 4, 6, 8, 10, 12];

/** Dates that didn't work, and why. */
export function DateProblems({ dates }: { dates: DateProblem[] }) {
  return (
    <ul className="divide-y divide-line/10 rounded-xl border border-line/12">
      {dates.map((date) => (
        <li key={date.starts_at} className="flex flex-col px-3 py-2.5 text-sm">
          <span className="font-semibold">
            {shortDay(date.starts_at)}, {formatTime(date.starts_at, TZ)}
          </span>
          <span className="text-line-dim">{date.problem}</span>
        </li>
      ))}
    </ul>
  );
}

/** Makes the session again on another date, or every week. */
export function CopySessionButton({
  session,
  onCopied,
}: {
  session: SessionDetail;
  /** Opens the new draft when one copy was made. */
  onCopied?: (sessionId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const online = useOnline();

  return (
    <>
      <Button variant="secondary" disabled={!online} onClick={() => setOpen(true)}>
        <CopyPlus className="size-4" aria-hidden />
        Duplicate
      </Button>
      <CopySessionSheet session={session} open={open} onClose={() => setOpen(false)} onCopied={onCopied} />
    </>
  );
}

function CopySessionSheet({
  session,
  open,
  onClose,
  onCopied,
}: {
  session: SessionDetail;
  open: boolean;
  onClose: () => void;
  onCopied?: (sessionId: string) => void;
}) {
  const copy = useCopySession();
  const check = useCheckCopyDates(session.id);
  const toast = useToast();
  const online = useOnline();
  const today = todayIn(TZ);
  // The same weekday, next week or the first one still ahead.
  const nextDate = () => {
    let day = shiftDate(todayIn(TZ, new Date(session.starts_at)), 7);
    while (day <= today) day = shiftDate(day, 7);
    return day;
  };
  const [mode, setMode] = useState<"once" | "weekly">("once");
  const [date, setDate] = useState(nextDate);
  const [every, setEvery] = useState(1);
  const [count, setCount] = useState(4);
  const [failed, setFailed] = useState<DateProblem[]>([]);

  const clock = new Date(session.starts_at).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TZ,
  });
  const first = new Date(`${date}T${clock}:00+08:00`).toISOString();
  const dates = mode === "once" ? [first] : [first, ...repeatDates(first, every, count)];
  // An answer about other dates says nothing about these.
  const checked = check.data?.map((d) => d.starts_at).length === dates.length ? check.data : undefined;
  const change = (fn: () => void) => {
    fn();
    check.reset();
    copy.reset();
  };
  const close = () => {
    check.reset();
    copy.reset();
    setFailed([]);
    onClose();
  };
  const submit = (status: "draft" | "published") =>
    copy.mutate(
      { id: session.id, dates, status, repeats: mode === "weekly" },
      {
        onSuccess: ({ created, failed: missed }) => {
          toast({
            tone: "success",
            message:
              created.length === 1
                ? status === "draft"
                  ? "Draft created. Check it over, then publish."
                  : "Session created."
                : `${created.length} sessions created.`,
          });
          if (missed.length > 0) {
            setFailed(missed);
            return;
          }
          close();
          if (created.length === 1) onCopied?.(created[0]!.id);
        },
      },
    );

  if (failed.length > 0) {
    return (
      <Sheet
        open={open}
        onClose={close}
        title="Some dates weren't created"
        description="The other dates were."
        footer={
          <div className="flex justify-end">
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          </div>
        }
      >
        <DateProblems dates={failed} />
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Duplicate this session"
      description="Copies the venue, courts, groups, rules, fees and co-hosts. Players, payments and results stay with this one."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close}>Cancel</Button>
          <Button disabled={!online || copy.isPending} onClick={() => submit("published")}>
            {mode === "once" ? "Publish now" : `Publish ${dates.length} dates`}
          </Button>
          <Button
            variant="primary"
            disabled={!online}
            loading={copy.isPending}
            onClick={() => submit("draft")}
          >
            {mode === "once" ? "Create draft" : `Create ${dates.length} drafts`}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Choices
          legend="When"
          name="copy-mode"
          value={mode}
          options={[
            { value: "once", label: "One date" },
            { value: "weekly", label: "Repeat" },
          ]}
          onChange={(value) => change(() => setMode(value))}
        />
        <Field
          label={mode === "once" ? "Date" : "First date"}
          hint={`Starts at ${formatTime(session.starts_at, TZ)}.`}
        >
          {(p) => (
            <Input
              {...p}
              type="date"
              min={today}
              value={date}
              onChange={(e) => e.target.value && change(() => setDate(e.target.value))}
            />
          )}
        </Field>
        {mode === "weekly" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="How often">
              {(p) => (
                <Select {...p} value={every} onChange={(e) => change(() => setEvery(Number(e.target.value)))}>
                  <option value={1}>Every week</option>
                  <option value={2}>Every 2 weeks</option>
                </Select>
              )}
            </Field>
            <Field label="How many">
              {(p) => (
                <Select {...p} value={count} onChange={(e) => change(() => setCount(Number(e.target.value)))}>
                  {REPEAT_COUNTS.map((n) => (
                    <option key={n} value={n}>
                      {n} dates
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">{dates.length === 1 ? "New date" : "New dates"}</h3>
            {!session.venue.external && (
              <Button
                size="sm"
                variant="ghost"
                loading={check.isPending}
                disabled={!online}
                onClick={() => check.mutate(dates)}
              >
                Check courts
              </Button>
            )}
          </div>
          <ul className="mt-2 divide-y divide-line/10 rounded-xl border border-line/12">
            {dates.map((day, i) => (
              <li
                key={day}
                className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-2.5 text-sm"
              >
                <span className="font-semibold">{shortDay(day)}</span>
                {checked && (
                  <span className={checked[i]?.problem ? "text-signal-amber" : "text-success"}>
                    {checked[i]?.problem ?? "Courts are free"}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-line-dim">
            Each date is a session of its own, with its own players and payments. A draft doesn't hold courts
            until you publish it.
          </p>
        </div>
        {(copy.error ?? check.error) && (
          <p role="alert" className="text-sm text-signal-red">
            {(copy.error ?? check.error)!.message}
          </p>
        )}
      </div>
    </Sheet>
  );
}
