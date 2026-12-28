import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ExternalLink, Images, Pin, Plus } from "lucide-react";
import type { ModeratedSubject, ReportedSubject } from "@courtflex/api";
import {
  formatDateShort,
  useEditPost,
  useFeedPost,
  useDismissReports,
  useFeedHistory,
  useFeedReports,
  useFeedRestrictions,
  useLiftFeedRestriction,
  useModeratedPosts,
  useModerateFeed,
  useRestrictFromFeed,
} from "@courtflex/api";
import {
  Button,
  cn,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Segmented,
  Select,
  Sheet,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { categoryLabels, reportReasons } from "@courtflex/features";
import { FeedPostEditor } from "./FeedPostEditor";
import { PAGE_SIZE, Pager, usePageParam } from "../../shared/pagination";
import { ago, TZ } from "../../shared/time";

const views = [
  { value: "posts", label: "Posts" },
  { value: "reports", label: "Reports" },
  { value: "restricted", label: "Restricted" },
  { value: "history", label: "History" },
] as const;
type View = (typeof views)[number]["value"];

const linkButton =
  "inline-flex h-11 items-center gap-2 rounded-full border border-line-faint bg-court-surface px-5 text-sm font-semibold hover:bg-court-raised";

export function CommunityFeedPage() {
  const [params, setParams] = useSearchParams();
  const view: View = views.find((row) => row.value === params.get("view"))?.value ?? "posts";
  const [writing, setWriting] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Community feed"
        description="Write, schedule and pin CourtFlex posts, tag people, and moderate what others comment."
        actions={
          <>
            <Button variant="primary" onClick={() => setWriting(true)}>
              <Plus className="size-4" aria-hidden />
              New post
            </Button>
            <Link to="/advertisements" className={linkButton}>
              <Images className="size-4" aria-hidden />
              Advertisements
            </Link>
            <a href="/feed" className={linkButton}>
              <ExternalLink className="size-4" aria-hidden />
              Open the feed
            </a>
          </>
        }
      />
      <Segmented
        label="Show"
        value={view}
        onChange={(next) => setParams(next === "posts" ? {} : { view: next })}
        options={[...views]}
        className="max-w-xl"
      />
      {view === "reports" && <Reports />}
      {view === "posts" && <Posts />}
      {view === "restricted" && <Restricted />}
      {view === "history" && <History />}
      <Sheet
        open={writing}
        onClose={() => setWriting(false)}
        title="New post"
        description="Posted as CourtFlex. Players, owners, staff and organizers can react, comment and share."
      >
        {writing && <FeedPostEditor onDone={() => setWriting(false)} />}
      </Sheet>
    </div>
  );
}

interface ListState<T> {
  isPending: boolean;
  error: Error | null;
  refetch: () => unknown;
  data: { data: T[]; meta: { page: number; pages: number; total: number } } | undefined;
}

/** Loading, failed, empty, then the rows and their pages: the same for every view. */
function List<T>({
  list,
  unit,
  empty,
  children,
}: {
  list: ListState<T>;
  unit: string;
  empty: { title: string; body: string };
  children: (row: T) => React.ReactNode;
}) {
  const { setPage } = usePageParam();
  if (list.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label={`Loading ${unit}`}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }
  if (list.error || !list.data) {
    return <ErrorState message={list.error?.message ?? "Try again."} onRetry={() => void list.refetch()} />;
  }
  const { data, meta } = list.data;
  if (data.length === 0) return <EmptyState {...empty} />;
  const from = (meta.page - 1) * PAGE_SIZE + 1;
  return (
    <>
      <ul className="flex flex-col gap-3">{data.map(children)}</ul>
      <Pager
        page={meta.page}
        pages={meta.pages}
        total={meta.total}
        from={from}
        to={from + data.length - 1}
        unit={unit}
        onPage={setPage}
        label={`Pages of ${unit}`}
      />
    </>
  );
}

function Reports() {
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const { page, setPage } = usePageParam();
  const list = useFeedReports(status, page);
  const dismiss = useDismissReports();
  const toast = useToast();

  const keep = ({ subject }: ReportedSubject) =>
    dismiss.mutate(
      { subject_type: subject.type, subject_id: subject.id },
      {
        onSuccess: () => toast({ tone: "success", message: `Reports closed. The ${subject.type} stays up.` }),
        onError: (error) => toast({ tone: "error", message: error.message }),
      },
    );

  return (
    <>
      <Field label="Reports" className="sm:w-56">
        {(p) => (
          <Select
            {...p}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "open" | "resolved");
              setPage(1);
            }}
          >
            <option value="open">Waiting for review</option>
            <option value="resolved">Reviewed</option>
          </Select>
        )}
      </Field>
      <List
        list={list}
        unit="reports"
        empty={
          status === "open"
            ? { title: "No reports to review", body: "Reported posts and comments will show here." }
            : { title: "No reviewed reports", body: "Reports you close will show here." }
        }
      >
        {(row) => (
          <SubjectCard key={`${row.subject.type}-${row.subject.id}`} subject={row.subject}>
            <div className="mt-3 rounded-xl bg-court-raised/40 px-3 py-2 text-sm">
              <p className="font-semibold">
                {row.reports_count} {row.reports_count === 1 ? "report" : "reports"}
                <span className="font-normal text-line-dim">, last one {ago(row.last_reported_at)}</span>
              </p>
              <ul className="mt-1 flex flex-col gap-1 text-line-dim">
                {row.reports.map((report) => (
                  <li key={report.id} className="break-words">
                    {reportReasons[report.reason]}, from {report.reporter.name}
                    {report.details && <>: “{report.details}”</>}
                  </li>
                ))}
              </ul>
            </div>
            {status === "open" && (
              <Button size="sm" loading={dismiss.isPending} onClick={() => keep(row)}>
                Keep {row.subject.type}
              </Button>
            )}
          </SubjectCard>
        )}
      </List>
    </>
  );
}

function Posts() {
  const { page, setPage } = usePageParam();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const list = useModeratedPosts(search, status, page);
  return (
    <>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(text.trim());
          setPage(1);
        }}
      >
        <Field label="Words or author" className="min-w-0 flex-1 basis-56 sm:max-w-sm">
          {(p) => (
            <Input
              {...p}
              type="search"
              maxLength={100}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
        </Field>
        <Field label="Status" className="w-40">
          {(p) => (
            <Select
              {...p}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="published">Live</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Drafts</option>
              <option value="expired">Ended</option>
              <option value="archived">Archived</option>
              <option value="hidden">Hidden</option>
            </Select>
          )}
        </Field>
        <Button type="submit">Search</Button>
      </form>
      <List
        list={list}
        unit="posts"
        empty={{ title: "No posts found", body: "Try other words, or another status." }}
      >
        {(post) => <SubjectCard key={post.id} subject={post} />}
      </List>
    </>
  );
}

const statusLabels: Record<NonNullable<ModeratedSubject["display_status"]>, string> = {
  published: "Live",
  scheduled: "Scheduled",
  draft: "Draft",
  expired: "Ended",
  archived: "Archived",
  hidden: "Hidden",
  deleted: "Deleted",
};

/** One post or comment, with everything a moderator can do about it. */
function SubjectCard({ subject, children }: { subject: ModeratedSubject; children?: React.ReactNode }) {
  const [hiding, setHiding] = useState(false);
  const [restricting, setRestricting] = useState(false);
  const moderate = useModerateFeed();
  const toast = useToast();
  const [extra, ...actions] = Array.isArray(children) ? children : [children];

  const restore = () =>
    moderate.mutate(
      { type: subject.type, id: subject.id, action: "restore" },
      {
        onSuccess: () => toast({ tone: "success", message: `The ${subject.type} is showing again.` }),
        onError: (error) => toast({ tone: "error", message: error.message }),
      },
    );

  return (
    <li className="app-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="font-semibold">{subject.posted_as ?? subject.author?.name ?? "Former member"}</span>
        <span className="text-line-dim">
          {subject.type === "post" ? "Post" : "Comment"}
          {subject.posted_as && subject.author && ` by ${subject.author.name}`}
          {subject.created_at && `, ${ago(subject.created_at)}`}
        </span>
        {subject.is_pinned && (
          <span className="ml-auto inline-flex h-6 items-center gap-1 rounded-full border border-ball/40 px-2.5 text-xs font-semibold text-accent">
            <Pin className="size-3" aria-hidden />
            Pinned
          </span>
        )}
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold",
            !subject.is_pinned && "ml-auto",
            (subject.display_status ?? subject.status) === "published"
              ? "border-field/60 text-success"
              : "border-line/20 text-line-dim",
          )}
        >
          {statusLabels[subject.display_status ?? subject.status]}
        </span>
      </div>
      {subject.type === "post" && (subject.title || subject.category) && (
        <p className="mt-2 text-sm">
          {subject.category && <span className="text-line-dim">{categoryLabels[subject.category]}</span>}
          {subject.title && <span className="font-semibold">{subject.category ? ` · ${subject.title}` : subject.title}</span>}
        </p>
      )}
      <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line">
        {subject.body || <span className="text-line-dim">The author deleted this.</span>}
      </p>
      {subject.images.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {subject.images.map((url, index) => (
            <img
              key={url}
              src={url}
              alt={`Attachment ${index + 1}`}
              loading="lazy"
              className="size-20 rounded-xl object-cover"
            />
          ))}
        </div>
      )}
      {subject.hidden_reason && (
        <p className="mt-2 text-sm text-line-dim">Hidden because: {subject.hidden_reason}</p>
      )}
      {subject.type === "post" && subject.reactions_count !== undefined && (
        <p className="mt-2 text-xs text-line-dim">
          {subject.reactions_count} reactions · {subject.comments_count ?? 0} comments · {subject.shares_count ?? 0} shares
          {subject.tags_count ? ` · ${subject.tags_count} tagged` : ""}
          {subject.display_status === "scheduled" && subject.published_at && ` · goes live ${formatDateShort(subject.published_at, TZ)}`}
          {subject.expires_at && ` · ends ${formatDateShort(subject.expires_at, TZ)}`}
        </p>
      )}
      {extra}
      <div className="mt-3 flex flex-wrap gap-2">
        {actions}
        {subject.type === "post" && subject.status !== "hidden" && subject.status !== "deleted" && (
          <PostManagement subject={subject} />
        )}
        {subject.status === "published" && (
          <Button size="sm" variant="danger" onClick={() => setHiding(true)}>
            Hide {subject.type}
          </Button>
        )}
        {subject.status === "hidden" && (
          <Button size="sm" loading={moderate.isPending} onClick={restore}>
            Show again
          </Button>
        )}
        {subject.author && (
          <Button size="sm" variant="ghost" onClick={() => setRestricting(true)}>
            Restrict {subject.author.name}
          </Button>
        )}
        {(subject.display_status ?? subject.status) === "published" && (
          <a
            href={`/feed/${subject.post_id}`}
            className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold text-accent hover:underline"
          >
            Open
          </a>
        )}
      </div>
      <Sheet
        open={hiding}
        onClose={() => setHiding(false)}
        title={`Hide this ${subject.type}?`}
        description="Nobody else will see it. You can show it again later."
      >
        <HideForm subject={subject} onDone={() => setHiding(false)} />
      </Sheet>
      {subject.author && (
        <Sheet
          open={restricting}
          onClose={() => setRestricting(false)}
          title={`Restrict ${subject.author.name}?`}
          description="They can still read, book and play, but not post or comment."
        >
          <RestrictForm userId={subject.author.id} onDone={() => setRestricting(false)} />
        </Sheet>
      )}
    </li>
  );
}

function HideForm({ subject, onDone }: { subject: ModeratedSubject; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const moderate = useModerateFeed();
  const toast = useToast();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        moderate.mutate(
          { type: subject.type, id: subject.id, action: "hide", reason: reason.trim() },
          {
            onSuccess: () => {
              toast({ tone: "success", message: `The ${subject.type} is hidden.` });
              onDone();
            },
          },
        );
      }}
    >
      <Field label="Reason" hint="The author will see this." error={moderate.error?.message}>
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="danger" disabled={!reason.trim()} loading={moderate.isPending}>
          Hide {subject.type}
        </Button>
      </div>
    </form>
  );
}

function RestrictForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("7");
  const restrict = useRestrictFromFeed();
  const toast = useToast();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        restrict.mutate(
          { user_id: userId, reason: reason.trim(), days: days ? Number(days) : undefined },
          {
            onSuccess: () => {
              toast({ tone: "success", message: "Restriction added." });
              onDone();
            },
          },
        );
      }}
    >
      <Field label="How long">
        {(p) => (
          <Select {...p} value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1">1 day</option>
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="">Until you lift it</option>
          </Select>
        )}
      </Field>
      <Field label="Reason" hint="They will see this." error={restrict.error?.message}>
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="danger" disabled={!reason.trim()} loading={restrict.isPending}>
          Restrict
        </Button>
      </div>
    </form>
  );
}

function Restricted() {
  const { page } = usePageParam();
  const list = useFeedRestrictions(page);
  const lift = useLiftFeedRestriction();
  const toast = useToast();
  const [lifting, setLifting] = useState<{ id: string; name: string } | null>(null);
  return (
    <>
      <List
        list={list}
        unit="people"
        empty={{ title: "Nobody is restricted", body: "People you stop from posting will show here." }}
      >
        {(row) => (
          <li key={row.id} className="app-card flex flex-wrap items-center gap-3 p-4 sm:p-5">
            <div className="min-w-0 flex-1 basis-60">
              <Link to={`/users/${row.user.id}`} className="tap font-semibold hover:underline">
                {row.user.name}
              </Link>
              <p className="text-sm break-words">{row.reason}</p>
              <p className="text-xs text-line-dim">
                {row.ends_at ? `Until ${formatDateShort(row.ends_at, TZ)}` : "No end date"}, added by{" "}
                {row.created_by} {ago(row.created_at)}
              </p>
            </div>
            <Button size="sm" onClick={() => setLifting({ id: row.id, name: row.user.name })}>
              Lift restriction
            </Button>
          </li>
        )}
      </List>
      <ConfirmSheet
        open={lifting !== null}
        onClose={() => setLifting(null)}
        title={`Let ${lifting?.name ?? "them"} post again?`}
        body="They can post and comment right away."
        confirmLabel="Lift restriction"
        danger={false}
        pending={lift.isPending}
        onConfirm={() =>
          lifting &&
          lift.mutate(lifting.id, {
            onSuccess: () => toast({ tone: "success", message: "Restriction lifted." }),
            onError: (error) => toast({ tone: "error", message: error.message }),
            onSettled: () => setLifting(null),
          })
        }
      />
    </>
  );
}

function History() {
  const { page } = usePageParam();
  const list = useFeedHistory(page);
  return (
    <List
      list={list}
      unit="actions"
      empty={{ title: "No moderation yet", body: "Every hide, restore and restriction is recorded here." }}
    >
      {(row) => (
        <li key={row.id} className="app-card p-4 text-sm">
          <p className="font-semibold">{row.summary}</p>
          {row.about && <p className="mt-0.5 break-words text-line-dim">“{row.about}”</p>}
          {row.reason && <p className="mt-0.5 break-words">Reason: {row.reason}</p>}
          <p className="mt-1 text-xs text-line-dim">
            {row.by}, {ago(row.at)}
          </p>
        </li>
      )}
    </List>
  );
}

/** Edit, archive or restore one of CourtFlex's posts. */
function PostManagement({ subject }: { subject: ModeratedSubject }) {
  const [editing, setEditing] = useState(false);
  const post = useFeedPost(editing ? subject.id : "");
  const save = useEditPost(subject.id);
  const toast = useToast();
  const isArchived = subject.status === "archived";
  const setStatus = (status: "archived" | "published") =>
    save.mutate(status === "published" ? { status, publish_at: null } : { status }, {
      onSuccess: () => toast({ tone: "success", message: status === "archived" ? "Post archived." : "Post published again." }),
      onError: (error) => toast({ tone: "error", message: error.message }),
    });

  return (
    <>
      <Button size="sm" onClick={() => setEditing(true)}>
        Edit post
      </Button>
      <Button size="sm" variant="ghost" loading={save.isPending} onClick={() => setStatus(isArchived ? "published" : "archived")}>
        {isArchived ? "Restore" : "Archive"}
      </Button>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit post">
        {editing && post.isPending && <Skeleton className="h-96 rounded-2xl" />}
        {editing && post.error && <ErrorState message={post.error.message} onRetry={() => void post.refetch()} />}
        {editing && post.data && <FeedPostEditor post={post.data} onDone={() => setEditing(false)} />}
      </Sheet>
    </>
  );
}
