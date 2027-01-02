import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** One number in a page's opening stage: the label above, the figure loud. */
export function HeroStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-line/10 bg-court-deep/40 px-2 py-2.5 backdrop-blur-sm sm:px-3">
      <dt className="text-2xs leading-tight font-semibold text-line-dim uppercase max-sm:tracking-tighter sm:tracking-[0.09em]">
        {label}
      </dt>
      <dd className="mt-2 text-lg leading-none font-extrabold font-condensed tabular-nums">{value}</dd>
    </div>
  );
}

/** A labelled line on a detail page, with a small icon holding the left edge. */
export function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-16 py-3.5 pr-4 pl-[4.125rem] sm:pr-5 sm:pl-[4.375rem]">
      <dt className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">
        <span className="absolute top-4 left-4 grid size-9 place-items-center rounded-xl border border-line/12 bg-court-raised/30 text-line-dim sm:left-5">
          <Icon className="size-4" aria-hidden />
        </span>
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-relaxed break-words">{children}</dd>
    </div>
  );
}
