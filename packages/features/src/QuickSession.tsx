import { useContext, useEffect, useId, useRef, useState } from "react";
import { UNSAFE_DataRouterContext, useBlocker } from "react-router";
import { CalendarDays, ClipboardCheck, MapPin, Swords } from "lucide-react";
import type { OpenPlaySession, SavedSession, SessionDetail, SessionInput } from "@courtflex/api";
import {
  ApiError,
  repeatDates,
  useCourtOptions,
  useQualifyingStatus,
  useSaveSession,
  useSaveSkillGroups,
  useSessionCover,
  useSessionLifecycle,
  useUpdateSession,
} from "@courtflex/api";
import { Button, ConfirmSheet, useOnline, useToast } from "@courtflex/ui";
import type { CoHost } from "./CoHosts";
import { DateProblems } from "./CopySession";
import { SessionRequestNote } from "./CourtRequestNote";
import { StepBar, StepPanel } from "./SessionFormParts";
import {
  changedInput,
  firstGroups,
  type HostOption,
  LAST,
  locksOf,
  newDraft,
  problemsOf,
  readDraft,
  sameGroups,
  type SavedBase,
  savedBase,
  STEPS,
  stepOf,
  withSavedCourts,
} from "./session-draft";
import { DetailsStep, PlayStep, timeText, WhenStep, WhereStep } from "./SessionSteps";

interface FormProps {
  hosts: HostOption[];
  /** Set for owners and staff, who host on their own venue's courts. */
  ownVenue?: { id: string; name: string; needsApproval: boolean };
  /** A player without an organizer account: casual games, paid in cash. */
  casualOnly?: boolean;
  onDone: (session: OpenPlaySession) => void;
  onCancel: () => void;
}

/** A new session in four steps. Every answer starts filled in; only the court has to be picked. */
export function CreateSession(props: FormProps) {
  return <SessionForm {...props} session={null} />;
}

/** The same four steps with the saved answers. Any step opens, and any step saves. */
export function EditSession({ session, ...props }: Omit<FormProps, "hosts"> & { session: SessionDetail }) {
  return <SessionForm {...props} hosts={[session.organizer]} session={session} />;
}

type Intent = "publish" | "draft" | "save";

const words = (e: unknown) =>
  e instanceof ApiError
    ? (Object.values(e.errors)[0]?.[0] ?? e.message)
    : e instanceof Error
      ? e.message
      : "Something went wrong. Try again.";

function SessionForm({
  hosts,
  ownVenue,
  casualOnly,
  session,
  onDone,
  onCancel,
}: FormProps & { session: SessionDetail | null }) {
  const formId = useId();
  const online = useOnline();
  const toast = useToast();
  const topRef = useRef<HTMLDivElement>(null);
  const [openedAt] = useState(() => Date.now());

  // What's saved. A part that saves moves it along, so trying again sends only the rest.
  const [base] = useState<SavedBase | null>(() => session && savedBase(session));
  const [draft, change] = useState(() => base?.draft ?? newDraft(hosts));
  const [savedInput, setSavedInput] = useState<SessionInput | null>(
    () => base && readDraft(draft, base).input,
  );
  const [savedGroups, setSavedGroups] = useState(() => (base ? readDraft(draft, base).groups : []));
  const [untouched] = useState(draft);
  const [cover, setCover] = useState<string | null>(session?.cover_url ?? null);
  // Undefined leaves the saved photo alone.
  const [coverFile, setCoverFile] = useState<File | null | undefined>(undefined);
  const [coHosts, setCoHosts] = useState<CoHost[]>([]);

  const create = useSaveSession();
  const update = useUpdateSession(session?.id ?? "");
  const saveGroups = useSaveSkillGroups(session?.id ?? "");
  const saveCover = useSessionCover();
  const lifecycle = useSessionLifecycle(session?.id ?? "");
  const [saving, setSaving] = useState<Intent | null>(null);
  const [failure, setFailure] = useState<{ error: unknown; partly: boolean } | null>(null);
  const [unfinished, setUnfinished] = useState<SavedSession | null>(null);

  const live = session?.status === "live";
  const stage = useQualifyingStatus(session?.id ?? "", !!live).data?.status?.competition_stage;
  const locks = locksOf(base, stage);
  const read = readDraft(draft, base);
  const patch = savedInput ? changedInput(read.input, savedInput) : read.input;
  const groupsChanged = !!base && !sameGroups(read.groups, savedGroups);
  const isDirty = base
    ? Object.keys(patch).length > 0 || groupsChanged || coverFile !== undefined
    : draft !== untouched || coHosts.length > 0 || coverFile !== undefined;

  // Changing the time of a saved session can leave one of its courts taken.
  const keepsVenue = !!base && !read.external && draft.choice?.venueId === base.session.venue.id;
  const options = useCourtOptions(
    keepsVenue ? draft.choice?.venueId : undefined,
    read.startsAt || (session?.starts_at ?? ""),
    read.endsAt || (session?.ends_at ?? ""),
    session?.id,
  );
  const taken = keepsVenue
    ? (options.data ?? []).filter((c) => !c.available && read.courtIds.includes(c.id)).map((c) => c.name)
    : [];
  const problems = problemsOf(draft, read, base, { openedAt, taken, online });

  const movesSlot =
    !!base && !read.external && ["starts_at", "court_ids", "venue_id"].some((key) => key in patch);
  const venueName = draft.choice?.venueName ?? "The venue";
  const asks = base
    ? !movesSlot
      ? null
      : ownVenue
        ? ownVenue.needsApproval
          ? "The venue's owner has to approve the new time or courts before players can join again."
          : null
        : `${venueName} has to approve the new time or courts, unless you already booked them for that time.`
    : draft.choice?.courts.some((c) => c.needs_approval) && !read.external
      ? `${ownVenue ? "The venue's owner" : venueName} has to approve it before players can join. The courts aren't held until then.`
      : null;

  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(session ? LAST : 0);
  // The step whose problem the host has been shown, after trying to go past it.
  const [stopped, setStopped] = useState<number | null>(null);
  const goTo = (next: number) => {
    setStep(next);
    setFurthest((f) => Math.max(f, next));
    setStopped(null);
  };
  const opened = useRef(step);
  useEffect(() => {
    if (opened.current === step) return;
    opened.current = step;
    document.getElementById(`${formId}-step`)?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ block: "start" });
  }, [step, formId]);

  // Set right before leaving with everything saved, so nobody is asked about it.
  const leaving = useRef(false);
  const finish = (saved: OpenPlaySession) => {
    leaving.current = true;
    onDone(saved);
  };

  const fail = (error: unknown, partly = false) => {
    setFailure({ error, partly });
    const refused = error instanceof ApiError ? Object.keys(error.errors) : [];
    if (refused.length === 0) return;
    const first = Math.min(...refused.map(stepOf));
    // The courts went to someone else in the meantime.
    if (first === 1 && !session) change((d) => ({ ...d, choice: null }));
    setStep(first);
  };

  const createNow = (intent: Intent) =>
    create.mutate(
      {
        cover: coverFile,
        dates:
          online && draft.repeatEvery > 0
            ? repeatDates(read.startsAt, draft.repeatEvery, draft.repeatCount)
            : [],
        input: {
          ...read.input,
          status: intent === "draft" ? "draft" : "published",
          co_host_ids: coHosts.map((p) => Number(p.id)),
          group_setup: firstGroups(read.groups, read.courtIds),
        },
      },
      {
        onSuccess: (saved) => {
          const { session: made, created } = saved;
          toast({
            tone: "success",
            message:
              intent === "draft"
                ? "Draft saved. Only the people who run it can see it."
                : // Saved offline, it asks as soon as this device reconnects.
                  made.status === "pending_approval" || asks
                  ? `Sent to ${ownVenue ? "the owner" : made.venue.name}. You're told when they answer.`
                  : created > 0
                    ? `${made.title} is open on ${created + 1} dates.`
                    : `${made.title} is open for registration.`,
          });
          if (saved.problems.length > 0 || saved.failed.length > 0) setUnfinished(saved);
          else finish(made);
        },
        onError: (e) => fail(e),
        onSettled: () => setSaving(null),
      },
    );

  const saveNow = async (existing: SessionDetail, intent: Intent) => {
    let partly = false;
    let latest: OpenPlaySession = existing;
    try {
      if (Object.keys(patch).length > 0) {
        latest = await update.mutateAsync(patch);
        partly = true;
        setSavedInput(read.input);
      }
      if (groupsChanged) {
        const setup = existing.skill_groups;
        const groups = withSavedCourts(read.groups, read.courts, latest);
        await saveGroups.mutateAsync({
          // The first split places players by level. After that, the host's own choice stays.
          assignment: setup?.groups.length ? setup.assignment : "automatic",
          allow_mixed: setup?.allow_mixed ?? false,
          groups: groups.map(({ key: _key, ...group }) => group),
        });
        partly = true;
        setSavedGroups(read.groups);
      }
      if (coverFile !== undefined) {
        await saveCover.mutateAsync({ id: existing.id, file: coverFile });
        partly = true;
        setCoverFile(undefined);
      }
      if (intent === "publish") await lifecycle.mutateAsync("publish");
      toast({
        tone: "success",
        message:
          latest.status === "pending_approval" && existing.status !== "pending_approval"
            ? `Saved. ${latest.venue.name} was asked to approve it. You're told when they answer.`
            : intent === "publish"
              ? `${read.title} is published.`
              : "Saved.",
      });
      finish(latest);
    } catch (e) {
      fail(e, partly);
    } finally {
      setSaving(null);
    }
  };

  const send = (intent: Intent) => {
    const blocked = problems.findIndex((p) => p !== null);
    if (blocked >= 0) {
      setStep(blocked);
      return setStopped(blocked);
    }
    setFailure(null);
    setSaving(intent);
    if (session) void saveNow(session, intent);
    else createNow(intent);
  };

  const refused = failure?.error instanceof ApiError ? Object.entries(failure.error.errors) : [];
  const refusal = failure
    ? refused.length === 0
      ? words(failure.error)
      : (refused.find(([field]) => stepOf(field) === step)?.[1][0] ?? null)
    : null;
  const message =
    (stopped === step ? problems[step] : null) ??
    (refusal && failure?.partly ? `Some of your changes were saved. This one wasn't: ${refusal}` : refusal);

  if (unfinished)
    return (
      <section className="app-panel mx-auto flex w-full max-w-2xl flex-col gap-4 p-5 text-sm" role="status">
        <h2 className="text-lg font-bold">Your session is saved, except for this</h2>
        {unfinished.problems.map((problem) => (
          <p key={problem}>{problem}</p>
        ))}
        {unfinished.failed.length > 0 && (
          <>
            <p>These dates weren&apos;t created. Choose Duplicate on the session to add other dates.</p>
            <DateProblems dates={unfinished.failed} />
          </>
        )}
        <Button variant="primary" size="lg" onClick={() => finish(unfinished.session)}>
          Go to the session
        </Button>
      </section>
    );

  const props = {
    draft,
    read,
    change,
    base,
    locks,
    hosts,
    ownVenue,
    casualOnly,
    error: (field: string) => refused.find(([f]) => f === field)?.[1][0],
  };
  const panel = { id: `${formId}-step`, step: step + 1 };
  const isDraft = session?.lifecycle_stage === "draft";
  // An own venue's new session is kept on the device and sent later. The rest needs the server.
  const cantSend = !online && (!!session || !ownVenue || read.external);
  const busy = saving !== null;

  return (
    <form
      noValidate
      className="mx-auto flex w-full max-w-2xl flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (step === LAST) return send(session ? "save" : "publish");
        if (problems[step]) return setStopped(step);
        goTo(step + 1);
      }}
    >
      {session && <SessionRequestNote session={session} />}
      <div ref={topRef} className="scroll-mt-24">
        <StepBar steps={STEPS} current={step} furthest={furthest} problems={problems} onPick={goTo} />
      </div>

      {step === 0 && (
        <StepPanel
          {...panel}
          icon={CalendarDays}
          title="When do you want to play?"
          description="Next, you see the courts that are free for this whole time."
        >
          <WhenStep {...props} />
        </StepPanel>
      )}
      {step === 1 && (
        <StepPanel
          {...panel}
          icon={MapPin}
          title="Where?"
          description={
            read.external
              ? "Add the address and the courts you'll use."
              : `Courts free on ${timeText(read, draft)}. Pick one or more${ownVenue || session ? "" : " at the same venue"}.`
          }
        >
          <WhereStep {...props} />
        </StepPanel>
      )}
      {step === 2 && (
        <StepPanel
          {...panel}
          icon={Swords}
          title="How do you play?"
          description={
            session
              ? live
                ? "Matches already made are played first."
                : "Players see how it works on the session's page."
              : "Not sure? Keep it as it is. You can change it until matches start."
          }
        >
          <PlayStep {...props} />
        </StepPanel>
      )}
      {step === LAST && (
        <StepPanel
          {...panel}
          icon={ClipboardCheck}
          title={session ? "Details" : "Almost done"}
          description={
            session
              ? "Change anything you like, then save."
              : "Everything is filled in. Change what you like."
          }
        >
          <DetailsStep
            {...props}
            asks={asks}
            cover={cover}
            onCover={(url) => {
              setCover(url);
              if (url === null) setCoverFile(null);
            }}
            onCoverFile={setCoverFile}
            coHosts={coHosts}
            onCoHosts={setCoHosts}
          />
        </StepPanel>
      )}

      {message && (
        <p
          role="alert"
          className="rounded-xl border border-signal-red/45 bg-signal-red/8 px-3.5 py-3 text-sm font-medium"
        >
          {message}
        </p>
      )}
      {asks && session && step < LAST && <p className="text-sm text-line-dim">{asks}</p>}
      {cantSend && (session || step === LAST) && (
        <p role="status" className="text-sm text-line-dim">
          You&apos;re offline. Reconnect to {session ? "save" : "send"} this.
        </p>
      )}

      <div className="flex gap-2">
        <Button size="lg" disabled={busy} onClick={() => (step === 0 ? onCancel() : goTo(step - 1))}>
          {step === 0 ? "Cancel" : "Back"}
        </Button>
        {step < LAST && (
          <Button
            type="submit"
            size="lg"
            data-guide="Next"
            variant={session ? "secondary" : "primary"}
            className="flex-1"
          >
            Next
          </Button>
        )}
        {!session && step === LAST && (
          <Button
            type="submit"
            size="lg"
            data-guide="Publish"
            variant="primary"
            className="flex-1"
            loading={saving === "publish"}
            disabled={cantSend || busy}
          >
            {asks ? "Send for approval" : "Publish"}
          </Button>
        )}
      </div>
      {!session && step === LAST && (
        <Button
          size="lg"
          data-guide="Save draft"
          loading={saving === "draft"}
          disabled={cantSend || busy}
          onClick={() => send("draft")}
        >
          Save draft
        </Button>
      )}
      {session && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="lg"
            data-guide="Save changes"
            variant={isDraft ? "secondary" : "primary"}
            className="flex-1"
            loading={saving === "save"}
            disabled={cantSend || busy || !isDirty}
            onClick={() => send("save")}
          >
            Save changes
          </Button>
          {isDraft && (
            <Button
              size="lg"
              variant="primary"
              className="flex-1"
              loading={saving === "publish"}
              disabled={cantSend || busy}
              onClick={() => send("publish")}
            >
              Publish
            </Button>
          )}
        </div>
      )}
      <LeaveGuard isDirty={isDirty} leaving={leaving} />
    </form>
  );
}

/** Asks before unsaved answers are lost, on another page or when the tab closes. */
function LeaveGuard({ isDirty, leaving }: { isDirty: boolean; leaving: React.RefObject<boolean> }) {
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, leaving]);
  return useContext(UNSAFE_DataRouterContext) ? <PageGuard isDirty={isDirty} leaving={leaving} /> : null;
}

function PageGuard({ isDirty, leaving }: { isDirty: boolean; leaving: React.RefObject<boolean> }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );
  if (blocker.state !== "blocked") return null;
  return (
    <ConfirmSheet
      open
      onClose={() => blocker.reset()}
      title="Leave without saving?"
      body="What you filled in here will be lost."
      confirmLabel="Leave"
      keepLabel="Keep editing"
      onConfirm={() => blocker.proceed()}
    />
  );
}
