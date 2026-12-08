import { Link, useNavigate, useParams } from "react-router";
import { Clock3, MapPin, Users } from "lucide-react";
import {
  useClubDirectory,
  useCreateSession,
  useMe,
  useOrganizerClubs,
  useSession,
  useUpdateSession,
} from "@courtflex/api";
import { ErrorState, Skeleton, useToast } from "@courtflex/ui";
import { SessionForm } from "@courtflex/features";
import { PageBack } from "../components/PageBack";

/** Community hosts create sessions at a venue. The venue may approve them first. */
export function HostSessionPage() {
  const { sessionId } = useParams();
  const editing = !!sessionId;
  const existing = useSession(sessionId);
  const me = useMe();
  const myClubs = useOrganizerClubs();
  const venues = useClubDirectory({ type: "venue" });
  const create = useCreateSession();
  const update = useUpdateSession(sessionId ?? "");
  const mutation = editing ? update : create;
  const navigate = useNavigate();
  const toast = useToast();

  const clubHosts = (myClubs.data ?? [])
    .filter((c) => c.can_host)
    .map((c) => ({ type: c.club.type, id: c.club.id, name: c.club.name }));
  // An organizer with no approved club hosts under their own account.
  const hosts =
    clubHosts.length === 0 && me.data?.can_start_club
      ? [{ type: "personal" as const, id: me.data.id, name: me.data.name }]
      : clubHosts;
  const loading = myClubs.isPending || venues.isPending || (editing && existing.isPending);
  const error = myClubs.error ?? venues.error ?? existing.error;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <PageBack to={editing ? "/organizer/sessions" : "/organizer"} className="mb-0">
        {editing ? "Open Play" : "Organizer"}
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="host-session-h">
        <div className="relative z-10 p-5 sm:p-7">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-[0.62rem] font-bold tracking-[0.12em] text-accent uppercase">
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
              ? "Update the details, courts or fees. Changes are checked against the venue's schedule when you save."
              : "Set up open play at a venue that takes outside sessions. Courts are held as soon as you save."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-surface/35 px-2.5 py-1 text-line-dim">
              <MapPin className="size-3.5 text-success" aria-hidden />
              Court fee paid at the venue
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-surface/35 px-2.5 py-1 text-line-dim">
              <Users className="size-3.5 text-success" aria-hidden />
              Players register in the player app
            </span>
            {editing && (
              <span className="inline-flex items-center rounded-full border border-ball/25 bg-ball/8 px-2.5 py-1 font-semibold text-accent">
                Editing
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="mt-5 sm:mt-6">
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

        {!loading && !error && (hosts.length > 0 || editing) && (
          <SessionForm
            key={existing.data?.id ?? "new"}
            hosts={editing && existing.data ? [{ ...existing.data.organizer }] : hosts}
            venues={venues.data ?? []}
            existing={existing.data}
            pending={mutation.isPending}
            error={mutation.error}
            submitLabel={editing ? "Save changes" : "Create session"}
            onSubmit={(input) =>
              mutation.mutate(input, {
                onSuccess: (s) => {
                  toast({
                    tone: "success",
                    message:
                      s.status === "pending_approval"
                        ? `Saved. ${s.venue.name} approves sessions before they go public; you'll see it here once they do.`
                        : editing
                          ? "Session saved."
                          : `${s.title} is open for registration.`,
                  });
                  navigate(`/organizer/sessions/${s.id}/run`);
                },
              })
            }
          />
        )}
      </div>
    </div>
  );
}
