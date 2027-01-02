import { Link, useLocation, useNavigate, useParams } from "react-router";
import { Clock3, Users } from "lucide-react";
import { useMe, useOrganizerClubs, useSession, pagePath, pageAddress } from "@courtflex/api";
import { ErrorState, Skeleton } from "@courtflex/ui";
import { CreateSession, EditSession, OpenPlayGuide, usePageRecord } from "@courtflex/features";
import { PageBack } from "../components/PageBack";

/**
 * Clubs, organizers and players host sessions here. The venue approves them first unless
 * the courts are already booked. Served under /organizer and, for players, /sessions.
 */
export function HostSessionPage() {
  const { sessionId: address } = useParams();
  const sessionId = usePageRecord("sessions", address);
  const editing = !!address;
  const existing = useSession(sessionId);
  const me = useMe();
  const navigate = useNavigate();
  const inOrganizer = useLocation().pathname.startsWith("/organizer");
  // Only organizer accounts may read this.
  const myClubs = useOrganizerClubs(inOrganizer);
  const base = inOrganizer ? "/organizer/sessions" : "/sessions";

  const clubHosts = (myClubs.data ?? [])
    .filter((c) => c.can_host)
    .map((c) => ({ type: c.club.type, id: c.club.id, name: c.club.name }));
  // An organizer with no approved club hosts under their own account.
  // So does a player, with casual sessions only.
  const casualOnly = !inOrganizer;
  const hosts =
    me.data && (casualOnly || (clubHosts.length === 0 && me.data.can_start_club))
      ? [{ type: "personal" as const, id: me.data.id, name: me.data.name }]
      : clubHosts;
  const leaveEditing = () =>
    void navigate(
      inOrganizer
        ? `${base}/${pageAddress("sessions", sessionId ?? "")}/run`
        : pagePath("sessions", sessionId ?? ""),
    );
  const loading = (inOrganizer && myClubs.isPending) || (editing && existing.isPending);
  const error = myClubs.error ?? existing.error;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <PageBack
        to={
          inOrganizer
            ? editing
              ? base
              : "/organizer"
            : editing
              ? pagePath("sessions", sessionId ?? "")
              : "/sessions"
        }
        className="mb-0"
      >
        {inOrganizer && !editing ? "Organizer" : !inOrganizer && editing ? "Session page" : "Open Play"}
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="host-session-h">
        <div className="relative z-10 p-5 sm:p-7">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-2xs font-bold tracking-[0.12em] text-accent uppercase">
            <Clock3 className="size-3.5" aria-hidden />
            Open play
          </span>
          <h1
            id="host-session-h"
            className="mt-4 text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] sm:text-4xl"
          >
            {editing ? "Edit session" : "Host a session"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-line/75">
            {editing
              ? "Open any step, change what you like and save."
              : "Pick a time, choose a free court and invite players. It takes about a minute."}
          </p>
        </div>
      </section>

      {!loading && !error && (hosts.length > 0 || editing) && (
        <OpenPlayGuide page="form" role={inOrganizer ? "organizer" : "player"} />
      )}
      <div className="mt-4">
        {loading && <Skeleton className="h-[34rem] rounded-3xl" />}
        {!loading && error && <ErrorState message={error.message} />}

        {!loading && !error && hosts.length === 0 && !editing && (
          <section
            className="app-panel flex flex-col items-start gap-3 p-5 sm:p-6"
            aria-labelledby="no-host-h"
          >
            <span className="grid size-11 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
              <Users className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id="no-host-h" className="text-lg font-bold tracking-[-0.02em] sm:text-xl">
                You can't host yet
              </h2>
              <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
                {me.data?.can_start_club
                  ? "Organizer accounts and club owners can host sessions. Sign in with an organizer account, or ask your club's owner to make you an admin."
                  : "Owners and admins of an approved club can host sessions. Ask your club's owner to make you an admin."}
              </p>
            </div>
            {me.data?.can_start_club && (
              <Link
                to="/organizer/clubs/new"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line transition hover:border-line/35"
              >
                Start a club
              </Link>
            )}
          </section>
        )}

        {!loading && !error && editing && existing.data?.can_edit === false && (
          <ErrorState message="Only the host can edit this session." />
        )}

        {!loading && !error && hosts.length > 0 && !editing && (
          <CreateSession
            hosts={hosts}
            casualOnly={casualOnly}
            onCancel={() => navigate(base)}
            onDone={(s) =>
              navigate(
                inOrganizer ? `${base}/${pageAddress("sessions", s.id)}/run` : pagePath("sessions", s.id),
              )
            }
          />
        )}

        {!loading && !error && editing && existing.data && existing.data.can_edit !== false && (
          <EditSession
            key={existing.data.id}
            session={existing.data}
            casualOnly={casualOnly}
            onCancel={leaveEditing}
            onDone={leaveEditing}
          />
        )}
      </div>
    </div>
  );
}
