import { useState } from "react";
import { Search, X } from "lucide-react";
import type { FeedCategory, FeedPost, FeedTaggedPerson, FeedVisibility } from "@courtflex/api";
import { ApiError, feedCategories, useCreatePost, useEditPost, useTagSearch } from "@courtflex/api";
import { Button, cn, Field, Input, Segmented, Select, Textarea, useToast } from "@courtflex/ui";
import { categoryLabels, PlayerAvatar, taggedRoleLabels } from "@courtflex/features";
import { fromLocalInput, toLocalInput } from "../../shared/time";

type Timing = "now" | "schedule" | "draft";

const MAX_TAGS = 20;
const MAX_PHOTOS = 4;

const toggle =
  "flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line/10 bg-court-deep/20 p-3.5";

/** Writes a new post, or edits one. Every post is published as CourtFlex. */
export function FeedPostEditor({ post, onDone }: { post?: FeedPost; onDone: () => void }) {
  const create = useCreatePost();
  const edit = useEditPost(post?.id ?? "");
  const save = post ? edit : create;
  const toast = useToast();
  const [category, setCategory] = useState<FeedCategory>(post?.category ?? "announcement");
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [visibility, setVisibility] = useState<FeedVisibility>(post?.visibility === "members" ? "members" : "public");
  const [timing, setTiming] = useState<Timing>(
    post?.display_status === "draft" ? "draft" : post?.display_status === "scheduled" ? "schedule" : "now",
  );
  const [publishAt, setPublishAt] = useState(post?.display_status === "scheduled" ? toLocalInput(post.published_at) : "");
  const [expiresAt, setExpiresAt] = useState(toLocalInput(post?.expires_at ?? null));
  const [pinned, setPinned] = useState(post?.is_pinned ?? false);
  const [priority, setPriority] = useState(String(post?.priority ?? 0));
  const [sponsored, setSponsored] = useState(post?.is_sponsored ?? false);
  const [ctaLabel, setCtaLabel] = useState(post?.cta?.label ?? "");
  const [ctaUrl, setCtaUrl] = useState(post?.cta?.url ?? "");
  const [tags, setTags] = useState<FeedTaggedPerson[]>(post?.tags ?? []);
  const [photos, setPhotos] = useState<File[]>([]);
  const err = save.error instanceof ApiError ? save.error : null;
  const fields = ["category", "title", "body", "visibility", "publish_at", "expires_at", "priority", "cta_label", "cta_url", "tags", "images"];
  const generalError = save.error && !fields.some((key) => err?.field(key)) ? save.error.message : null;
  const isArchived = post?.display_status === "archived";

  const submit = () => {
    const shared = {
      category,
      title: title.trim(),
      body: body.trim(),
      visibility,
      publish_at: timing === "schedule" ? fromLocalInput(publishAt) : null,
      expires_at: fromLocalInput(expiresAt),
      is_pinned: pinned,
      priority: pinned ? Number(priority) || 0 : 0,
      is_sponsored: sponsored,
      cta_url: ctaUrl.trim() || null,
      cta_label: ctaUrl.trim() ? ctaLabel.trim() || null : null,
      tags: tags.map((person) => person.id),
    };
    const status = timing === "draft" ? ("draft" as const) : ("published" as const);
    const done = {
      onSuccess: () => {
        toast({
          tone: "success",
          message: timing === "draft" ? "Draft saved." : timing === "schedule" ? "Post scheduled." : "Post published.",
        });
        onDone();
      },
    };
    if (post) {
      const { publish_at, ...rest } = shared;
      // A live post keeps the time it went live. Only a new schedule, or
      // publishing a draft or scheduled post now, changes it.
      const wasLive = post.display_status === "published" || post.display_status === "expired";
      const timingChange =
        timing === "schedule" ? { publish_at } : timing === "now" && !wasLive ? { publish_at: null } : {};
      edit.mutate({ ...rest, ...timingChange, title: shared.title, ...(isArchived ? {} : { status }) }, done);
    } else {
      create.mutate({ ...shared, title: shared.title || undefined, status, images: photos }, done);
    }
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" error={err?.field("category")}>
          {(p) => (
            <Select {...p} value={category} onChange={(e) => setCategory(e.target.value as FeedCategory)}>
              {feedCategories.map((value) => (
                <option key={value} value={value}>
                  {categoryLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Who can see it" error={err?.field("visibility")}>
          {(p) => (
            <Select {...p} value={visibility} onChange={(e) => setVisibility(e.target.value as FeedVisibility)}>
              <option value="public">Everyone, including visitors</option>
              <option value="members">People signed in to CourtFlex</option>
            </Select>
          )}
        </Field>
      </div>

      <Field label="Title" hint="Optional. Up to 120 characters." error={err?.field("title")}>
        {(p) => <Input {...p} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Post" error={err?.field("body")}>
        {(p) => (
          <Textarea {...p} rows={7} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
        )}
      </Field>

      {!post && (
        <Field
          label="Photos"
          hint={`Up to ${MAX_PHOTOS} JPG, PNG or WebP photos, 5 MB each.`}
          error={err?.field("images") ?? err?.field("images.0")}
        >
          {(p) => (
            <Input
              {...p}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS))}
            />
          )}
        </Field>
      )}

      <TagPicker tags={tags} onChange={setTags} error={err?.field("tags") ?? err?.field("tags.0")} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Button label" hint='Optional. Without one it reads "Learn more".' error={err?.field("cta_label")}>
          {(p) => <Input {...p} maxLength={40} value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} />}
        </Field>
        <Field
          label="Button link"
          hint="A full https:// link, or a CourtFlex page like /tournaments/summer-open."
          error={err?.field("cta_url")}
        >
          {(p) => <Input {...p} inputMode="url" maxLength={500} value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} />}
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        <label className={toggle}>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Pin to the top</span>
            <span className="mt-0.5 block text-xs text-line-dim">Pinned posts lead the feed, highest priority first.</span>
          </span>
          <input type="checkbox" className="size-5 accent-ball" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
        </label>
        {pinned && (
          <Field label="Priority" hint="0 to 100. Higher shows first." error={err?.field("priority")} className="w-40">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={0}
                max={100}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              />
            )}
          </Field>
        )}
        <label className={toggle}>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Sponsored</span>
            <span className="mt-0.5 block text-xs text-line-dim">Shows a Sponsored label. Use it for paid or partner posts.</span>
          </span>
          <input
            type="checkbox"
            className="size-5 accent-ball"
            checked={sponsored}
            onChange={(e) => setSponsored(e.target.checked)}
          />
        </label>
      </div>

      {isArchived ? (
        <p className="text-sm text-line-dim">This post is archived. Restore it from the list to publish it again.</p>
      ) : (
        <Segmented<Timing>
          label="When"
          value={timing}
          onChange={setTiming}
          options={[
            { value: "now", label: "Publish now" },
            { value: "schedule", label: "Schedule" },
            { value: "draft", label: "Save as draft" },
          ]}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {timing === "schedule" && !isArchived && (
          <Field label="Goes live" hint="Manila time." error={err?.field("publish_at")}>
            {(p) => (
              <Input {...p} type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />
            )}
          </Field>
        )}
        <Field label="Ends" hint="Optional. Manila time. It leaves the feed then." error={err?.field("expires_at")}>
          {(p) => (
            <Input {...p} type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          )}
        </Field>
      </div>

      {generalError && (
        <p role="alert" className="text-sm text-signal-red">
          {generalError}
        </p>
      )}
      <p className="text-xs text-line-dim">
        Tagged people are told once the post is live. Drafts and scheduled posts tell nobody until then.
      </p>
      <div className="flex gap-2">
        <Button
          type="submit"
          variant="primary"
          loading={save.isPending}
          disabled={!body.trim() || (timing === "schedule" && !publishAt)}
        >
          {timing === "draft" ? "Save draft" : timing === "schedule" ? "Schedule post" : post ? "Save post" : "Publish post"}
        </Button>
        <Button onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

/** Find players, venue owners and organizers by name. Private profiles never show. */
export function TagPicker({
  tags,
  onChange,
  error,
  label = "Tag people",
  hint,
}: {
  tags: FeedTaggedPerson[];
  onChange: (next: FeedTaggedPerson[]) => void;
  error?: string;
  label?: string;
  hint?: string;
}) {
  const [q, setQ] = useState("");
  const search = useTagSearch(q);
  const isFull = tags.length >= MAX_TAGS;
  const results = (search.data ?? []).filter((person) => !tags.some((tag) => tag.id === person.id));

  return (
    <div className="flex flex-col gap-2">
      <Field
        label={label}
        hint={
          isFull
            ? `You've tagged ${MAX_TAGS}, the most a post can have.`
            : (hint ?? "Players, venue owners and organizers. Type 2 letters or more.")
        }
        error={error}
      >
        {(p) => (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim" aria-hidden />
            <Input
              {...p}
              type="search"
              className="pl-9"
              maxLength={60}
              disabled={isFull}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        )}
      </Field>
      {q.trim().length >= 2 && !isFull && (
        <ul aria-label="People found" className="flex max-h-60 flex-col gap-1 overflow-y-auto rounded-xl border border-line/10 p-1">
          {search.isPending && <li className="px-3 py-2 text-sm text-line-dim">Searching…</li>}
          {search.error && <li className="px-3 py-2 text-sm text-signal-red">{search.error.message}</li>}
          {!search.isPending && !search.error && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-line-dim">Nobody found.</li>
          )}
          {results.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => {
                  onChange([...tags, person]);
                  setQ("");
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-court-raised/60"
              >
                <PlayerAvatar
                  name={person.name}
                  src={person.avatar_url}
                  style={person.avatar_style}
                  frame={person.avatar_frame}
                  size="xs"
                  preview={false}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{person.name}</span>
                  <span className="block truncate text-xs text-line-dim">
                    {taggedRoleLabels[person.role]}
                    {person.affiliation ? ` · ${person.affiliation}` : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {tags.length > 0 && (
        <ul aria-label="Tagged" className="flex flex-wrap gap-1.5">
          {tags.map((person) => (
            <li
              key={person.id}
              className={cn("inline-flex min-h-9 items-center gap-1 rounded-full border border-line/12 bg-court-raised/35 py-1 pl-3 text-sm font-semibold")}
            >
              {person.name}
              <button
                type="button"
                aria-label={`Remove ${person.name}`}
                onClick={() => onChange(tags.filter((tag) => tag.id !== person.id))}
                className="grid size-8 place-items-center rounded-full text-line-dim hover:text-line"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
