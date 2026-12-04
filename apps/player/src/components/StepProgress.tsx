import { Check, Sparkles } from "lucide-react";
import { cn } from "@courtflex/ui";

/**
 * The step header both guided flows share: "Step 2 of 4", a chip saying what is
 * being set up, then one bar per step with its name and a tick once it's done.
 */
export function StepProgress({
  steps,
  step,
  badge,
}: {
  steps: string[];
  /** Zero-based index of the step the person is on. */
  step: number;
  badge: string;
}) {
  return (
    <div className="border-b border-line/10 bg-court-deep/35 px-5 py-4 sm:px-7">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.6rem] font-bold tracking-[0.16em] text-line-dim uppercase">
            Step {step + 1} of {steps.length}
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-line sm:hidden">{steps[step]}</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-ball/20 bg-ball/[0.06] px-2.5 py-1 text-[0.65rem] font-semibold text-accent sm:inline-flex">
          <Sparkles className="size-3" aria-hidden />
          {badge}
        </span>
      </div>
      <ol aria-label="Steps" className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
        {steps.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="min-w-0">
              <span
                aria-hidden
                className={cn(
                  "block h-1.5 rounded-full transition-colors duration-300",
                  done ? "bg-field" : current ? "bg-ball" : "bg-line/10",
                )}
              />
              <span
                className={cn(
                  "mt-2 hidden items-center gap-1.5 text-[0.65rem] font-semibold sm:flex",
                  done ? "text-success" : current ? "text-accent" : "text-line-dim",
                )}
              >
                {done ? (
                  <Check className="size-3 shrink-0" aria-hidden />
                ) : (
                  <span className="font-condensed">{i + 1}.</span>
                )}
                <span className="truncate">{label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
