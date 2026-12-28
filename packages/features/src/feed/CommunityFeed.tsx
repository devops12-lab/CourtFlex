import { useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft } from "lucide-react";
import {
  useAdvertisements,
  useFeedOptions,
  useFeedPost,
  useMarkFeedSeen,
  useMe,
} from "@courtflex/api";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  useOnline,
} from "@courtflex/ui";
import { FeedPlaceProvider, useFeedPlace, type FeedPlace } from "./feed-context";
import { PostCard, SponsoredCard } from "./PostCard";
import { PostComments } from "./PostComments";

export interface CommunityFeedProps {
  /** Where the feed lives in this app. "/feed" in the player app. */
  basePath?: string;
  /** Set in the venue portal, which is a separate app from the player pages. */
  isSeparateApp?: boolean;
}

function usePlace({ basePath = "/feed", isSeparateApp = false }: CommunityFeedProps): FeedPlace {
  const me = useMe();
  return {
    basePath,
    isSeparateApp,
    isSignedIn: !!me.data,
    canOpenProfiles:
      !isSeparateApp &&
      !!me.data &&
      (me.data.is_organizer || me.data.memberships.length === 0) &&
      me.data.global_roles.length === 0,
  };
}

/** The community feed: live advertisements visible to everyone. */
export function CommunityFeedPage(props: CommunityFeedProps) {
  const place = usePlace(props);
  return (
    <FeedPlaceProvider value={place}>
      <Feed />
    </FeedPlaceProvider>
  );
}

function Feed() {
  const { isSignedIn } = useFeedPlace();
  const ads = useAdvertisements();
  const online = useOnline();
  const items = ads.data ?? [];
  // Once the advertisements are on screen they're no longer new: clear the Feed tab's count.
  const { mutate: markFeedSeen } = useMarkFeedSeen();
  const markedSeen = useRef(false);
  useEffect(() => {
    if (!isSignedIn || !online || !ads.isSuccess || markedSeen.current) return;
    markedSeen.current = true;
    markFeedSeen();
  }, [isSignedIn, online, ads.isSuccess, markFeedSeen]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <PageHeader
        title="Community feed"
        description="Featured announcements, events and offers from CourtFlex."
      />

      {ads.isPending ? (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading advertisements">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-3xl" />
          ))}
        </div>
      ) : ads.error && items.length === 0 ? (
        <ErrorState message={ads.error.message} onRetry={() => void ads.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No advertisements yet"
          body="Featured announcements, events and offers will show here."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((ad) => (
            <SponsoredCard key={ad.id} ad={ad} />
          ))}
        </div>
      )}
    </div>
  );
}

/** One post with its comments: where shared links and notifications lead. */
export function FeedPostPage(props: CommunityFeedProps) {
  const place = usePlace(props);
  const { postId = "" } = useParams();
  return (
    <FeedPlaceProvider value={place}>
      <SinglePost key={postId} id={postId} />
    </FeedPlaceProvider>
  );
}

function SinglePost({ id }: { id: string }) {
  const { basePath, isSignedIn } = useFeedPlace();
  const post = useFeedPost(id);
  const options = useFeedOptions(isSignedIn);
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Link
        to={basePath}
        className="tap inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-line-dim hover:text-line"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Community feed
      </Link>
      <h1 className="sr-only">{post.data ? `Post by ${post.data.author.name}` : "Post"}</h1>
      {post.isPending ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : post.error ? (
        <ErrorState message={post.error.message} onRetry={() => void post.refetch()} />
      ) : (
        <>
          <PostCard post={post.data} isOpenPage onDeleted={() => navigate(basePath, { replace: true })} />
          {post.data.status === "published" && (
            <PostComments post={post.data} blockedReason={options.data?.blocked_reason ?? null} />
          )}
        </>
      )}
    </div>
  );
}
