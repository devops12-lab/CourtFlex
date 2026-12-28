import { useEffect, useRef, useState } from "react";
import { Megaphone, MessageCircle } from "lucide-react";
import type { EventMessage, EventType } from "@courtflex/api";
import {
  useEventMessages,
  useMuteInEvent,
  usePostEventMessage,
  useReadEventMessages,
  useRemoveEventMessage,
  useRestoreEventMessage,
} from "@courtflex/api";
import { Button, cn, ErrorState, Field, Sheet, Skeleton, Textarea, useOnline, useToast } from "@courtflex/ui";
import { PlayerAvatar } from "../avatar/PlayerAvatar";
import { exactTime, postedAt } from "../feed/feed-rules";

const MAX_LENGTH = 1000;
const small = "tap min-h-11 px-1 text-xs font-semibold text-line-dim hover:text-line sm:min-h-8";

/**
 * Messages between the people in an event, the host's announcements, and what
 * changed. People outside the event see announcements and changes only.
 */
export function EventDiscussion({
  type,
  eventId,
  openAtStart = false,
  className,
}: {
  type: EventType;
  eventId: string;
  /** Opened from a notice about an announcement. */
  openAtStart?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(openAtStart);
  const list = useEventMessages(type, eventId);
  const { mutate: markRead } = useReadEventMessages(type, eventId);
  const sectionRef = useRef<HTMLElement>(null);
  const meta = list.data?.pages[0]?.meta;
  const messages = list.data?.pages.flatMap((page) => page.data) ?? [];
  const newest = messages[0]?.id;
  const unread = meta?.unread ?? 0;

  useEffect(() => {
    if (openAtStart) sectionRef.current?.scrollIntoView({ block: "start" });
  }, [openAtStart]);

  // Reading is being on screen: the count clears while the discussion is open.
  useEffect(() => {
    if (open && newest && unread > 0) markRead(newest);
  }, [open, newest, unread, markRead]);

  return (
    <section
      ref={sectionRef}
      id="discussion"
      aria-labelledby="discussion-h"
      className={cn("app-panel min-w-0 scroll-mt-24 p-4 sm:p-5", className)}
    >
      <div className="flex items-center gap-3">
        <MessageCircle className="size-4 shrink-0 text-accent" aria-hidden />
        <h2 id="discussion-h" className="min-w-0 flex-1 text-base font-bold tracking-[-0.02em]">
          Discussion
          {!open && unread > 0 && (
            <span
              role="status"
              aria-label={`${unread} unread ${unread === 1 ? "message" : "messages"}`}
              className="ml-2 inline-grid h-5 min-w-5 place-items-center rounded-full bg-ball px-1.5 align-middle text-2xs font-extrabold text-ball-ink tabular-nums"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </h2>
        <Button size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Open"}
        </Button>
      </div>

      {open && (
        <div className="mt-4 flex flex-col gap-4">
          {meta &&
            (meta.can_post ? (
              <MessageForm type={type} eventId={eventId} canAnnounce={meta.can_announce} />
            ) : (
              <p className="rounded-xl border border-line/12 px-3 py-2 text-sm text-line-dim">
                {meta.blocked_reason}
              </p>
            ))}
          {list.isPending ? (
            <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading messages">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-14 rounded-xl" />
              ))}
            </div>
          ) : list.error && messages.length === 0 ? (
            <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
          ) : messages.length === 0 ? (
            <p className="text-sm text-line-dim">
              {meta?.is_member ? "No messages yet." : "No announcements yet."}
            </p>
          ) : (
            <ol className="flex flex-col gap-4" aria-label="Messages, newest first">
              {messages.map((message) => (
                <li key={message.id}>
                  <MessageRow
                    type={type}
                    eventId={eventId}
                    message={message}
                    isHost={meta?.can_announce ?? false}
                  />
                </li>
              ))}
            </ol>
          )}
          {list.hasNextPage && (
            <Button loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              Show older messages
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function MessageForm({
  type,
  eventId,
  canAnnounce,
}: {
  type: EventType;
  eventId: string;
  canAnnounce: boolean;
}) {
  const [body, setBody] = useState("");
  const [announce, setAnnounce] = useState(false);
  const post = usePostEventMessage(type, eventId);
  const online = useOnline();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        post.mutate(
          { body: body.trim(), kind: announce ? "announcement" : "message" },
          {
            onSuccess: () => {
              setBody("");
              setAnnounce(false);
            },
          },
        );
      }}
    >
      <Field label="Write a message" error={post.error?.message}>
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            maxLength={MAX_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {canAnnounce ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={announce}
              onChange={(e) => setAnnounce(e.target.checked)}
              className="size-4 accent-(--color-ball)"
            />
            Announce it and notify every player
          </label>
        ) : (
          <span />
        )}
        <Button
          size="sm"
          type="submit"
          variant="primary"
          disabled={!body.trim() || !online}
          loading={post.isPending}
        >
          {announce ? "Announce" : "Send"}
        </Button>
      </div>
    </form>
  );
}

function MessageRow({
  type,
  eventId,
  message: m,
  isHost,
}: {
  type: EventType;
  eventId: string;
  message: EventMessage;
  isHost: boolean;
}) {
  const [removing, setRemoving] = useState(false);
  const remove = useRemoveEventMessage(type, eventId);
  const restore = useRestoreEventMessage(type, eventId);
  const mute = useMuteInEvent(type, eventId);
  const toast = useToast();
  const failed = (error: Error) => toast({ tone: "error", message: error.message });
  const time = (
    <time dateTime={m.at} title={exactTime(m.at)} className="text-xs text-line-dim">
      {postedAt(m.at)}
    </time>
  );

  if (m.body === null) return <p className="text-sm text-line-dim italic">This message was removed.</p>;
  if (m.kind === "update" || !m.author) {
    return (
      <p className="border-l-2 border-line/20 pl-3 text-sm text-line-dim">
        {m.body} {time}
      </p>
    );
  }

  const { author } = m;
  return (
    <div
      className={cn(
        "flex gap-3",
        m.kind === "announcement" && "rounded-xl border border-ball/35 bg-ball/8 p-3",
        m.status === "hidden" && "opacity-70",
      )}
    >
      <PlayerAvatar
        name={author.name}
        src={author.avatar_url}
        style={author.avatar_style}
        frame={author.avatar_frame}
        size="xs"
        preview={false}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-semibold">{author.name}</span>
          {m.is_host && <span className="text-xs font-semibold text-accent">Host</span>}
          {m.kind === "announcement" && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
              <Megaphone className="size-3" aria-hidden />
              Announcement
            </span>
          )}
          {time}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-line">{m.body}</p>
        {m.status === "hidden" && (
          <p className="mt-1 text-xs text-signal-amber">
            Hidden by the host{m.hidden_reason ? `: ${m.hidden_reason}` : "."}
          </p>
        )}
        <div className="flex flex-wrap gap-x-3">
          {m.can_remove && (
            <button
              type="button"
              className={small}
              onClick={() =>
                m.is_mine ? remove.mutate({ id: m.id }, { onError: failed }) : setRemoving(true)
              }
            >
              {m.is_mine ? "Delete" : "Hide"}
            </button>
          )}
          {isHost && m.status === "hidden" && (
            <button type="button" className={small} onClick={() => restore.mutate(m.id, { onError: failed })}>
              Show again
            </button>
          )}
          {isHost && !m.is_mine && !m.is_host && (
            <button
              type="button"
              className={small}
              onClick={() =>
                mute.mutate(
                  { userId: author.id, muted: !m.is_author_muted },
                  {
                    onError: failed,
                    onSuccess: () =>
                      toast({
                        tone: "success",
                        message: m.is_author_muted
                          ? `${author.name} can write here again.`
                          : `${author.name} can read but no longer write here.`,
                      }),
                  },
                )
              }
            >
              {m.is_author_muted ? "Let them write" : "Stop them writing"}
            </button>
          )}
        </div>
      </div>
      <HideSheet
        open={removing}
        name={author.name}
        pending={remove.isPending}
        onClose={() => setRemoving(false)}
        onHide={(reason) =>
          remove.mutate({ id: m.id, reason }, { onError: failed, onSuccess: () => setRemoving(false) })
        }
      />
    </div>
  );
}

function HideSheet({
  open,
  name,
  pending,
  onClose,
  onHide,
}: {
  open: boolean;
  name: string;
  pending: boolean;
  onClose: () => void;
  onHide: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Hide ${name}'s message?`}
      description="Other players won't see it. You can show it again later."
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Keep it</Button>
          <Button variant="danger" loading={pending} onClick={() => onHide(reason)}>
            Hide message
          </Button>
        </div>
      }
    >
      <Field label="Reason (optional)" hint={`${name} sees it.`}>
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </Field>
    </Sheet>
  );
}
