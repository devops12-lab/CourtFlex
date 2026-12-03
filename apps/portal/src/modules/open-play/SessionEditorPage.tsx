import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft, Trophy } from "lucide-react";
import { useCreateSession, useSession, useUpdateSession } from "@courtflex/api";
import { ErrorState, PageHeader, Skeleton, useToast } from "@courtflex/ui";
import { SessionForm } from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";
import { NotFoundPage } from "../clubs/NotFoundPage";

/** Create a venue session, or edit one. The venue's own courts only. */
export function SessionEditorPage() {
  const { sessionId } = useParams();
  const { club, can } = useClubContext();
  const existing = useSession(sessionId);
  const create = useCreateSession();
  const update = useUpdateSession(sessionId ?? "");
  const navigate = useNavigate();
  const toast = useToast();
  const editing = !!sessionId;
  const mutation = editing ? update : create;

  if (!can("manageOpenPlay"))
    return <NotFoundPage message="Your role can't create or edit open play sessions." />;
  if (club.read_only)
    return <NotFoundPage message="This venue is read-only, so new sessions can't be created." />;

  return (
    <PortalPage>
      <Link
        to=".."
        relative="path"
        className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim hover:text-line"
      >
        <ChevronLeft className="size-4" aria-hidden />
        {editing ? "Back to session" : "Open play"}
      </Link>
      <PageHeader
        className="mt-3"
        eyebrow={<PortalEyebrow icon={Trophy}>Open play</PortalEyebrow>}
        title={editing ? "Edit session" : "New open play session"}
        description="Courts are reserved as soon as you save, so they can't be booked by anyone else."
      />
      <div className="mt-7 max-w-6xl sm:mt-8">
        {editing && existing.isPending && <Skeleton className="h-96" />}
        {editing && existing.error && (
          <ErrorState message={existing.error.message} onRetry={() => existing.refetch()} />
        )}
        {(!editing || existing.data) && (
          <SessionForm
            key={existing.data?.id ?? "new"}
            hosts={[{ type: "venue", id: club.id, name: club.name }]}
            venues={[]}
            existing={existing.data}
            pending={mutation.isPending}
            error={mutation.error}
            submitLabel={editing ? "Save changes" : "Create session"}
            onSubmit={(input) =>
              mutation.mutate(input, {
                onSuccess: (s) => {
                  toast({
                    tone: "success",
                    message: editing ? "Session saved." : `${s.title} is open for registration.`,
                  });
                  navigate(editing ? ".." : `../${s.id}`, { relative: "path" });
                },
              })
            }
          />
        )}
      </div>
    </PortalPage>
  );
}
