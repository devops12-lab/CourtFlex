import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ChevronLeft, PenLine } from "lucide-react";
import {
  feedCategories,
  useAdvertisements,
  useFeed,
  useFeedOptions,
  useFeedPost,
  useMarkFeedSeen,
  useMe,
} from "@courtflex/api";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  PageHeader,
  Select,
  Skeleton,
  useOnline,
} from "@courtflex/ui";
import { categoryLabels, withSponsored } from "./feed-rules";
import { FeedPlaceProvider, useFeedPlace, type FeedPlace } from "./feed-context";
import { PostCard, signInFor, SponsoredCard } from "./PostCard";
import { PostComments } from "./PostComments";
import { PostComposer } from "./PostComposer";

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

/** The community feed: posts from players, venues, clubs and CourtFlex. */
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
  const [params, setParams] = useSearchParams();
  const show = params.get("show") ?? "";
  const category = feedCategories.find((value) => value === show);
  const isMine = show === "mine" && isSignedIn;
  const feed = useFeed({ category, mine: isMine });
  const ads = useAdvertisements(!show);
  const options = useFeedOptions(isSignedIn);
  const online = useOnline();
  const [writing, setWriting] = useState(false);
  const posts = feed.data?.pages.flatMap((page) => page.data) ?? [];
  // Once the posts are on screen they're no longer new: clear the Feed tab's count.
  const { mutate: markFeedSeen } = useMarkFeedSeen();
  const markedSeen = useRef(false);
  useEffect(() => {
    if (!isSignedIn || !online || !feed.isSuccess || markedSeen.current) return;
    markedSeen.current = true;
    markFeedSeen();
  }, [isSignedIn, online, feed.isSuccess, markFeedSeen]);
  const items = withSponsored(posts, show ? [] : (ads.data ?? []));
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

  const canWrite = options.data?.can_write ?? false;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <PageHeader
        title="Community feed"
        description="Announcements, events and offers from CourtFlex. React, comment and share."
        actions={
          !isSignedIn ? (
            <Link
              to={signInFor()}
              className="inline-flex h-11 items-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
            >
              Sign in to react and comment
            </Link>
          ) : canWrite ? (
            // Only CourtFlex administrators write posts.
            <Button variant="primary" disabled={!online} onClick={() => setWriting(true)}>
              <PenLine className="size-4" aria-hidden />
              Write a post
            </Button>
          ) : undefined
        }
      />
      {options.data?.blocked_reason && (
        <p className="rounded-xl border border-signal-amber/40 bg-signal-amber/8 px-3 py-2 text-sm">
          {options.data.blocked_reason}
        </p>
      )}

      <Field label="Show" className="sm:w-56">
        {(p) => (
          <Select
            {...p}
            value={category ?? (isMine ? "mine" : "")}
            onChange={(e) => setParams(e.target.value ? { show: e.target.value } : {}, { replace: true })}
          >
            <option value="">All posts</option>
            {canWrite && <option value="mine">My posts</option>}
            {feedCategories.map((value) => (
              <option key={value} value={value}>
                {categoryLabels[value]}
              </option>
            ))}
          </Select>
        )}
      </Field>

      {feed.isPending ? (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading posts">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-3xl" />
          ))}
        </div>
      ) : feed.error && posts.length === 0 ? (
        <ErrorState message={feed.error.message} onRetry={() => void feed.refetch()} />
      ) : posts.length === 0 ? (
        <EmptyState
          title={isMine ? "You haven't posted yet" : show ? "Nothing here yet" : "No posts yet"}
          body={
            isMine
              ? "Your posts will be listed here."
              : show
                ? "Choose another type, or check back later."
                : "Posts from players, clubs and venues will show here."
          }
          action={show && !isMine ? <Button onClick={() => setParams({})}>Show all posts</Button> : undefined}
        />
      ) : (
        <>
          <div className="flex flex-col gap-4">
            {items.map((item) =>
              item.kind === "ad" ? (
                <SponsoredCard key={item.key} ad={item.ad} />
              ) : (
                <PostCard key={item.key} post={item.post} />
              ),
            )}
          </div>
          <div ref={end}>
            {isFetchNextPageError && (
              <p role="alert" className="mb-2 text-center text-sm text-line-dim">
                Couldn't load more posts.
              </p>
            )}
            {hasNextPage ? (
              <Button className="w-full" loading={isFetchingNextPage} onClick={() => void fetchNextPage()}>
                Show more posts
              </Button>
            ) : (
              <p className="py-2 text-center text-sm text-line-dim">That's everything.</p>
            )}
          </div>
        </>
      )}
      {options.data && (
        <PostComposer open={writing} onClose={() => setWriting(false)} options={options.data} />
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
