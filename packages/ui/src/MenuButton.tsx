import { Menu, X } from "lucide-react";
import { cn } from "./cn";

/**
 * The hamburger in a mobile top bar. It opens the shell's menu sheet, so every
 * section stays one tap away in the floating bar while the page scrolls.
 */
export function MenuButton({
  expanded,
  onClick,
  label = "menu",
  className,
}: {
  expanded: boolean;
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={expanded ? `Close ${label}` : `Open ${label}`}
      aria-expanded={expanded}
      className={cn(
        "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line/15 bg-court-raised/35 text-line transition-[background-color,border-color,transform] duration-200 hover:bg-court-raised/70 active:scale-95 sm:size-10",
        className,
      )}
    >
      {expanded ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
    </button>
  );
}
