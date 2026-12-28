import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, Image, Search, Star, X } from "lucide-react";
import type { FeedbackFilters, FeedbackPriority, FeedbackRow, FeedbackStatus } from "@courtflex/api";
import {
  ApiError,
  feedbackCategories,
  feedbackPriorities,
  feedbackRoles,
  feedbackStatuses,
  formatDateShort,
  useAddFeedbackNote,
  useFeedbackAssignees,
  useFeedbackDetail,
  useFeedbackInbox,
  useFeedbackSummary,
  useMe,
  useUpdateFeedback,
} from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  SectionHeader,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { feedbackCategoryLabels, feedbackRoleLabels } from "@courtflex/features";
import { PAGE_SIZE, Pager } from "../../shared/pagination";
import { ListSkeleton } from "../../shared/rows";
import { ago, TZ } from "../../shared/time";

/** The Admin's words for each step, which differ a little from what the sender sees. */
const statusLabels: Record<FeedbackStatus, string> = {
  new: "New",
  under_review: "Under review",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

const priorityLabels: Record<FeedbackPriority, string> = { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" };

const statusTone: Record<FeedbackStatus, string> = {
  new: "border-ball/50 text-accent",
  under_review: "border-signal-amber/50 text-signal-amber",
  in_progress: "border-signal-amber/50 text-signal-amber",
  resolved: "border-field/60 text-success",
  closed: "border-line/20 text-line-dim",
};

const pill = "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap";
const when = (iso: string | null) => (iso ? formatDateShort(iso, TZ) : "—");

function Stars({ rating }: { rating: number | null }) {
  if (!rating) return <span className="text-xs text-line-dim">No rating</span>;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-3.5", n <= rating ? "fill-signal-amber text-signal-amber" : "text-line/25")} aria-hidden />
      ))}
    </span>
  );
}

export function FeedbackInboxPage() {
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(key) ?? "";
  const filters: FeedbackFilters = {
    q: read("q"),
    status: read("status") as FeedbackFilters["status"],
    category: read("category") as FeedbackFilters["category"],
    priority: read("priority") as FeedbackFilters["priority"],
    role: read("role") as FeedbackFilters["role"],
    rating: read("rating"),
    assigned: read("assigned") as FeedbackFilters["assigned"],
    archived: read("archived") as FeedbackFilters["archived"],
    from: read("from"),
    to: read("to"),
    page: Math.max(1, Number(read("page")) || 1),
  };
  const set = (key: string, value: string) =>
    setParams(() => {
      const p = new URLSearchParams(window.location.search);
      if (value) p.set(key, value);
      else p.delete(key);
      if (key !== "page") p.delete("page");
      return p;
    });
  const [q, setQ] = useState(filters.q ?? "");
  useEffect(() => {
    if (q.trim() === (filters.q ?? "")) return;
    const t = setTimeout(() => set("q", q.trim()), 300);
    return () => clearTimeout(t);
    // Only the typed text starts a search; `set` reads the address itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const summary = useFeedbackSummary();
  const list = useFeedbackInbox(filters);
  const isFiltered = [...params.keys()].some((key) => key !== "page");
  const meta = list.data?.meta;
  const rows = list.data?.data ?? [];
  const from = meta ? (meta.page - 1) * PAGE_SIZE + 1 : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Private to CourtFlex"
        title="Feedback"
        description="What players, owners, staff and organizers tell CourtFlex. Notes and assignments stay here; senders only see the status."
      />

      <section aria-label="Totals" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summary.isPending ? (
          [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)
        ) : summary.error ? (
          <div className="sm:col-span-3 lg:col-span-6">
            <ErrorState message={summary.error.message} onRetry={() => void summary.refetch()} />
          </div>
        ) : (
          <>
            <Tile label="All open" value={summary.data.total} onClick={() => set("status", "")} active={!filters.status} />
            {(["new", "under_review", "in_progress", "resolved"] as const).map((status) => (
              <Tile
                key={status}
                label={statusLabels[status]}
                value={summary.data.by_status[status] ?? 0}
                onClick={() => set("status", status)}
                active={filters.status === status}
              />
            ))}
            <div className="app-card p-4">
              <p className="text-xs text-line-dim">Average rating</p>
              <p className="mt-1 text-2xl font-extrabold font-condensed tabular-nums">
                {summary.data.average_rating ?? "—"}
                <span className="ml-1 text-sm font-normal text-line-dim">of 5</span>
              </p>
              <p className="text-xs text-line-dim">{summary.data.rated} rated</p>
            </div>
          </>
        )}
      </section>

      {summary.data && summary.data.total > 0 && (
        <section aria-label="By category" className="app-card p-4">
          <p className="text-xs font-semibold text-line-dim">By category</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {feedbackCategories
              .filter((category) => (summary.data.by_category[category] ?? 0) > 0)
              .map((category) => (
                <li key={category}>
                  <button
                    type="button"
                    onClick={() => set("category", filters.category === category ? "" : category)}
                    aria-pressed={filters.category === category}
                    className={cn(
                      "inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm",
                      filters.category === category ? "border-ball/60 text-accent" : "border-line/15 hover:border-line/30",
                    )}
                  >
                    {feedbackCategoryLabels[category]}
                    <span className="font-semibold tabular-nums">{summary.data.by_category[category]}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      <div className="app-card grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative min-w-0 sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim" aria-hidden />
          <Input
            type="search"
            className="pl-9"
            aria-label="Search feedback"
            placeholder="Words, or the sender's name or email"
            maxLength={100}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Field label="Status">
          {(p) => (
            <Select {...p} value={filters.status ?? ""} onChange={(e) => set("status", e.target.value)}>
              <option value="">Any</option>
              {feedbackStatuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Category">
          {(p) => (
            <Select {...p} value={filters.category ?? ""} onChange={(e) => set("category", e.target.value)}>
              <option value="">Any</option>
              {feedbackCategories.map((value) => (
                <option key={value} value={value}>
                  {feedbackCategoryLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Priority">
          {(p) => (
            <Select {...p} value={filters.priority ?? ""} onChange={(e) => set("priority", e.target.value)}>
              <option value="">Any</option>
              {feedbackPriorities.map((value) => (
                <option key={value} value={value}>
                  {priorityLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Sent by">
          {(p) => (
            <Select {...p} value={filters.role ?? ""} onChange={(e) => set("role", e.target.value)}>
              <option value="">Anyone</option>
              {feedbackRoles.map((value) => (
                <option key={value} value={value}>
                  {feedbackRoleLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Rating">
          {(p) => (
            <Select {...p} value={filters.rating ?? ""} onChange={(e) => set("rating", e.target.value)}>
              <option value="">Any</option>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={String(value)}>
                  {value} {value === 1 ? "star" : "stars"}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Assigned">
          {(p) => (
            <Select {...p} value={filters.assigned ?? ""} onChange={(e) => set("assigned", e.target.value)}>
              <option value="">Anyone</option>
              <option value="me">To me</option>
              <option value="none">Nobody yet</option>
            </Select>
          )}
        </Field>
        <Field label="Archive">
          {(p) => (
            <Select {...p} value={filters.archived ?? ""} onChange={(e) => set("archived", e.target.value)}>
              <option value="">Leave out archived</option>
              <option value="include">Include archived</option>
              <option value="only">Archived only</option>
            </Select>
          )}
        </Field>
        <Field label="Sent from">
          {(p) => <Input {...p} type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />}
        </Field>
        <Field label="Sent until">
          {(p) => <Input {...p} type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.isPending ? "Loading feedback…" : meta ? `${meta.total} ${meta.total === 1 ? "item" : "items"}` : ""}
        </p>
        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setParams(new URLSearchParams(), { replace: true });
            }}
            className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </button>
        )}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title={isFiltered ? "Nothing matches" : "No feedback yet"}
          body={isFiltered ? "Try other filters, or clear them." : "Feedback from players, owners, staff and organizers lands here."}
        />
      ) : (
        <>
          <ul className={cn("app-card divide-y divide-line/10 overflow-hidden", list.isFetching && "opacity-70")}>
            {rows.map((row) => (
              <InboxRow key={row.id} row={row} />
            ))}
          </ul>
          {meta && (
            <Pager
              page={meta.page}
              pages={meta.pages}
              total={meta.total}
              from={from}
              to={from + rows.length - 1}
              unit="items"
              onPage={(page) => set("page", page > 1 ? String(page) : "")}
              label="Feedback pages"
            />
          )}
        </>
      )}
    </div>
  );
}

function Tile({ label, value, onClick, active }: { label: string; value: number; onClick: () => void; active: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn("app-card p-4 text-left transition-colors", active ? "border-ball/50" : "hover:border-line/30")}
    >
      <p className="text-xs text-line-dim">{label}</p>
      <p className="mt-1 text-2xl font-extrabold font-condensed tabular-nums">{value}</p>
    </button>
  );
}

function InboxRow({ row }: { row: FeedbackRow }) {
  return (
    <li>
      <Link to={`/feedback/${row.id}`} className="flex flex-col gap-1.5 px-4 py-4 hover:bg-court-raised/25 sm:px-5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 truncate font-semibold">{row.subject}</span>
          <span className={cn(pill, statusTone[row.status])}>{statusLabels[row.status]}</span>
          {row.priority !== "normal" && (
            <span className={cn(pill, row.priority === "urgent" || row.priority === "high" ? "border-signal-red/60 text-signal-red" : "border-line/20 text-line-dim")}>
              {priorityLabels[row.priority]}
            </span>
          )}
          {row.archived && <span className={cn(pill, "border-line/20 text-line-dim")}>Archived</span>}
        </span>
        <span className="line-clamp-2 text-sm text-line-dim">{row.excerpt}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-line-dim">
          <span>{feedbackCategoryLabels[row.category]}</span>
          <span>
            {feedbackRoleLabels[row.submitter_role]}
            {row.submitter ? `: ${row.submitter.name}` : ""}
          </span>
          <Stars rating={row.rating} />
          {row.attachments_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <Image className="size-3.5" aria-hidden />
              {row.attachments_count}
            </span>
          )}
          {row.assignee && <span>Assigned to {row.assignee.name}</span>}
          {row.submitted_at && <span>{ago(row.submitted_at)}</span>}
        </span>
      </Link>
    </li>
  );
}

export function FeedbackDetailPage() {
  const { id } = useParams();
  const q = useFeedbackDetail(id);
  const save = useUpdateFeedback(id ?? "");
  const addNote = useAddFeedbackNote(id ?? "");
  const assignees = useFeedbackAssignees();
  const me = useMe();
  const toast = useToast();
  const [note, setNote] = useState("");
  const back = (
    <Link to="/feedback" className="group tap inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-line-dim hover:text-line">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
      Feedback
    </Link>
  );
  if (q.isPending)
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  if (q.error)
    return (
      <div className="flex flex-col gap-6">
        {back}
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      </div>
    );
  const f = q.data;
  const change = (body: Parameters<typeof save.mutate>[0], message: string) =>
    save.mutate(body, {
      onSuccess: () => toast({ tone: "success", message }),
      onError: (error) => toast({ tone: "error", message: error.message }),
    });
  const noteError = addNote.error instanceof ApiError ? addNote.error.field("body") ?? addNote.error.message : null;

  return (
    <div className="flex flex-col gap-6">
      {back}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="app-card p-5 sm:p-6" aria-label="Feedback">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn(pill, statusTone[f.status])}>{statusLabels[f.status]}</span>
              <span className="text-sm text-line-dim">{feedbackCategoryLabels[f.category]}</span>
              <Stars rating={f.rating} />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.02em] break-words">{f.subject}</h1>
            <p className="mt-3 text-[0.95rem] leading-relaxed break-words whitespace-pre-line">{f.message}</p>
            {f.attachments.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {f.attachments.map((file, index) => (
                  <a key={file.id} href={file.url} target="_blank" rel="noopener noreferrer" aria-label={`Open screenshot ${index + 1}`}>
                    <img src={file.url} alt="" loading="lazy" className="h-32 rounded-xl border border-line/10 object-cover" />
                  </a>
                ))}
              </div>
            )}
            <dl className="mt-5 grid gap-3 border-t border-line/10 pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-line-dim">Sent by</dt>
                <dd className="font-semibold">
                  {f.submitter ? (
                    <Link to={`/users/${f.submitter.id}`} className="hover:text-accent">
                      {f.submitter.name}
                    </Link>
                  ) : (
                    "Closed account"
                  )}{" "}
                  <span className="font-normal text-line-dim">as {feedbackRoleLabels[f.submitter_role].toLowerCase()}</span>
                </dd>
                {f.submitter && <dd className="text-xs text-line-dim">{f.submitter.email}</dd>}
              </div>
              <div>
                <dt className="text-xs text-line-dim">Sent</dt>
                <dd className="font-semibold">{when(f.submitted_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">Page</dt>
                <dd className="font-semibold break-all">{f.module_reference ?? "Not given"}</dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">App</dt>
                <dd className="font-semibold">
                  {f.platform === "pwa" ? "Installed app" : f.platform === "web" ? "Browser" : (f.platform ?? "Unknown")}
                  {f.app_version ? ` · ${f.app_version}` : ""}
                </dd>
              </div>
            </dl>
          </section>

          <section className="app-card p-5 sm:p-6" aria-label="Notes">
            <SectionHeader title="Notes" description="Only Admins see these. The sender never does." />
            {f.notes.length === 0 ? (
              <p className="mt-3 text-sm text-line-dim">No notes yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-line/10">
                {f.notes.map((item) => (
                  <li key={item.id} className="py-3">
                    <p className="text-sm break-words whitespace-pre-line">{item.body}</p>
                    <p className="mt-1 text-xs text-line-dim">
                      {item.by}
                      {item.at ? ` · ${ago(item.at)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="mt-4 flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                addNote.mutate(note.trim(), { onSuccess: () => setNote("") });
              }}
            >
              <Field label="Add a note" error={noteError ?? undefined}>
                {(p) => <Textarea {...p} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}
              </Field>
              <div>
                <Button type="submit" loading={addNote.isPending} disabled={!note.trim()}>
                  Add note
                </Button>
              </div>
            </form>
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="app-card flex flex-col gap-4 p-5" aria-label="Handling">
            <SectionHeader title="Handling" />
            <Field label="Status">
              {(p) => (
                <Select
                  {...p}
                  value={f.status}
                  disabled={save.isPending}
                  onChange={(e) => change({ status: e.target.value as FeedbackStatus }, "Status changed.")}
                >
                  {feedbackStatuses.map((value) => (
                    <option key={value} value={value}>
                      {statusLabels[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Priority">
              {(p) => (
                <Select
                  {...p}
                  value={f.priority}
                  disabled={save.isPending}
                  onChange={(e) => change({ priority: e.target.value as FeedbackPriority }, "Priority changed.")}
                >
                  {feedbackPriorities.map((value) => (
                    <option key={value} value={value}>
                      {priorityLabels[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Assigned to">
              {(p) => (
                <Select
                  {...p}
                  value={f.assignee?.id ?? ""}
                  disabled={save.isPending}
                  onChange={(e) => change({ assigned_to: e.target.value || null }, e.target.value ? "Assigned." : "Unassigned.")}
                >
                  <option value="">Nobody</option>
                  {(assignees.data ?? []).map((admin) => (
                    <option key={admin.id} value={admin.id}>
                      {admin.name}
                      {admin.id === me.data?.id ? " (you)" : ""}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Button
              variant="ghost"
              loading={save.isPending}
              onClick={() => change({ archived: !f.archived }, f.archived ? "Taken out of the archive." : "Archived.")}
            >
              {f.archived ? "Take out of the archive" : "Archive"}
            </Button>
            {f.status === "resolved" && (
              <p className="text-xs text-line-dim">
                Resolved{f.resolved_by ? ` by ${f.resolved_by.name}` : ""} {when(f.resolved_at)}. The sender was told.
              </p>
            )}
          </section>

          <section className="app-card p-5" aria-label="History">
            <SectionHeader title="History" />
            <ol className="mt-3 flex flex-col gap-2 text-sm">
              {f.history.map((step, index) => (
                <li key={index}>
                  <span className="font-semibold">{statusLabels[step.to]}</span>
                  <span className="text-line-dim">
                    {" "}
                    · {step.by}
                    {step.at ? ` · ${ago(step.at)}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
