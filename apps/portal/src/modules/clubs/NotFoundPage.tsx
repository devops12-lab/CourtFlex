import { useContext } from "react";
import { Link } from "react-router";
import { Flag } from "lucide-react";
import { cn, Wordmark } from "@courtflex/ui";
import { ClubContext } from "../../app/club-context";

export function NotFoundPage({ message }: { message?: string }) {
  const insideClub = !!useContext(ClubContext);

  return (
    <div
      data-no-guide
      className={cn(
        "flex flex-col items-center gap-6",
        insideClub
          ? "mx-auto min-h-[52dvh] w-full max-w-lg justify-center py-8"
          : "app-shell mx-auto min-h-dvh max-w-lg justify-center px-5 py-10",
      )}
    >
      {!insideClub && <Wordmark />}
      <div className="app-panel w-full p-6 sm:p-8">
        <span className="grid size-10 place-items-center rounded-xl border border-signal-amber/25 bg-signal-amber/10 text-signal-amber">
          <Flag className="size-5" aria-hidden />
        </span>
        <p className="app-eyebrow mt-4">Venue workspace</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.035em]">Out of bounds</h1>
        <p className="mt-2 leading-relaxed text-line-dim">
          {message ?? "This page doesn't exist or you don't have access to it."}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-bold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
        >
          Go to your venue
        </Link>
      </div>
    </div>
  );
}
