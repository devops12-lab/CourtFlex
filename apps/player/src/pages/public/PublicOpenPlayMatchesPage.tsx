import { useParams, useSearchParams } from "react-router";
import { usePublicOpenPlayBracket } from "@courtflex/api";
import { OpenPlayMatchBoard, useSeo } from "@courtflex/features";
import { ErrorState, Skeleton } from "@courtflex/ui";

export function PublicOpenPlayMatchesPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? undefined;
  const query = usePublicOpenPlayBracket(slug, token);

  useSeo({
    title: query.data
      ? `${query.data.session.title} — Live Open Play | CourtFlex`
      : "Live Open Play Scoreboard | CourtFlex",
    description: query.data
      ? `Follow live court assignments, scores, and rotation queue for ${query.data.session.title} at ${query.data.session.venue.name}.`
      : "Follow live Open Play matches and court queues on CourtFlex.",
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
          message={query.error?.message ?? "This Open Play scoreboard is unavailable or private."}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <OpenPlayMatchBoard data={query.data} canManage={false} onRefresh={() => void query.refetch()} />
    </div>
  );
}
