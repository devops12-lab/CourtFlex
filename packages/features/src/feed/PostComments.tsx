import { useState } from "react";
import { Link } from "react-router";
import type { FeedComment, FeedPost, FeedReply } from "@courtflex/api";
import { useAddComment, useDeleteComment, useEditComment, useFeedComments } from "@courtflex/api";
import {
  Button,
  ConfirmSheet,
  ErrorState,
  Field,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { PlayerAvatar } from "../avatar/PlayerAvatar";
import { exactTime, postedAt } from "./feed-rules";
import { useFeedPlace } from "./feed-context";
import { isOfficialAuthor, OfficialBadge, officialIcon } from "./OfficialAuthor";
import { signInFor } from "./PostCard";
import { ReportSheet, type ReportTarget } from "./ReportSheet";

const MAX_LENGTH = 1000;
const small = "tap min-h-11 px-1 text-xs font-semibold text-line-dim hover:text-line sm:min-h-8";

export function PostComments({ post, blockedReason }: { post: FeedPost; blockedReason: string | null }) {
  const { isSignedIn } = useFeedPlace();
  const list = useFeedComments(post.id, isSignedIn);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const remove = useDeleteComment(post.id);
  const toast = useToast();
  const comments = list.data?.pages.flatMap((page) => page.data) ?? [];

  if (!isSignedIn) {
    return (
      <section id="comments" className="app-card p-5 text-center">
        <h2 className="font-semibold">Join the conversation</h2>
        <p className="mt-1 text-sm text-line-dim">Sign in to read and write comments.</p>
        <Link
          to={signInFor(post.id)}
          className="mt-4 inline-flex h-11 items-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink hover:bg-ball-bright"
        >
          Sign in
        </Link>
      </section>
    );
  }

  const row = (comment: FeedReply) => (
    <CommentRow
      comment={comment}
      postId={post.id}
      canReply={!blockedReason}
      onReply={() => setReplyingTo(comment.id)}
      onDelete={() => setDeleting(comment.id)}
      onReport={() => setReporting({ type: "comment", id: comment.id })}
    />
  );
  const replyForm = (comment: FeedReply) =>
    replyingTo === comment.id && (
      <CommentForm
        postId={post.id}
        replyTo={comment}
        onDone={() => setReplyingTo(null)}
        onCancel={() => setReplyingTo(null)}
      />
    );

  return (
    <section id="comments" className="app-card p-4 sm:p-5" aria-labelledby="comments-title">
      <h2 id="comments-title" className="font-semibold">
        Comments <span className="text-line-dim tabular-nums">({post.comments_count})</span>
      </h2>
      {blockedReason ? (
        <p className="mt-3 rounded-xl border border-line/12 px-3 py-2 text-sm text-line-dim">
          {blockedReason}
        </p>
      ) : (
        <CommentForm postId={post.id} />
      )}

      {list.isPending ? (
        <div
          className="mt-5 flex flex-col gap-4"
          role="status"
          aria-busy="true"
          aria-label="Loading comments"
        >
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
      ) : list.error && comments.length === 0 ? (
        <div className="mt-5">
          <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
        </div>
      ) : comments.length === 0 ? (
        <p className="mt-5 text-sm text-line-dim">No comments yet.</p>
      ) : (
        <ol className="mt-5 flex flex-col gap-5">
          {comments.map((comment: FeedComment) => (
            <li key={comment.id}>
              {row(comment)}
              {replyForm(comment)}
              {comment.replies.length > 0 && (
                <ol className="mt-3 ml-4 flex flex-col gap-4 border-l border-line/12 pl-3 sm:ml-5 sm:pl-5">
                  {comment.replies.map((reply) => (
                    <li key={reply.id}>
                      {row(reply)}
                      {replyForm(reply)}
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
      {list.hasNextPage && (
        <Button
          className="mt-5 w-full"
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          Show more comments
        </Button>
      )}

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this comment?"
        body="You can't undo this. Replies to it stay."
        confirmLabel="Delete comment"
        pending={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast({ tone: "error", message: error.message }),
          })
        }
      />
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </section>
  );
}

function CommentRow({
  comment,
  postId,
  canReply,
  onReply,
  onDelete,
  onReport,
}: {
  comment: FeedReply;
  postId: string;
  canReply: boolean;
  onReply: () => void;
  onDelete: () => void;
  onReport: () => void;
}) {
  const [editing, setEditing] = useState(false);
  if (!comment.author) return <p className="text-sm text-line-dim italic">This comment was removed.</p>;
  if (editing) {
    return <EditComment comment={comment} postId={postId} onDone={() => setEditing(false)} />;
  }
  const { author } = comment;
  return (
    <div className="flex gap-3">
      <PlayerAvatar
        name={author.name}
        src={isOfficialAuthor(author) ? officialIcon : author.avatar_url}
        style={author.avatar_style}
        frame={author.avatar_frame}
        size="xs"
        preview={false}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{author.name}</span>
          {isOfficialAuthor(author) && <OfficialBadge />}{" "}
          <time
            dateTime={comment.created_at}
            title={exactTime(comment.created_at)}
            className="text-xs text-line-dim"
          >
            {postedAt(comment.created_at)}
            {comment.edited_at && " · Edited"}
          </time>
        </p>
        <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-line">{comment.body}</p>
        <div className="flex flex-wrap gap-x-3">
          {canReply && (
            <button type="button" className={small} aria-label={`Reply to ${author.name}`} onClick={onReply}>
              Reply
            </button>
          )}
          {comment.is_mine ? (
            <>
              {canReply && (
                <button type="button" className={small} onClick={() => setEditing(true)}>
                  Edit
                </button>
              )}
              <button type="button" className={small} onClick={onDelete}>
                Delete
              </button>
            </>
          ) : (
            <button
              type="button"
              className={small}
              aria-label={`Report ${author.name}'s comment`}
              onClick={onReport}
            >
              Report
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CommentForm({
  postId,
  replyTo,
  onDone,
  onCancel,
}: {
  postId: string;
  replyTo?: FeedReply;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState("");
  const add = useAddComment(postId);
  const online = useOnline();
  return (
    <form
      className="mt-3 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate(
          { body: body.trim(), reply_to: replyTo?.id },
          {
            onSuccess: () => {
              setBody("");
              onDone?.();
            },
          },
        );
      }}
    >
      <Field
        label={replyTo?.author ? `Reply to ${replyTo.author.name}` : "Add a comment"}
        error={add.error?.message}
      >
        {(props) => (
          <Textarea
            {...props}
            rows={2}
            maxLength={MAX_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          size="sm"
          type="submit"
          variant="primary"
          disabled={!body.trim() || !online}
          loading={add.isPending}
        >
          {replyTo ? "Reply" : "Comment"}
        </Button>
      </div>
    </form>
  );
}

function EditComment({
  comment,
  postId,
  onDone,
}: {
  comment: FeedReply;
  postId: string;
  onDone: () => void;
}) {
  const [body, setBody] = useState(comment.body);
  const edit = useEditComment(postId);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        edit.mutate({ id: comment.id, body: body.trim() }, { onSuccess: onDone });
      }}
    >
      <Field label="Edit your comment" error={edit.error?.message}>
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            maxLength={MAX_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" type="submit" variant="primary" disabled={!body.trim()} loading={edit.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}
