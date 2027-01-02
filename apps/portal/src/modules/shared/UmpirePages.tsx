import { useParams } from "react-router";
import { CourtScorerRedirect, UmpireDashboard } from "@courtflex/features";

export function PortalCourtScorerRedirect() {
  const { clubSlug = "" } = useParams();
  return (
    <CourtScorerRedirect
      basePrefix={`/v/${clubSlug}`}
      sessionPath={(sid) => `/v/${clubSlug}/open-play/${sid}`}
    />
  );
}

export function PortalUmpirePage() {
  const { clubSlug = "" } = useParams();
  return <UmpireDashboard basePrefix={`/v/${clubSlug}`} />;
}
