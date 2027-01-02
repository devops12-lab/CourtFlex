import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useSession, pagePath, pageAddress } from "@courtflex/api";
import { ErrorState, Skeleton } from "@courtflex/ui";
import { OpenPlayGuide, SessionConsole, usePageRecord } from "@courtflex/features";
import { NotFound } from "./NotFound";
import { PageBack } from "../components/PageBack";

/** The host's view: check-in, fees, and the live court queue. */
export function RunSessionPage() {
  const sessionId = usePageRecord("sessions", useParams().sessionId);
  const session = useSession(sessionId);
  const navigate = useNavigate();
  // Served at /sessions/:id/run for players and /organizer/sessions/:id/run for organizers.
  const inOrganizer = useLocation().pathname.startsWith("/organizer");
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to={inOrganizer ? "/organizer/sessions" : pagePath("sessions", sessionId ?? "")}>
        {inOrganizer ? "Sessions" : "Session page"}
      </PageBack>
      <div>
        {session.isPending && <Skeleton className="h-96" />}
        {session.error && <ErrorState message={session.error.message} onRetry={() => session.refetch()} />}
        {session.data && !session.data.can_manage && (
          <NotFound message="Only the session's host, co-hosts and club admins can run it." />
        )}
        {session.data?.can_manage && <OpenPlayGuide page="run" role={inOrganizer ? "organizer" : "player"} />}
        {session.data?.can_manage && (
          <SessionConsole
            openMatch={(id) =>
              navigate(
                inOrganizer
                  ? `/organizer/open-play/${pageAddress("sessions", sessionId ?? "")}${pagePath("matches", id)}`
                  : `/open-play/${pageAddress("sessions", sessionId ?? "")}${pagePath("matches", id)}`,
              )
            }
            session={session.data}
            canRefund={session.data.organizer.type === "community"}
            canEdit
            openSession={(id) =>
              navigate(
                inOrganizer ? `/organizer${pagePath("sessions", id)}/run` : `${pagePath("sessions", id)}/run`,
              )
            }
            onDeleted={() => navigate(inOrganizer ? "/organizer/sessions" : "/sessions")}
            editLink={
              <Link
                to="../edit"
                relative="path"
                className="inline-flex h-11 items-center rounded-full border border-line/70 px-4 text-sm font-semibold hover:bg-court-raised"
              >
                {session.data.status === "rejected" ? "Choose another time or court" : "Edit session"}
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
}
