import { type ReactNode, useId } from "react";
import { AlertCircle, Check, type LucideIcon } from "lucide-react";
import { Button, cn, type FieldControlProps, Input } from "@courtflex/ui";

/** One step of the form. Its heading takes focus when the step opens. */
export function StepPanel({
  id,
  step,
  icon: Icon,
  title,
  description,
  children,
}: {
  id: string;
  step: number;
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="app-panel" aria-labelledby={id}>
      <header className="flex items-start gap-3 border-b border-line/10 px-4 py-4 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-2xs font-bold tracking-[0.16em] text-line-dim uppercase">Step {step}</p>
          <h2 id={id} tabIndex={-1} className="mt-0.5 text-lg font-bold tracking-[-0.02em] outline-none">
            {title}
          </h2>
          <p className="mt-0.5 max-w-prose text-xs leading-relaxed text-line-dim">{description}</p>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

/** Where the host is, and a way back to any step already seen. */
export function StepBar({
  steps,
  current,
  furthest,
  problems,
  onPick,
}: {
  steps: string[];
  current: number;
  furthest: number;
  problems: Array<string | null>;
  onPick: (step: number) => void;
}) {
  return (
    <nav aria-label="Steps" data-guide="form steps" className="app-panel px-3 py-3 sm:px-4">
      <p className="px-1 text-xs font-semibold text-line-dim">
        Step {current + 1} of {steps.length}
        <span className="text-line"> · {steps[current]}</span>
      </p>
      <ol
        className="mt-2 grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      >
        {steps.map((label, i) => {
          const seen = i <= furthest;
          const wrong = seen && i !== current && !!problems[i];
          const done = seen && i !== current && !wrong;
          return (
            <li key={label}>
              <button
                type="button"
                disabled={!seen}
                aria-current={i === current ? "step" : undefined}
                aria-label={`Step ${i + 1}: ${label}${wrong ? ", needs attention" : done ? ", done" : ""}`}
                onClick={() => onPick(i)}
                className="group flex w-full flex-col items-center gap-1.5 rounded-lg py-1.5 focus-visible:outline-2 focus-visible:outline-ball disabled:cursor-not-allowed"
              >
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-full border text-xs font-bold transition-colors",
                    i === current
                      ? "border-ball bg-ball text-ball-ink"
                      : wrong
                        ? "border-signal-amber/70 bg-signal-amber/12 text-signal-amber"
                        : done
                          ? "border-ball/40 bg-ball/10 text-accent group-hover:border-ball/70"
                          : "border-line/15 text-line-dim opacity-60",
                  )}
                >
                  {wrong ? (
                    <AlertCircle className="size-3.5" aria-hidden />
                  ) : done ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : (
                    i + 1
                  )}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "hidden text-center text-2xs leading-tight font-semibold lg:block",
                    i === current ? "text-line" : "text-line-dim",
                  )}
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** One choice out of a few, shown as buttons. */
export function Choices<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  className = "grid-cols-2",
  disabled,
  note,
}: {
  legend: string;
  name: string;
  value: T;
  options: Array<{ value: T; label: string; detail?: string; disabled?: boolean }>;
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
  /** A line under the choices, such as why they can't change. */
  note?: string;
}) {
  const noteId = useId();
  return (
    <fieldset
      data-guide={legend}
      className="min-w-0"
      disabled={disabled}
      aria-describedby={note ? noteId : undefined}
    >
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className={cn("mt-2 grid gap-2", className)}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex min-h-10 cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
              !option.detail && "items-center text-center",
              "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60",
              value === option.value
                ? "border-ball/55 bg-ball/8 text-accent"
                : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/28 hover:text-line",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === option.value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
            />
            <span className={option.detail ? "text-sm font-semibold" : "text-xs font-semibold"}>
              {option.label}
            </span>
            {option.detail && (
              <span className="mt-0.5 text-xs leading-relaxed text-line-dim">{option.detail}</span>
            )}
          </label>
        ))}
      </div>
      {note && (
        <p id={noteId} className="mt-2 text-xs leading-relaxed text-line-dim">
          {note}
        </p>
      )}
    </fieldset>
  );
}

/** An on or off setting with a line about what it does. */
export function Toggle({
  label,
  detail,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      data-guide={label}
      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line/10 bg-court-deep/20 p-3.5 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-line-dim">{detail}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span
          aria-hidden
          className="h-6 w-11 rounded-full border border-line/20 bg-court-raised transition-colors peer-checked:border-ball/60 peer-checked:bg-ball/80 peer-focus-visible:outline-2 peer-focus-visible:outline-ball"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 left-1 size-4 rounded-full bg-line transition-transform peer-checked:translate-x-5 peer-checked:bg-ball-ink"
        />
      </span>
    </label>
  );
}

export interface ReviewRow {
  label: string;
  value: string;
}

/** A step's answers on the review page, with a way back to change them. */
export function ReviewBlock({
  title,
  rows,
  problem,
  onEdit,
}: {
  title: string;
  rows: ReviewRow[];
  problem: string | null;
  onEdit: () => void;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-2xl border p-4",
        problem ? "border-signal-amber/60 bg-signal-amber/8" : "border-line/10 bg-court-deep/20",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold">{title}</h3>
        <Button type="button" size="sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${title}`}>
          Edit
        </Button>
      </div>
      {problem && <p className="mt-1 text-sm font-medium">{problem}</p>}
      <dl className="mt-2 flex flex-col gap-1.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
            <dt className="text-line-dim">{row.label}</dt>
            <dd className="font-medium break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PreviewRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="inline-flex shrink-0 items-center gap-1.5 text-line-dim">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </dt>
      <dd className="min-w-0 truncate text-right font-semibold text-line">{value}</dd>
    </div>
  );
}

export function Money({
  value,
  onChange,
  ...rest
}: { value: string; onChange: (v: string) => void } & FieldControlProps) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-line-dim">₱</span>
      <Input
        {...rest}
        inputMode="decimal"
        className="pl-7 font-condensed"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
