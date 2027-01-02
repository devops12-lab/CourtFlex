import { useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft } from "lucide-react";
import { useFeed, useFeedOptions, useFeedPost, useMarkFeedSeen, useMe } from "@courtflex/api";
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, useOnline } from "@courtflex/ui";
import { usePageRecord } from "../usePageRecord";
import { FeedPlaceProvider, useFeedPlace, type FeedPlace } from "./feed-context";
import { PostCard, signInFor } from "./PostCard";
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

/** The community feed: live advertisements posted as CourtFlex Official, visible to everyone. */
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
  const feed = useFeed();
  const online = useOnline();
  const posts = feed.data?.pages.flatMap((page) => page.data) ?? [];
  // Once the advertisements are on screen they're no longer new: clear the Feed tab's count.
  const { mutate: markFeedSeen } = useMarkFeedSeen();
  const markedSeen = useRef(false);
  useEffect(() => {
    if (!isSignedIn || !online || !feed.isSuccess || markedSeen.current) return;
    markedSeen.current = true;
    markFeedSeen();
  }, [isSignedIn, online, feed.isSuccess, markFeedSeen]);

  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = feed;

  // The next page loads a little before the end is reached. The button stays for keyboards.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = end.current;
    if (!node || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <PageHeader
        title="Community feed"
        description="Featured announcements, events and offers from CourtFlex. React, comment and share."
        actions={
          !isSignedIn ? (
            <Link
              to={signInFor()}
              className="inline-flex h-11 items-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
            >
              Sign in to react and comment
            </Link>
          ) : undefined
        }
      />

      {feed.isPending ? (
        <div
          className="flex flex-col gap-4"
          role="status"
          aria-busy="true"
          aria-label="Loading advertisements"
        >
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-3xl" />
          ))}
        </div>
      ) : feed.error && posts.length === 0 ? (
        <ErrorState message={feed.error.message} onRetry={() => void feed.refetch()} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No advertisements yet"
          body="Featured announcements, events and offers will show here."
        />
      ) : (
        <>
          <div className="flex flex-col gap-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
          <div ref={end}>
            {isFetchNextPageError && (
              <p role="alert" className="mb-2 text-center text-sm text-line-dim">
                Couldn't load more advertisements.
              </p>
            )}
            {hasNextPage ? (
              <Button className="w-full" loading={isFetchingNextPage} onClick={() => void fetchNextPage()}>
                Show more
              </Button>
            ) : (
              <p className="py-2 text-center text-sm text-line-dim">That's everything.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** One post with its comments: where shared links and notifications lead. */
export function FeedPostPage(props: CommunityFeedProps) {
  const place = usePlace(props);
  const postId = usePageRecord("feed", useParams().postId) ?? "";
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
