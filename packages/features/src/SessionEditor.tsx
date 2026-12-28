import { useState } from "react";
import type { ClubListing, OpenPlaySession, SavedSession, SessionDetail } from "@courtflex/api";
import { useSaveSession } from "@courtflex/api";
import { Button, Sheet, useToast } from "@courtflex/ui";
import { DateProblems } from "./CopySession";
import { SessionForm, type HostOption } from "./SessionForm";

/**
 * The session form and what happens after it: saving, the photo and repeat dates. The
 * host reads about anything that didn't save before the page moves on.
 */
export function SessionEditor({
  hosts,
  venues,
  existing,
  onDone,
  onCancel,
}: {
  hosts: HostOption[];
  venues: ClubListing[];
  existing?: SessionDetail;
  onDone: (session: OpenPlaySession) => void;
  onCancel: () => void;
}) {
  const save = useSaveSession(existing);
  const toast = useToast();
  const [unfinished, setUnfinished] = useState<SavedSession | null>(null);

  const message = ({ session: s, created }: SavedSession, draft: boolean, publish: boolean) => {
    if (s.status === "pending_approval")
      return `Saved. ${s.venue.name} was asked to approve it. You're told when they answer.`;
    if (draft) return "Draft saved. Only the people who run it can see it.";
    if (existing) return publish ? `${s.title} is published.` : "Session saved.";
    return created > 0
      ? `${s.title} is open on ${created + 1} dates.`
      : `${s.title} is open for registration.`;
  };

  return (
    <>
      <SessionForm
        hosts={hosts}
        venues={venues}
        existing={existing}
        pending={save.isPending || !!unfinished}
        error={save.error}
        onCancel={onCancel}
        onSubmit={(input) =>
          save.mutate(input, {
            onSuccess: (saved) => {
              const draft =
                input.input.status === "draft" ||
                (!!existing && existing.lifecycle_stage === "draft" && !input.publish);
              toast({ tone: "success", message: message(saved, draft, !!input.publish) });
              if (saved.problems.length > 0 || saved.failed.length > 0) setUnfinished(saved);
              else onDone(saved.session);
            },
          })
        }
      />
      <Sheet
        open={!!unfinished}
        onClose={() => unfinished && onDone(unfinished.session)}
        title="Saved, with something left over"
        description="Your session is saved. This part wasn't."
        footer={
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => unfinished && onDone(unfinished.session)}>
              Go to the session
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-sm">
          {unfinished?.problems.map((problem) => (
            <p key={problem}>{problem}</p>
          ))}
          {!!unfinished?.failed.length && (
            <div className="flex flex-col gap-2">
              <p>These dates weren't created:</p>
              <DateProblems dates={unfinished.failed} />
              <p className="text-line-dim">Choose Duplicate on the session to add other dates.</p>
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}
