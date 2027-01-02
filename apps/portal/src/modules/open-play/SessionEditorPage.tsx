import { Link, useNavigate, useParams } from "react-router";
import { ChevronLeft, Trophy } from "lucide-react";
import { useMe, useSession } from "@courtflex/api";
import { ErrorState, PageHeader, Skeleton } from "@courtflex/ui";
import { CreateSession, EditSession, OpenPlayGuide, usePageRecord } from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";
import { NotFoundPage } from "../clubs/NotFoundPage";

/** Create a venue session, or edit one. Sessions created by staff wait for the owner. */
export function SessionEditorPage() {
  const { sessionId: address } = useParams();
  const sessionId = usePageRecord("sessions", address);
  const { club, membership, can } = useClubContext();
  const me = useMe();
  const existing = useSession(sessionId);
  const navigate = useNavigate();
  const editing = !!address;
  const needsApproval = membership.role_key !== "owner";

  // Front desk and scorers edit only what they host.
  if (existing.data && !can("manageOpenPlay") && existing.data.host.id !== me.data?.id)
    return <NotFoundPage message="Only the host, a manager or the owner can edit this session." />;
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
        description={
          needsApproval
            ? "The owner approves it before players can join. The courts are held from then on."
            : "Courts are held as soon as you publish, so nobody else can book them."
        }
      />
      <OpenPlayGuide page="form" role={needsApproval ? "staff" : "owner"} />
      <div className="mt-5 max-w-6xl">
        {editing && existing.isPending && <Skeleton className="h-96" />}
        {editing && existing.error && (
          <ErrorState message={existing.error.message} onRetry={() => existing.refetch()} />
        )}
        {!editing && (
          <CreateSession
            hosts={[{ type: "venue", id: club.id, name: club.name }]}
            ownVenue={{ id: club.id, name: club.name, needsApproval }}
            onCancel={() => navigate("..", { relative: "path" })}
            onDone={(s) => navigate(`../${s.id}`, { relative: "path" })}
          />
        )}
        {editing && existing.data && (
          <EditSession
            key={existing.data.id}
            ownVenue={{ id: club.id, name: club.name, needsApproval }}
            session={existing.data}
            onCancel={() => navigate("..", { relative: "path" })}
            onDone={() => navigate("..", { relative: "path" })}
          />
        )}
      </div>
    </PortalPage>
  );
}
