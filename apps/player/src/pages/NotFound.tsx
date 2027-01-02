import { Link } from "react-router";
import { useSeo } from "@courtflex/features";

export function NotFound({ message }: { message?: string }) {
  // Also shown for a venue or event that is gone, whose address looks like any other.
  useSeo({ title: "Page Not Found", noIndex: true });

  return (
    <div data-no-guide className="app-card mx-auto flex max-w-lg flex-col gap-4 p-7">
      <p className="app-eyebrow">Page not found</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Out of bounds</h1>
      <p className="text-line-dim">{message ?? "This page doesn't exist, or you can't see it."}</p>
      <div className="flex flex-wrap gap-2">
        <Link
          to="/courts"
          className="inline-flex h-11 w-fit items-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
        >
          Find a court
        </Link>
        <Link
          to="/sessions"
          className="inline-flex h-11 w-fit items-center rounded-full border border-line/25 px-5 text-sm font-semibold hover:bg-court-raised/50"
        >
          Find a session
        </Link>
      </div>
    </div>
  );
}
