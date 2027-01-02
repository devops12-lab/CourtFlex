import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  CalendarDays,
  Ellipsis,
  Flag,
  HandHeart,
  Heart,
  type LucideIcon,
  MapPin,
  MessageCircle,
  PartyPopper,
  Pencil,
  Pin,
  Share2,
  SmilePlus,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import type { AdvertisementBanner, FeedPost, FeedReaction } from "@courtflex/api";
import {
  feedReactions,
  useDeletePost,
  useEditPost,
  useReactToPost,
  useSharePost,
  pagePath,
  pageAddress,
} from "@courtflex/api";
import {
  Button,
  cn,
  ConfirmSheet,
  Field,
  Sheet,
  Textarea,
  useImageLightbox,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { PlayerAvatar } from "../avatar/PlayerAvatar";
import {
  categoryLabels,
  exactTime,
  isPromotion,
  postedAt,
  reactionLabels,
  statusNote,
  taggedRoleLabels,
} from "./feed-rules";
import { SiteLink, useFeedPlace } from "./feed-context";
import { isOfficialAuthor, OfficialBadge, officialIcon } from "./OfficialAuthor";
import { ReportSheet, type ReportTarget } from "./ReportSheet";

const action =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-line-dim transition-colors hover:bg-court-raised/60 hover:text-line disabled:opacity-60";
const tag = "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap";

/** A small line of text that still has room for a thumb. */
const byline = "relative after:absolute after:-inset-x-1 after:-inset-y-2";

const reactionIcons: Record<FeedReaction, LucideIcon> = {
  like: ThumbsUp,
  love: Heart,
  celebrate: PartyPopper,
  support: HandHeart,
};

const asReaction = (value: string | null): FeedReaction | null =>
  (feedReactions as readonly string[]).includes(value ?? "") ? (value as FeedReaction) : null;

/** Where to send a visitor who tries to like or comment. They come back to the post. */
export const signInFor = (postId?: string) =>
  `/login?next=${encodeURIComponent(postId ? pagePath("feed", postId) : "/feed")}`;

export function PostCard({
  post,
  isOpenPage = false,
  onDeleted,
}: {
  post: FeedPost;
  /** On its own page the whole text shows and the comments are already below. */
  isOpenPage?: boolean;
  onDeleted?: () => void;
}) {
  const place = useFeedPlace();
  const online = useOnline();
  const toast = useToast();
  const react = useReactToPost(post.id);
  const recordShare = useSharePost(post.id);
  const [picking, setPicking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const isHidden = post.status === "hidden";
  const mine = asReaction(post.my_reaction);
  const isLiked = post.my_reaction !== null;
  const MyIcon = mine ? reactionIcons[mine] : ThumbsUp;
  const note = post.can_manage ? statusNote(post) : null;
  const isSponsored = post.is_sponsored || isPromotion(post.category);
  const isLong = !isOpenPage && (post.body.length > 420 || post.body.split("\n").length > 8);
  const permalink = `${place.basePath}/${pageAddress("feed", post.id)}`;

  const share = async () => {
    const url = `${window.location.origin}${pagePath("feed", post.id)}`;
    // Phones have their own share sheet; everywhere else the link is copied.
    const count = (channel: "native" | "copy_link") => {
      if (place.isSignedIn && online) recordShare.mutate(channel);
    };
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      // Closing the share sheet without picking an app isn't a share.
      await navigator
        .share({ title: post.title ?? "CourtFlex", url })
        .then(() => count("native"))
        .catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      count("copy_link");
      toast({ tone: "success", message: "Link copied." });
    } catch {
      toast({ tone: "error", message: `Couldn't copy the link. It's ${url}` });
    }
  };

  const reactionCount = `${post.reactions_count} ${post.reactions_count === 1 ? "reaction" : "reactions"}`;
  const likeLabel = mine
    ? `Remove your ${reactionLabels[mine].toLowerCase()} reaction, ${reactionCount}`
    : `Like, ${reactionCount}`;
  const setReaction = (type: FeedReaction | null) => {
    setPicking(false);
    react.mutate(type, { onError: (error) => toast({ tone: "error", message: error.message }) });
  };

  return (
    <article className="app-card overflow-hidden" aria-label={`Post by ${post.author.name}`}>
      <header className="flex items-start gap-3 px-4 pt-4 sm:px-5">
        <PlayerAvatar
          name={post.author.name}
          src={isOfficialAuthor(post.author) ? officialIcon : post.author.avatar_url}
          style={post.author.avatar_style}
          frame={post.author.avatar_frame}
          size="sm"
          preview={false}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold break-words">
            <AuthorName post={post} />
          </p>
          <p className="text-xs leading-5 text-line-dim">
            <Link
              to={permalink}
              title={exactTime(post.published_at)}
              className={cn(byline, "hover:text-line hover:underline")}
            >
              <time dateTime={post.published_at}>{postedAt(post.published_at)}</time>
            </Link>
            {post.advertiser && <span> · {post.advertiser}</span>}
            {post.edited_at && <span> · Edited</span>}
            {post.visibility === "members" && <span> · Members</span>}
            {post.visibility === "club" && <span> · Club only</span>}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {post.is_pinned && (
            <span className={cn(tag, "gap-1 border-ball/40 text-accent")}>
              <Pin className="size-3" aria-hidden />
              Pinned
            </span>
          )}
          <span
            className={cn(
              tag,
              isSponsored ? "border-signal-amber/45 text-signal-amber" : "border-line/15 text-line-dim",
            )}
          >
            {post.is_sponsored ? "Sponsored" : categoryLabels[post.category]}
          </span>
        </span>
        {place.isSignedIn && (
          <button
            type="button"
            aria-label={`More options for the post by ${post.author.name}`}
            aria-haspopup="dialog"
            onClick={() => setMenuOpen(true)}
            className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised/60 hover:text-line"
          >
            <Ellipsis className="size-5" aria-hidden />
          </button>
        )}
      </header>

      {isHidden && (
        <p className="mx-4 mt-3 rounded-xl border border-signal-amber/40 bg-signal-amber/8 px-3 py-2 text-sm sm:mx-5">
          CourtFlex hid this post, so only you can see it. Reason: {post.hidden_reason}
        </p>
      )}

      {note && (
        <p className="mx-4 mt-3 rounded-xl border border-line/15 bg-court-raised/40 px-3 py-2 text-sm text-line-dim sm:mx-5">
          {note}
        </p>
      )}

      <div className="px-4 pt-3 sm:px-5">
        {post.title && (
          <h2 className="mb-1 text-lg leading-snug font-bold break-words">
            {isOpenPage ? (
              post.title
            ) : (
              <Link to={permalink} className="hover:underline">
                {post.title}
              </Link>
            )}
          </h2>
        )}
        <p
          className={cn(
            "text-[0.95rem] leading-relaxed break-words whitespace-pre-line",
            isLong && "line-clamp-6",
          )}
        >
          {post.body}
        </p>
        {isLong && (
          <Link to={permalink} className="tap text-sm font-semibold text-accent hover:underline">
            Read more
          </Link>
        )}
      </div>

      {post.images.length > 0 && <Photos post={post} eager={isOpenPage} />}

      {post.cta && (
        <div className="px-4 pt-3 sm:px-5">
          {post.cta.url.startsWith("/") ? (
            <SiteLink
              to={post.cta.url}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
            >
              {post.cta.label}
              <ArrowUpRight className="size-4" aria-hidden />
            </SiteLink>
          ) : (
            <a
              href={post.cta.url}
              target="_blank"
              rel={post.is_sponsored ? "noopener noreferrer sponsored" : "noopener noreferrer"}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
            >
              {post.cta.label}
              <ArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
        </div>
      )}

      {post.tags.length > 0 && <TaggedPeople post={post} />}

      {(post.event || post.venue || post.court) && (
        <div className="flex flex-col gap-2 px-4 pt-3 sm:px-5">
          {post.event && (
            <SiteLink
              to={
                post.event.type === "tournament"
                  ? `/tournaments/${post.event.slug}`
                  : pagePath("sessions", post.event.id)
              }
              className="flex min-h-14 items-center gap-3 rounded-2xl border border-line/12 bg-court-raised/35 px-3 py-2 transition-colors hover:border-ball/40"
            >
              <CalendarDays className="size-5 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{post.event.title}</span>
                <span className="block truncate text-xs text-line-dim">
                  {post.event.type === "tournament" ? "Tournament" : "Open play"}
                  {post.event.has_ended
                    ? " · Ended"
                    : post.event.starts_at
                      ? ` · ${exactTime(post.event.starts_at)}`
                      : ""}
                </span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-line-dim" aria-hidden />
            </SiteLink>
          )}
          {(post.venue || post.court) && (
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-line-dim">
              <MapPin className="size-4 shrink-0" aria-hidden />
              {post.court && (
                <SiteLink
                  to={pagePath("courts", post.court.id)}
                  className="tap font-semibold text-accent hover:underline"
                >
                  {post.court.name}
                </SiteLink>
              )}
              {post.venue && (
                <SiteLink
                  to={`/venues/${post.venue.slug}`}
                  className="tap font-semibold text-accent hover:underline"
                >
                  {post.venue.name}
                </SiteLink>
              )}
            </p>
          )}
        </div>
      )}

      {!isHidden && (
        <footer className="mt-3 flex items-center gap-1 border-t border-line/10 px-2 py-1 sm:px-3">
          {place.isSignedIn ? (
            <>
              <button
                type="button"
                aria-pressed={isLiked}
                aria-label={likeLabel}
                disabled={!online}
                onClick={() => setReaction(isLiked ? null : "like")}
                className={cn(action, isLiked && "text-accent hover:text-accent")}
              >
                <MyIcon className={cn("size-5", mine === "love" && "fill-current")} aria-hidden />
                <span className="tabular-nums">{post.reactions_count}</span>
              </button>
              <button
                type="button"
                aria-label="Choose a reaction"
                aria-haspopup="dialog"
                disabled={!online}
                onClick={() => setPicking(true)}
                className={cn(action, "px-2")}
              >
                <SmilePlus className="size-5" aria-hidden />
              </button>
            </>
          ) : (
            <Link
              to={signInFor(post.id)}
              className={action}
              aria-label={`Sign in to react to this post, ${reactionCount}`}
            >
              <ThumbsUp className="size-5" aria-hidden />
              <span className="tabular-nums">{post.reactions_count}</span>
            </Link>
          )}
          <Link
            to={`${permalink}#comments`}
            className={action}
            aria-label={`Comments, ${post.comments_count}`}
          >
            <MessageCircle className="size-5" aria-hidden />
            <span className="tabular-nums">{post.comments_count}</span>
          </Link>
          {post.visibility !== "club" && (
            <button
              type="button"
              onClick={() => void share()}
              className={cn(action, "ml-auto")}
              aria-label={`Share, shared ${post.shares_count} ${post.shares_count === 1 ? "time" : "times"}`}
            >
              <Share2 className="size-5" aria-hidden />
              Share
              {post.shares_count > 0 && <span className="tabular-nums">{post.shares_count}</span>}
            </button>
          )}
        </footer>
      )}
      {isHidden && <div className="h-4" />}

      <Sheet open={picking} onClose={() => setPicking(false)} title="React to this post">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {feedReactions.map((type) => {
            const Icon = reactionIcons[type];
            const isMine = mine === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={isMine}
                onClick={() => setReaction(isMine ? null : type)}
                className={cn(
                  "flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border text-sm font-semibold transition-colors",
                  isMine
                    ? "border-ball/60 bg-ball/10 text-accent"
                    : "border-line/12 bg-court-raised/35 hover:border-line/30",
                )}
              >
                <Icon className="size-6" aria-hidden />
                {reactionLabels[type]}
                <span className="text-xs font-normal text-line-dim tabular-nums">
                  {post.reaction_counts[type]}
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Post options">
        <div className="flex flex-col gap-2">
          {post.can_manage ? (
            <>
              {!isHidden && (
                <Button
                  className="justify-start"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditing(true);
                  }}
                >
                  <Pencil className="size-4" aria-hidden />
                  Edit post
                </Button>
              )}
              <Button
                variant="danger"
                className="justify-start"
                onClick={() => {
                  setMenuOpen(false);
                  setDeleting(true);
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                Delete post
              </Button>
            </>
          ) : (
            <Button
              className="justify-start"
              onClick={() => {
                setMenuOpen(false);
                setReporting({ type: "post", id: post.id });
              }}
            >
              <Flag className="size-4" aria-hidden />
              Report post
            </Button>
          )}
        </div>
      </Sheet>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit post">
        <EditPost post={post} onDone={() => setEditing(false)} />
      </Sheet>
      <DeletePost post={post} open={deleting} onClose={() => setDeleting(false)} onDeleted={onDeleted} />
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </article>
  );
}

function AuthorName({ post }: { post: FeedPost }) {
  const { canOpenProfiles } = useFeedPlace();
  const { author } = post;
  const to =
    author.type === "venue" && author.slug
      ? `/venues/${author.slug}`
      : author.type === "club" && author.slug
        ? `/clubs/community/${author.slug}`
        : author.type === "user" && author.profile_open && canOpenProfiles
          ? pagePath("players", author.id)
          : null;
  if (isOfficialAuthor(author)) {
    return (
      <>
        {author.name}
        <OfficialBadge />
      </>
    );
  }
  return to ? (
    <SiteLink to={to} className={cn(byline, "hover:underline")}>
      {author.name}
    </SiteLink>
  ) : (
    <>{author.name}</>
  );
}

/** People the post mentions. Each name opens their page when they have a public one. */
function TaggedPeople({ post }: { post: FeedPost }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3 text-sm sm:px-5">
      <span className="text-line-dim">{post.is_sponsored ? "Sponsored by" : "With"}</span>
      {post.tags.map((person) => {
        const content = (
          <>
            <PlayerAvatar
              name={person.name}
              src={person.avatar_url}
              style={person.avatar_style}
              frame={person.avatar_frame}
              size="xs"
              preview={false}
            />
            <span className="truncate">{person.name}</span>
          </>
        );
        const label = `${person.name}, ${taggedRoleLabels[person.role]}${person.affiliation ? ` at ${person.affiliation}` : ""}`;
        const chip =
          "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-line/12 bg-court-raised/35 py-1 pr-3 pl-1 font-semibold";
        return person.link ? (
          <SiteLink
            key={person.id}
            to={person.link}
            className={cn(chip, "hover:border-ball/40")}
            aria-label={label}
          >
            {content}
          </SiteLink>
        ) : (
          <span key={person.id} className={chip} role="img" aria-label={label}>
            {content}
          </span>
        );
      })}
    </div>
  );
}

function Photos({ post, eager }: { post: FeedPost; eager: boolean }) {
  const { openImage } = useImageLightbox();
  const [first] = post.images;
  const isSingle = post.images.length === 1;
  return (
    <div className={cn("mt-3 grid gap-0.5", !isSingle && "grid-cols-2")}>
      {post.images.map((image, index) => (
        <button
          key={image.url}
          type="button"
          aria-label={`Open photo ${index + 1} of ${post.images.length}`}
          onClick={() => openImage({ src: image.url, alt: `Photo by ${post.author.name}` })}
          className={cn(
            "relative block overflow-hidden bg-court-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ball",
            !isSingle && "aspect-square",
            post.images.length === 3 && index === 0 && "col-span-2 aspect-[2/1]",
          )}
          // The room is kept before the photo loads, so nothing below it jumps.
          style={
            isSingle && first
              ? { aspectRatio: String(Math.max(0.8, Math.min(2, first.width / first.height))) }
              : undefined
          }
        >
          <img
            src={image.url}
            alt=""
            width={image.width}
            height={image.height}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            className="size-full object-cover"
          />
        </button>
      ))}
    </div>
  );
}

function EditPost({ post, onDone }: { post: FeedPost; onDone: () => void }) {
  const [body, setBody] = useState(post.body);
  const edit = useEditPost(post.id);
  const toast = useToast();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        edit.mutate(body.trim(), {
          onSuccess: () => {
            toast({ tone: "success", message: "Post saved." });
            onDone();
          },
        });
      }}
    >
      <Field label="Your post" error={edit.error?.message}>
        {(props) => (
          <Textarea
            {...props}
            rows={7}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!body.trim()} loading={edit.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}

function DeletePost({
  post,
  open,
  onClose,
  onDeleted,
}: {
  post: FeedPost;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const remove = useDeletePost(post.id);
  const toast = useToast();
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title="Delete this post?"
      body="Its photos, likes and comments go with it. You can't undo this."
      confirmLabel="Delete post"
      pending={remove.isPending}
      onConfirm={() =>
        remove.mutate(undefined, {
          onSuccess: () => {
            toast({ tone: "success", message: "Post deleted." });
            onClose();
            onDeleted?.();
          },
          onError: (error) => toast({ tone: "error", message: error.message }),
        })
      }
    />
  );
}

/** A paid banner between posts. It can't be liked or commented on, and says it is sponsored. */
export function SponsoredCard({ ad }: { ad: AdvertisementBanner }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const content = (
    <>
      {ad.image_url && !photoFailed && (
        <img
          src={ad.image_url}
          onError={() => setPhotoFailed(true)}
          alt=""
          loading="lazy"
          decoding="async"
          className="aspect-video w-full object-cover"
        />
      )}
      <span className="flex flex-col gap-1 px-4 py-3 sm:px-5">
        <span className="font-semibold">{ad.title}</span>
        {ad.tagline && <span className="text-sm text-line-dim">{ad.tagline}</span>}
        {ad.link_url && (
          <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-accent">
            {ad.cta_label}
            <ArrowUpRight className="size-4" aria-hidden />
          </span>
        )}
      </span>
    </>
  );
  return (
    <aside className="app-card overflow-hidden border-signal-amber/35" aria-label="Sponsored">
      <p className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs text-line-dim sm:px-5">
        <span className={cn(tag, "border-signal-amber/45 bg-signal-amber/10 text-signal-amber")}>
          Sponsored
        </span>
        {ad.advertiser}
      </p>
      {!ad.link_url ? (
        <div className="flex flex-col">{content}</div>
      ) : ad.link_url.startsWith("/") ? (
        <SiteLink to={ad.link_url} className="flex flex-col">
          {content}
        </SiteLink>
      ) : (
        <a href={ad.link_url} target="_blank" rel="noopener noreferrer sponsored" className="flex flex-col">
          {content}
        </a>
      )}
    </aside>
  );
}
