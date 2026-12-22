import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Clock3, RefreshCw, ShieldCheck } from "lucide-react";
import { useCourtLiveMatch } from "@courtflex/api";
import { Button, ErrorState, PageLoader } from "@courtflex/ui";

/**
 * Resolves a court-level scorer assignment notification (`/open-play/:sessionId/courts/:courtId/score`)
 * straight to the court's live scoring match (`/matches/:gameMatchId?session=:sessionId`).
 * If the host has not started the match on that court yet, polls every 3s and redirects automatically.
 */
export function CourtScorerRedirect({
  basePrefix = "",
  sessionPath,
}: {
  /** Shell prefix for the live match route, e.g. `""`, `"/organizer"`, or `"/v/my-club"`. */
  basePrefix?: string;
  /** Optional custom back-to-session link. Defaults to `/sessions/:sessionId`. */
  sessionPath?: (sessionId: string) => string;
}) {
  const { sessionId, courtId } = useParams();
  const navigate = useNavigate();
  const q = useCourtLiveMatch(sessionId, courtId);

  useEffect(() => {
    const gameMatchId = q.data?.game_match_id;
    if (!gameMatchId || !sessionId) return;
    const prefix = basePrefix.replace(/\/+$/, "");
    navigate(`${prefix}/matches/${gameMatchId}?session=${sessionId}`, { replace: true });
  }, [q.data?.game_match_id, sessionId, basePrefix, navigate]);

  if (q.isPending) {
    return <PageLoader />;
  }

  if (q.error) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      </div>
    );
  }

  const info = q.data;
  if (info?.game_match_id) {
    return <PageLoader />;
  }

  const backTo = sessionId
    ? sessionPath
      ? sessionPath(sessionId)
      : `/sessions/${sessionId}`
    : "/sessions";

  return (
    <div className="mx-auto max-w-lg py-10">
      <section className="app-panel flex flex-col items-center p-6 text-center sm:p-8">
        <span className="grid size-12 place-items-center rounded-2xl border border-ball/30 bg-ball/12 text-accent">
          <ShieldCheck className="size-6" aria-hidden />
        </span>
        <p className="app-eyebrow mt-4">Assigned Umpire / Scorer</p>
        <h1 className="mt-1.5 text-xl font-extrabold tracking-[-0.025em] sm:text-2xl">
          {info?.court_name ?? "Assigned court"}
        </h1>
        {info?.session_title && (
          <p className="mt-1 text-sm font-medium text-line-dim">{info.session_title}</p>
        )}
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-line/12 bg-court-deep/35 px-4 py-3 text-sm text-line-dim">
          <Clock3 className="size-4 shrink-0 text-accent" aria-hidden />
          <span>
            Waiting for the host to start the match on{" "}
            <strong className="text-line">{info?.court_name ?? "this court"}</strong>. You&apos;ll be
            redirected to Live Scorer automatically as soon as it starts.
          </span>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="primary"
            onClick={() => void q.refetch()}
            loading={q.isFetching}
          >
            <RefreshCw className="size-4" aria-hidden />
            Check now
          </Button>
          <Link
            to={backTo}
            className="inline-flex h-10 items-center justify-center rounded-full border border-line/15 px-4 text-sm font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            Back to session
          </Link>
        </div>
      </section>
    </div>
  );
}
