import { Link } from "react-router";

export function NotFound({ message }: { message?: string }) {
  return (
    <div className="app-card mx-auto flex max-w-lg flex-col gap-4 p-7">
      <p className="app-eyebrow">Player portal</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Out of bounds</h1>
      <p className="text-line-dim">{message ?? "This page doesn't exist, or you can't see it."}</p>
      <Link
        to="/sessions"
        className="inline-flex h-11 w-fit items-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
      >
        Find a session
      </Link>
    </div>
  );
}
