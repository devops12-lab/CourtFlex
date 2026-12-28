import { ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "./cn";

export function SidebarCollapseButton({
  collapsed,
  onToggle,
  variant = "inline",
  className,
}: {
  collapsed: boolean;
  onToggle: () => void;
  variant?: "inline" | "edge";
  className?: string;
}) {
  const label = collapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)";

  if (variant === "edge") {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        aria-expanded={!collapsed}
        title={label}
        className={cn(
          "relative grid size-7 shrink-0 after:absolute after:-inset-2 after:content-[''] place-items-center rounded-full border border-line/18 bg-court-surface text-line-dim shadow-[0_6px_18px_-8px_rgb(0_0_0/0.8)] transition-[background-color,border-color,color,transform] duration-200 hover:scale-105 hover:border-ball/45 hover:bg-court-raised hover:text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
          className,
        )}
      >
        {collapsed ? (
          <ChevronRight className="size-3.5" aria-hidden />
        ) : (
          <ChevronLeft className="size-3.5" aria-hidden />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className={cn(
        "grid size-8.5 shrink-0 place-items-center rounded-full border border-line/12 text-line-dim transition-colors hover:border-line/25 hover:bg-court-raised/60 hover:text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
        className,
      )}
    >
      {collapsed ? (
        <PanelLeftOpen className="size-4" aria-hidden />
      ) : (
        <PanelLeftClose className="size-4" aria-hidden />
      )}
    </button>
  );
}
