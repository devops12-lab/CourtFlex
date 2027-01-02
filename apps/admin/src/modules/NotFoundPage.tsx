import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div data-no-guide className="app-card max-w-lg p-7">
      <p className="app-eyebrow">Super Admin</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em]">Page not found</h1>
      <p className="mt-2 text-line-dim">This admin page doesn't exist, or it has moved.</p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
      >
        Back to the dashboard
      </Link>
    </div>
  );
}
