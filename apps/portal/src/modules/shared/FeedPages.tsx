import { useParams } from "react-router";
import { CommunityFeedPage, FeedPostPage } from "@courtflex/features";

/** The same feed players see. Its links to courts and events open the player app. */
export function PortalFeedPage() {
  const { clubSlug = "" } = useParams();
  return <CommunityFeedPage basePath={`/v/${clubSlug}/feed`} isSeparateApp />;
}

export function PortalFeedPostPage() {
  const { clubSlug = "" } = useParams();
  return <FeedPostPage basePath={`/v/${clubSlug}/feed`} isSeparateApp />;
}
