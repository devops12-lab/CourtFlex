import { Globe, Link2, Lock } from "lucide-react";
import type { EventVisibility } from "@courtflex/api";
import { cn } from "@courtflex/ui";

const choices = [
  { value: "public", label: "Everyone", hint: "Listed for anyone to find and join.", icon: Globe },
  {
    value: "unlisted",
    label: "Only with the link",
    hint: "Not listed. Anyone with the link can open and join it.",
    icon: Link2,
  },
  {
    value: "private",
    label: "Only people you invite",
    hint: "Not listed, and links don't open it. You choose who to invite.",
    icon: Lock,
  },
] as const satisfies ReadonlyArray<{
  value: EventVisibility;
  label: string;
  hint: string;
  icon: typeof Globe;
}>;

export const eventAccessLabel = (value: EventVisibility) => choices.find((c) => c.value === value)!.label;

/** Who can find, open and join an event. */
export function EventAccessField({
  value,
  onChange,
  legend = "Who can find and join it",
  disabled,
  error,
}: {
  value: EventVisibility | undefined;
  onChange: (value: EventVisibility) => void;
  legend?: string;
  disabled?: boolean;
  error?: string;
}) {
  return (
    <fieldset data-guide={legend} disabled={disabled} className="min-w-0">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-col gap-2">
        {choices.map(({ value: option, label, hint, icon: Icon }) => (
          <label
            key={option}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3 has-focus-visible:outline-2 has-focus-visible:outline-ball",
              value === option ? "border-ball/45 bg-ball/8" : "border-line/12",
            )}
          >
            <input
              type="radio"
              name="event-access"
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="mt-1 accent-(--color-ball)"
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <Icon className="size-3.5 text-accent" aria-hidden />
                {label}
              </span>
              <span className="mt-0.5 block text-xs text-line-dim">{hint}</span>
            </span>
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-signal-red">{error}</p>}
    </fieldset>
  );
}
