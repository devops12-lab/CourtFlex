import { useState } from "react";
import type { NotificationCategory, NotificationPreferences } from "@courtflex/api";
import { useNotificationPreferences, useSaveNotificationPreferences } from "@courtflex/api";
import { Button, ErrorState, PageHeader, Skeleton, useOnline, useToast } from "@courtflex/ui";

const rows: Array<{ key: NotificationCategory; label: string; hint: string }> = [
  {
    key: "bookings",
    label: "Bookings",
    hint: "Confirmations, payments, changes and reminders the day before.",
  },
  { key: "matches", label: "Matches", hint: "Results to confirm, official results and umpire assignments." },
  { key: "tournaments", label: "Tournaments", hint: "Entries, schedules, results and reminders." },
  { key: "clubs", label: "Clubs and open play", hint: "Club news, open play spots and reminders." },
  { key: "friends", label: "Comments and replies", hint: "Replies to your comments on the community feed." },
  {
    key: "platform",
    label: "CourtFlex news and mentions",
    hint: "Announcements and posts that mention you.",
  },
];

/**
 * Which updates reach someone in the app and by email. Account emails
 * (security, suspension, subscription and feedback replies) always arrive.
 */
export function NotificationSettings() {
  const q = useNotificationPreferences();
  const save = useSaveNotificationPreferences();
  const toast = useToast();
  const online = useOnline();
  // Unchanged settings show what's saved; the first change starts a copy.
  const [edited, setEdited] = useState<NotificationPreferences | null>(null);
  const draft = edited ?? q.data ?? null;

  const toggle = (key: NotificationCategory, channel: "in_app" | "email") => {
    if (!draft) return;
    setEdited({ ...draft, [key]: { ...draft[key], [channel]: !draft[key][channel] } });
  };
  const dirty = edited !== null && q.data !== undefined && JSON.stringify(edited) !== JSON.stringify(q.data);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="Choose what reaches you in the app and by email. Emails about your account, like security, payments and replies to your feedback, always arrive."
      />
      {q.isPending || !draft ? (
        q.error ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : (
          <Skeleton className="h-96 rounded-2xl" />
        )
      ) : (
        <form
          className="app-card flex flex-col p-2 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(draft, {
              onSuccess: () => {
                setEdited(null);
                toast({ tone: "success", message: "Notification settings saved." });
              },
              onError: (error) => toast({ tone: "error", message: error.message }),
            });
          }}
        >
          <div className="hidden grid-cols-[minmax(0,1fr)_5rem_5rem] gap-2 px-3 pb-2 text-xs font-semibold text-line-dim sm:grid">
            <span />
            <span className="text-center">In the app</span>
            <span className="text-center">By email</span>
          </div>
          <ul className="flex flex-col divide-y divide-line/10">
            {rows.map((row) => (
              <li
                key={row.key}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_5rem_5rem]"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{row.label}</span>
                  <span className="block text-sm text-line-dim">{row.hint}</span>
                </span>
                <span className="flex gap-4 sm:contents">
                  {(["in_app", "email"] as const).map((channel) => (
                    <label
                      key={channel}
                      className="flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center gap-1 text-xs text-line-dim sm:text-[0]"
                    >
                      <input
                        type="checkbox"
                        className="size-6 accent-ball"
                        checked={draft[row.key][channel]}
                        onChange={() => toggle(row.key, channel)}
                        aria-label={`${row.label} ${channel === "email" ? "by email" : "in the app"}`}
                      />
                      <span className="sm:sr-only">{channel === "email" ? "Email" : "App"}</span>
                    </label>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 px-3 pt-3">
            <Button type="submit" variant="primary" loading={save.isPending} disabled={!dirty || !online}>
              Save
            </Button>
            {dirty && <Button onClick={() => setEdited(null)}>Undo changes</Button>}
          </div>
          {!online && (
            <p className="px-3 pt-2 text-sm text-line-dim">You're offline. Save once you're back online.</p>
          )}
        </form>
      )}
    </div>
  );
}
