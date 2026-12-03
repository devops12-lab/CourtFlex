import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "./cn";

/** The shared look of text inputs, selects and the searchable select's trigger. */
export const fieldControlClass =
  "w-full rounded-sm border border-line-faint/90 bg-court-deep/80 px-3.5 text-base text-line shadow-[0_1px_0_rgb(255_255_255/0.03)_inset,0_8px_24px_-24px_rgb(0_0_0/0.9)] transition-[border-color,box-shadow,background-color] placeholder:text-line-dim/60 " +
  "hover:border-line-dim/45 focus:border-ball/65 focus:bg-court-deep focus:shadow-[0_0_0_3px_rgb(252_191_14/0.1)] focus:outline-none focus-visible:outline-none aria-invalid:border-signal-red disabled:opacity-60";

export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: (props: FieldControlProps) => ReactNode;
  className?: string;
}

/** Label, control, hint and error wired together for screen readers. */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-line">
        {label}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint && !error && (
        <p id={hintId} className="text-sm text-line-dim">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-signal-red">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(fieldControlClass, "h-12", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={cn(fieldControlClass, "h-12 cursor-pointer", className)} {...rest}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cn(fieldControlClass, "min-h-20 py-2.5", className)} {...rest} />;
  },
);
