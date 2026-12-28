import { useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import type { MatchDetail, PersonWithAvatar, ResultReview } from "@courtflex/api";
import { matchResultProblems, useMatchAction, useReportResult } from "@courtflex/api";
import { Button, Field, Input, Segmented, Sheet, useToast } from "@courtflex/ui";

type Team = ReadonlyArray<Pick<PersonWithAvatar, "id" | "name">>;

/** What the server reads: two scores, or a winner with the games written out. */
export type EnteredResult =
  { team_a_score: number; team_b_score: number } | { winner_side: 0 | 1; score: string };

const teamName = (team: Team, fallback: string) => team.map((p) => p.name).join(" & ") || fallback;

/** Reads one whole score from 0 to 99, or null while it isn't one. */
export function readScore(text: string): number | null {
  return /^\d{1,2}$/.test(text.trim()) ? Number(text) : null;
}

/** A form for a final result, used to correct one or to report a wrong one. */
export function ResultSheet({
  open,
  onClose,
  title,
  description,
  teamA,
  teamB,
  score,
  winnerSide,
  submitLabel,
  pending,
  error,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  teamA: Team;
  teamB: Team;
  score: string | null;
  winnerSide: number | null;
  submitLabel: string;
  pending: boolean;
  error?: string;
  onSubmit: (result: EnteredResult) => void;
}) {
  // A match of several games is edited as text, with the winner picked by hand.
  const severalGames = (score ?? "").includes(",");
  const single = /^(\d{1,2})-(\d{1,2})$/.exec(score ?? "");
  const [a, setA] = useState(single?.[1] ?? "");
  const [b, setB] = useState(single?.[2] ?? "");
  const [games, setGames] = useState(score ?? "");
  const [winner, setWinner] = useState<"0" | "1">(winnerSide === 1 ? "1" : "0");
  const nameA = teamName(teamA, "Side A");
  const nameB = teamName(teamB, "Side B");
  const scoreA = readScore(a);
  const scoreB = readScore(b);
  const tied = scoreA !== null && scoreA === scoreB;
  const ready = severalGames ? games.trim() !== "" : scoreA !== null && scoreB !== null && !tied;

  const submit = () => {
    if (!ready) return;
    if (severalGames) onSubmit({ winner_side: winner === "0" ? 0 : 1, score: games.trim() });
    else if (scoreA !== null && scoreB !== null) onSubmit({ team_a_score: scoreA, team_b_score: scoreB });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={pending} disabled={!ready} onClick={submit}>
            {submitLabel}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {severalGames ? (
          <>
            <Field label="Score of each game" hint={`${nameA} first, for example 11-5, 8-11, 11-9.`}>
              {(p) => (
                <Input {...p} value={games} maxLength={64} onChange={(e) => setGames(e.target.value)} />
              )}
            </Field>
            <Segmented
              label="Winner"
              value={winner}
              onChange={setWinner}
              options={[
                { value: "0", label: nameA },
                { value: "1", label: nameB },
              ]}
            />
          </>
        ) : (
          <>
            <Field label={nameA}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  maxLength={2}
                  value={a}
                  onChange={(e) => setA(e.target.value)}
                />
              )}
            </Field>
            <Field label={nameB} error={tied ? "Scores can't be tied." : undefined}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  maxLength={2}
                  value={b}
                  onChange={(e) => setB(e.target.value)}
                />
              )}
            </Field>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-signal-red">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** Lets the host replace a final result. */
export function CorrectResultSheet({
  sessionId,
  match,
  onClose,
}: {
  sessionId: string;
  match: {
    id: string;
    team_a: Team;
    team_b: Team;
    score: string | null;
    winner_side: number | null;
  };
  onClose: () => void;
}) {
  const action = useMatchAction(sessionId);
  const toast = useToast();

  return (
    <ResultSheet
      open
      onClose={onClose}
      title="Correct this result"
      description="Standings and player records follow the new result. Players are told if the winner changes."
      teamA={match.team_a}
      teamB={match.team_b}
      score={match.score}
      winnerSide={match.winner_side}
      submitLabel="Save result"
      pending={action.isPending}
      error={action.error?.message}
      onSubmit={(result) =>
        action.mutate(
          { matchId: match.id, action: "corrections", ...result },
          {
            onSuccess: (r) => {
              const problems = matchResultProblems(r);
              if (problems.length > 0) toast({ tone: "error", message: problems.join(" ") });
              else toast({ tone: "success", message: "Result saved." });
              onClose();
            },
          },
        )
      }
    />
  );
}

/** Scores that disagree with the recorded result, for the host to settle. */
export function ResultReviewPanel({ sessionId, reviews }: { sessionId: string; reviews: ResultReview[] }) {
  const action = useMatchAction(sessionId);
  const toast = useToast();
  const busy = action.isPending ? action.variables?.action : undefined;

  if (reviews.length === 0) return null;

  const settle = (review: ResultReview, decision: "approve" | "reject") =>
    action.mutate(
      { matchId: review.match_id, action: `submissions/${review.id}/review`, decision },
      {
        onSuccess: () =>
          toast({
            tone: "success",
            message: decision === "approve" ? "Result changed." : "The recorded result stays.",
          }),
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );

  const winner = (review: ResultReview, side: number | null) =>
    side === null ? "no winner" : `${teamName(side === 0 ? review.team_a : review.team_b, "a team")} won`;

  return (
    <section
      aria-labelledby="reviews-h"
      className="app-panel border-signal-amber/40 bg-signal-amber/[0.06] p-4 sm:p-5"
    >
      <h3 id="reviews-h" className="flex items-center gap-2 text-base font-bold">
        <AlertTriangle className="size-4 shrink-0 text-signal-amber" aria-hidden />
        Scores to check ({reviews.length})
      </h3>
      <p className="mt-1 text-sm text-line-dim">The recorded result stays until you decide.</p>
      <ul className="mt-3 grid gap-2.5 lg:grid-cols-2">
        {reviews.map((review) => {
          const isBusy = busy === `submissions/${review.id}/review`;
          return (
            <li key={review.id} className="rounded-xl border border-line/12 bg-court-surface p-3.5 text-sm">
              <p className="font-semibold break-words">
                {teamName(review.team_a, "Side A")} <span className="text-line-dim">vs</span>{" "}
                {teamName(review.team_b, "Side B")}
              </p>
              <dl className="mt-2 flex flex-col gap-1">
                <div>
                  <dt className="inline text-line-dim">Recorded: </dt>
                  <dd className="inline">
                    <strong className="tabular-nums">{review.recorded_score ?? "No score"}</strong>,{" "}
                    {winner(review, review.recorded_winner_side)}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-line-dim">{review.submitted_by} sent: </dt>
                  <dd className="inline">
                    <strong className="tabular-nums">{review.submitted_score ?? "No score"}</strong>,{" "}
                    {winner(review, review.submitted_winner_side)}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" disabled={action.isPending} onClick={() => settle(review, "reject")}>
                  Keep recorded
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={isBusy}
                  disabled={action.isPending}
                  onClick={() => settle(review, "approve")}
                >
                  <Check className="size-3.5" aria-hidden />
                  Use sent score
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A playoff match can't be cancelled, so the host picks who goes through. */
export function AdvanceTeamSheet({
  sessionId,
  match,
  onClose,
}: {
  sessionId: string;
  match: { id: string; team_a: Team; team_b: Team };
  onClose: () => void;
}) {
  const action = useMatchAction(sessionId);
  const toast = useToast();

  const advance = (side: 0 | 1) =>
    action.mutate(
      { matchId: match.id, action: "complete", walkover: true, winner_side: side },
      {
        onSuccess: (r) => {
          const problems = matchResultProblems(r);
          if (problems.length > 0) toast({ tone: "error", message: problems.join(" ") });
          else toast({ tone: "success", message: "The team goes through to the next round." });
          onClose();
        },
      },
    );

  return (
    <Sheet
      open
      onClose={onClose}
      title="Which team goes through?"
      description="Use this when the other team can't play. It's recorded as a walkover (W/O) and doesn't count in player records."
      footer={
        <div className="flex justify-end">
          <Button onClick={onClose}>Keep the match</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5">
        {([match.team_a, match.team_b] as const).map((team, side) => (
          <Button
            key={side}
            variant="secondary"
            className="w-full"
            disabled={action.isPending}
            onClick={() => advance(side === 0 ? 0 : 1)}
          >
            {teamName(team, side === 0 ? "Side A" : "Side B")}
          </Button>
        ))}
        {action.error && (
          <p role="alert" className="text-sm text-signal-red">
            {action.error.message}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** Lets a player or the scorer tell the host that an open play result is wrong. */
export function ReportResultButton({ match }: { match: MatchDetail }) {
  const [open, setOpen] = useState(false);
  const report = useReportResult(match.id, match.report ?? null);
  const toast = useToast();

  if (!match.report) return null;

  return (
    <div className="flex flex-col items-start gap-2">
      {match.report.pending && (
        <p className="text-sm text-line-dim">You sent a different score. The host will check it.</p>
      )}
      <Button size="sm" onClick={() => setOpen(true)}>
        {match.report.pending ? "Change the score I sent" : "Report a wrong score"}
      </Button>
      {open && (
        <ResultSheet
          open
          onClose={() => setOpen(false)}
          title="What was the right score?"
          description="The host checks it. The recorded result stays until then."
          teamA={match.teams[0]}
          teamB={match.teams[1]}
          score={match.score}
          winnerSide={match.winner}
          submitLabel="Send to host"
          pending={report.isPending}
          error={report.error?.message}
          onSubmit={(result) =>
            report.mutate(result, {
              onSuccess: () => {
                toast({ tone: "success", message: "Sent to the host." });
                setOpen(false);
              },
            })
          }
        />
      )}
    </div>
  );
}
