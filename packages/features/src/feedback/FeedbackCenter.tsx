import { useState } from "react";
import { useLocation } from "react-router";
import { ImagePlus, Star, X } from "lucide-react";
import type { FeedbackCategory, FeedbackRole, FeedbackStatus, MyFeedback } from "@courtflex/api";
import { ApiError, feedbackCategories, formatDateShort, useMyFeedback, useSendFeedback } from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { isStandalone } from "../pwa/install";

export const feedbackCategoryLabels: Record<FeedbackCategory, string> = {
  general: "General feedback",
  bug: "Something isn't working",
  feature: "Feature request",
  ui_ux: "Design or ease of use",
  performance: "Slow or laggy",
  booking: "Bookings",
  ranking: "Rankings",
  open_play: "Open play",
  tournament: "Tournaments",
  subscription: "Subscription",
  payment: "Payments",
  other: "Something else",
};

export const feedbackStatusLabels: Record<FeedbackStatus, string> = {
  new: "Received",
  under_review: "Under review",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const feedbackRoleLabels: Record<FeedbackRole, string> = {
  player: "Player",
  owner: "Venue owner",
  staff: "Venue staff",
  organizer: "Organizer",
};

const MAX_SCREENSHOTS = 3;
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Send private feedback to CourtFlex and follow what happens to it. Only the
 * CourtFlex team reads it. `role` picks the role it's sent as, for example
 * the venue portal sends it as owner or staff.
 */
export function FeedbackCenter({ role, appVersion }: { role?: FeedbackRole; appVersion?: string }) {
  const mine = useMyFeedback();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Feedback"
        description="Tell the CourtFlex team what works, what doesn't and what you'd like. Only CourtFlex reads it."
      />
      <FeedbackForm role={role} roles={mine.data?.meta.roles ?? []} appVersion={appVersion} />
      <section aria-labelledby="my-feedback" className="flex flex-col gap-3">
        <h2 id="my-feedback" className="text-xl font-expanded">
          Your feedback
        </h2>
        {mine.isPending ? (
          <Skeleton className="h-28 rounded-2xl" />
        ) : mine.error ? (
          <ErrorState message={mine.error.message} onRetry={() => void mine.refetch()} />
        ) : mine.data.data.length === 0 ? (
          <EmptyState title="Nothing sent yet" body="What you send shows here, with where it stands." />
        ) : (
          <ul className="flex flex-col gap-3">
            {mine.data.data.map((row) => (
              <FeedbackCard key={row.id} row={row} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FeedbackForm({ role, roles, appVersion }: { role?: FeedbackRole; roles: FeedbackRole[]; appVersion?: string }) {
  const send = useSendFeedback();
  const toast = useToast();
  const online = useOnline();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [category, setCategory] = useState<FeedbackCategory>("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [as, setAs] = useState<FeedbackRole | "">(role ?? "");
  const [shots, setShots] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const err = send.error instanceof ApiError ? send.error : null;
  const fields = ["category", "subject", "message", "rating", "as", "screenshots"];
  const general = send.error && !fields.some((key) => err?.field(key)) && !err?.field("screenshots.0") ? send.error.message : null;
  const choices = roles.length > 1 && !role ? roles : [];

  const addShots = (files: FileList | null) => {
    const picked = Array.from(files ?? []);
    const tooBig = picked.find((file) => file.size > MAX_BYTES);
    if (tooBig) {
      setFileError(`${tooBig.name} is over 5 MB.`);
      return;
    }
    setFileError(null);
    setShots((current) => [...current, ...picked].slice(0, MAX_SCREENSHOTS));
  };

  return (
    <form
      noValidate
      className="app-card flex flex-col gap-4 p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(
          {
            category,
            subject: subject.trim(),
            message: message.trim(),
            rating: rating || null,
            as: as || role || undefined,
            // Where they came from, so the team knows which page it's about.
            module_reference: from ?? (document.referrer ? document.referrer.replace(window.location.origin, "") : undefined),
            app_version: appVersion ?? null,
            platform: isStandalone() ? "pwa" : "web",
            screenshots: shots,
          },
          {
            onSuccess: () => {
              toast({ tone: "success", message: "Thanks. We've received your feedback." });
              setSubject("");
              setMessage("");
              setRating(0);
              setShots([]);
              setCategory("general");
            },
          },
        );
      }}
    >
      <div className={cn("grid gap-4", choices.length > 0 && "sm:grid-cols-2")}>
        <Field label="What is it about?" error={err?.field("category")}>
          {(p) => (
            <Select {...p} value={category} onChange={(e) => setCategory(e.target.value as FeedbackCategory)}>
              {feedbackCategories.map((value) => (
                <option key={value} value={value}>
                  {feedbackCategoryLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {choices.length > 0 && (
          <Field label="Sending as" error={err?.field("as")}>
            {(p) => (
              <Select {...p} value={as} onChange={(e) => setAs(e.target.value as FeedbackRole)}>
                <option value="">{feedbackRoleLabels[choices[0]!]}</option>
                {choices.slice(1).map((value) => (
                  <option key={value} value={value}>
                    {feedbackRoleLabels[value]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
      </div>
      <Field label="Subject" error={err?.field("subject")}>
        {(p) => <Input {...p} maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />}
      </Field>
      <Field
        label="Details"
        hint="What happened, or what you'd like. Please don't include passwords or card numbers."
        error={err?.field("message")}
      >
        {(p) => <Textarea {...p} rows={6} maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} />}
      </Field>

      <fieldset>
        <legend className="text-sm font-semibold">How would you rate CourtFlex? (optional)</legend>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
              aria-pressed={rating === value}
              onClick={() => setRating(rating === value ? 0 : value)}
              className="grid size-11 place-items-center rounded-full text-line-dim hover:text-signal-amber"
            >
              <Star className={cn("size-6", value <= rating && "fill-signal-amber text-signal-amber")} aria-hidden />
            </button>
          ))}
        </div>
        {err?.field("rating") && <p className="mt-1 text-sm text-signal-red">{err.field("rating")}</p>}
      </fieldset>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Screenshots (optional)</span>
        <span className="text-sm text-line-dim">Up to {MAX_SCREENSHOTS} JPG, PNG or WebP images, 5 MB each.</span>
        <div className="flex flex-wrap gap-2">
          {shots.map((file, index) => (
            <span
              key={`${file.name}-${index}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line/12 bg-court-raised/35 py-1 pl-3 text-sm"
            >
              <span className="max-w-40 truncate">{file.name}</span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setShots(shots.filter((_, i) => i !== index))}
                className="grid size-8 place-items-center rounded-full text-line-dim hover:text-line"
              >
                <X className="size-4" aria-hidden />
              </button>
            </span>
          ))}
          {shots.length < MAX_SCREENSHOTS && (
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-dashed border-line/25 px-4 text-sm font-semibold hover:border-line/40">
              <ImagePlus className="size-4" aria-hidden />
              Add a screenshot
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={(e) => {
                  addShots(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        {(fileError || err?.field("screenshots") || err?.field("screenshots.0")) && (
          <p className="text-sm text-signal-red">{fileError ?? err?.field("screenshots") ?? err?.field("screenshots.0")}</p>
        )}
      </div>

      {general && (
        <p role="alert" className="text-sm text-signal-red">
          {general}
        </p>
      )}
      <div>
        <Button
          type="submit"
          variant="primary"
          loading={send.isPending}
          disabled={!online || !subject.trim() || !message.trim()}
        >
          Send feedback
        </Button>
        {!online && <p className="mt-2 text-sm text-line-dim">You're offline. Your message stays here; send it once you're back online.</p>}
      </div>
    </form>
  );
}

const statusTone: Record<FeedbackStatus, string> = {
  new: "border-line/20 text-line-dim",
  under_review: "border-signal-amber/50 text-signal-amber",
  in_progress: "border-ball/50 text-accent",
  resolved: "border-field/60 text-success",
  closed: "border-line/20 text-line-dim",
};

function FeedbackCard({ row }: { row: MyFeedback }) {
  return (
    <li className="app-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold break-words">{row.subject}</p>
          <p className="text-xs text-line-dim">
            {feedbackCategoryLabels[row.category]}
            {row.submitted_at ? ` · sent ${formatDateShort(row.submitted_at, "Asia/Manila")}` : ""}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap",
            statusTone[row.status],
          )}
        >
          {feedbackStatusLabels[row.status]}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line text-line-dim">{row.message}</p>
      {row.attachments.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {row.attachments.map((file, index) => (
            <a key={file.id} href={file.url} target="_blank" rel="noopener noreferrer" aria-label={`Open screenshot ${index + 1}`}>
              <img src={file.url} alt="" loading="lazy" className="size-16 rounded-xl border border-line/10 object-cover" />
            </a>
          ))}
        </div>
      )}
      {row.history.length > 1 && (
        <ol aria-label="What happened" className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-line-dim">
          {row.history.map((step, index) => (
            <li key={index}>
              {feedbackStatusLabels[step.status]}
              {step.at ? ` ${formatDateShort(step.at, "Asia/Manila")}` : ""}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
