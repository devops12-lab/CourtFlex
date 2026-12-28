import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  umpireOverlapMessage,
  useAssignTournamentUmpire,
  useTournamentUmpireCandidates,
  useTournamentUmpires,
  type TournamentUmpires,
} from "@courtflex/api";
import { Button, ErrorState, Sheet, Skeleton, useToast } from "@courtflex/ui";
import { UmpireHistory, UmpireOverlapNotice, UmpirePicker } from "./UmpirePicker";

type TournamentCourt = TournamentUmpires["courts"][number];

/** The umpire on each tournament court. They score every match played there. */
export function TournamentUmpiresPanel({
  tournamentId,
  ended = false,
}: {
  tournamentId: string;
  /** The tournament is over: the umpires can be seen but not changed. */
  ended?: boolean;
}) {
  const umpires = useTournamentUmpires(tournamentId);
  const [court, setCourt] = useState<TournamentCourt | null>(null);

  if (ended && (umpires.data?.history.length ?? 0) === 0) return null;

  return (
    <section aria-labelledby="umpires-h" className="app-panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
          <ShieldCheck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="umpires-h" className="text-base font-bold tracking-[-0.02em]">
            Umpires
          </h2>
          <p className="text-xs text-line-dim">Each umpire scores every match on their court</p>
        </div>
      </header>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        {umpires.isPending ? (
          <Skeleton className="h-20" />
        ) : umpires.error ? (
          <ErrorState message={umpires.error.message} onRetry={() => void umpires.refetch()} />
        ) : (
          <>
            {!ended && umpires.data.courts.length === 0 && (
              <p className="text-sm text-line-dim">This tournament has no courts yet.</p>
            )}
            {!ended && (
              <ul className="flex flex-col gap-2">
                {umpires.data.courts.map((c) => (
                  <li
                    key={c.court_id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line/12 bg-court-deep/25 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{c.court_name}</p>
                      <p className="truncate text-xs text-line-dim">{c.umpire?.name ?? "Organizer scores"}</p>
                    </div>
                    <Button
                      variant="ghost"
                      className="shrink-0"
                      aria-label={`${c.umpire ? "Change" : "Assign"} the umpire for ${c.court_name}`}
                      onClick={() => setCourt(c)}
                    >
                      {c.umpire ? "Change" : "Assign"}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <UmpireHistory entries={umpires.data.history} showCourt />
          </>
        )}
      </div>
      {court && <AssignSheet tournamentId={tournamentId} court={court} onClose={() => setCourt(null)} />}
    </section>
  );
}

function AssignSheet({
  tournamentId,
  court,
  onClose,
}: {
  tournamentId: string;
  court: TournamentCourt;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(court.umpire?.id ?? null);
  const people = useTournamentUmpireCandidates(tournamentId, search);
  const assign = useAssignTournamentUmpire(tournamentId);
  const toast = useToast();
  const overlap = umpireOverlapMessage(assign.error);

  const save = () =>
    assign.mutate(
      { courtId: court.court_id, umpireId: selectedId, allowOverlap: overlap !== null },
      {
        onSuccess: () => {
          toast({
            tone: "success",
            message:
              selectedId === null ? `The organizer scores ${court.court_name} now.` : "Umpire assigned.",
          });
          onClose();
        },
      },
    );

  return (
    <Sheet
      open
      onClose={onClose}
      title={`${court.court_name} umpire`}
      description="Applies to every unfinished and future match on this court. Finished matches keep their umpire."
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={assign.isPending} onClick={save}>
            {overlap ? "Assign anyway" : "Save"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <UmpirePicker
          inputId={`umpire-search-${court.court_id}`}
          search={search}
          onSearch={setSearch}
          candidates={people.data ?? []}
          pending={people.isPending}
          error={people.error?.message}
          selectedId={selectedId}
          onSelect={(id) => {
            assign.reset();
            setSelectedId(id);
          }}
          defaultLabel="Organizer (default)"
        />
        {overlap ? (
          <UmpireOverlapNotice message={overlap} />
        ) : (
          assign.error && (
            <p role="alert" className="text-sm text-signal-red">
              {assign.error.message}
            </p>
          )
        )}
      </div>
    </Sheet>
  );
}
