import { useParams, useSearchParams } from "react-router";
import { usePublicTournamentBracket } from "@courtflex/api";
import { TournamentBracketBoard, useSeo } from "@courtflex/features";
import { ErrorState, Skeleton } from "@courtflex/ui";

export function PublicTournamentBracketPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? undefined;
  const query = usePublicTournamentBracket(slug, token);

  useSeo({
    title: query.data
      ? `${query.data.tournament.name} — Live Bracket | CourtFlex`
      : "Live Tournament Bracket | CourtFlex",
    description: query.data
      ? `Follow live scores, brackets, and standings for ${query.data.tournament.name} at ${query.data.tournament.venue.name}.`
      : "Follow live pickleball tournament brackets and scores on CourtFlex.",
    // The same event as its tournament page, so search engines keep that one.
    canonicalPath: `/tournaments/${slug}`,
    noIndex: !query.data || !!token,
  });

  if (query.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <div className="mx-auto max-w-xl pt-12">
        <ErrorState
          message={query.error?.message ?? "This tournament bracket is unavailable or private."}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <TournamentBracketBoard data={query.data} canManage={false} onRefresh={() => void query.refetch()} />
    </div>
  );
}
