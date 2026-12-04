import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "./cn";
import { fieldControlClass } from "./Field";

export interface SearchSelectOption {
  value: string;
  label: string;
  /** A second line under the label, like a city or a short note. */
  hint?: string;
  disabled?: boolean;
}

interface SearchSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  /** Adds a row that clears the choice, for optional pickers. */
  clearLabel?: string;
  disabled?: boolean;
  className?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/**
 * A dropdown that filters as you type. Used for venue pickers, where the list
 * can grow well past what a native select makes easy to scan.
 */
export function SearchSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Choose an option",
  searchPlaceholder = "Search…",
  emptyLabel = "Nothing matches",
  clearLabel,
  disabled,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: SearchSelectProps) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(needle));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  const openPanel = () => {
    setQuery("");
    const at = options.findIndex((o) => o.value === value && !o.disabled);
    setActive(at >= 0 ? at : options.findIndex((o) => !o.disabled));
    setOpen(true);
  };

  const close = (focusTrigger: boolean) => {
    setOpen(false);
    setQuery("");
    if (focusTrigger) trigger.current?.focus();
  };

  const choose = (option: SearchSelectOption) => {
    if (option.disabled) return;
    onChange(option.value);
    close(true);
  };

  const move = (step: 1 | -1) => {
    if (filtered.length === 0) return;
    let next = active;
    for (let i = 0; i < filtered.length; i += 1) {
      next = (next + step + filtered.length) % filtered.length;
      if (!filtered[next]?.disabled) {
        setActive(next);
        return;
      }
    }
  };

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => (open ? close(false) : openPanel())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openPanel();
          }
        }}
        className={cn(
          fieldControlClass,
          "flex h-12 cursor-pointer items-center gap-2 text-left",
          invalid && "border-signal-red",
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !selected && "text-line-dim/70")}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-line-dim transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-md border border-line/20 bg-court-deep shadow-[0_24px_60px_-24px_rgb(0_0_0/0.9)]">
          <div className="flex items-center gap-2 border-b border-line/10 px-3">
            <Search className="size-4 shrink-0 text-line-dim" aria-hidden />
            <input
              ref={search}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  move(e.key === "ArrowDown" ? 1 : -1);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const option = filtered[active];
                  if (option) choose(option);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  close(true);
                }
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              aria-controls={listId}
              aria-activedescendant={filtered[active] ? `${listId}-option-${active}` : undefined}
              autoComplete="off"
              className="h-11 w-full min-w-0 bg-transparent text-sm text-line placeholder:text-line-dim/70 focus:outline-none"
            />
          </div>
          {clearLabel && (
            <div className="border-b border-line/10 p-1">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  onChange("");
                  close(true);
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-line-dim transition-colors hover:bg-court-raised/60 hover:text-line"
              >
                <span className="min-w-0 flex-1 truncate">{clearLabel}</span>
                {value === "" && <Check className="size-4 shrink-0" aria-hidden />}
              </button>
            </div>
          )}
          <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-sm text-line-dim">{emptyLabel}</li>
            ) : (
              filtered.map((option, index) => (
                <li
                  key={option.value}
                  id={`${listId}-option-${index}`}
                  role="option"
                  aria-selected={option.value === value}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={option.disabled}
                    onClick={() => choose(option)}
                    onMouseEnter={() => setActive(index)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm transition-colors",
                      option.value === value ? "text-accent" : "text-line hover:bg-court-raised/60",
                      index === active && "bg-court-raised/60",
                      option.disabled && "cursor-not-allowed opacity-45 hover:bg-transparent",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{option.label}</span>
                      {option.hint && (
                        <span className="block truncate text-xs text-line-dim">{option.hint}</span>
                      )}
                    </span>
                    {option.value === value && <Check className="size-4 shrink-0" aria-hidden />}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
