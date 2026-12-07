import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ApiError, useClubDirectory, useCreateCommunity, useMe, type CommunityInput } from "@courtflex/api";
import { Button, useOnline, useToast } from "@courtflex/ui";
import { ClubCover, ClubLogo } from "@courtflex/features";
import { PageBack } from "../components/PageBack";
import { StepProgress } from "../components/StepProgress";
import { CommunityForm, communityDraft } from "./CommunityForm";

const steps = ["The club", "Where you play", "House rules", "Joining and payments"];

/** Which step a field lives on, so a server error sends the person back to fix it. */
function stepOfField(field: string): number {
  if (field === "waiver" || field.startsWith("payment") || /^(gcash|maya)/.test(field)) return 3;
  if (["city", "province", "home_venue_id", "contact_phone", "contact_email"].includes(field)) return 1;
  if (["join_policy", "cancellation_hours", "rules"].includes(field)) return 2;
  return 0;
}

/** Starting a club: a short, guided setup with a live preview of the club card. */
export function StartClubPage() {
  const me = useMe();
  const create = useCreateCommunity();
  const navigate = useNavigate();
  const toast = useToast();
  const online = useOnline();
  const venues = useClubDirectory({ type: "venue" });
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<CommunityInput>(() => communityDraft());
  const venueName = venues.data?.find((v) => v.id === draft.home_venue_id)?.name ?? null;
  const essentials = [draft.name, draft.tagline, draft.city, draft.description].filter(
    (x) => x.trim().length > 0,
  ).length;
  const last = step === steps.length - 1;

  const go = (next: number) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Starting a club is an organizer job. Players, venue staff and venue owners are turned away
  // by the API too, so explain it here instead of failing at the end of the form.
  if (me.data && !me.data.can_start_club) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <PageBack to="/organizer">Organizer</PageBack>
        <section className="app-panel mt-4 p-5 sm:p-7">
          <p className="app-eyebrow">Organizers only</p>
          <h1 className="mt-2 text-2xl leading-tight font-extrabold tracking-[-0.035em] sm:text-3xl">
            Only organizers can start a club
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-line-dim">
            Starting a club is limited to organizer accounts and CourtFlex admins. You can still join any club
            in the directory and play their sessions.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-line-dim">
            Run a group and want your own club? Ask CourtFlex support to set your account up as an organizer.
          </p>
          <Link
            to="/organizer"
            className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink transition hover:bg-ball-bright"
          >
            Back to the organizer dashboard
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to="/organizer">Organizer</PageBack>

      <header className="app-hero">
        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7 lg:p-8">
          <div className="max-w-2xl">
            <p className="app-eyebrow">
              <Sparkles className="size-3.5" aria-hidden />
              Build your community
            </p>
            <h1 className="app-page-title mt-3">Start a club</h1>
            <div className="app-page-lede">
              Bring your group together under one name: your home court, your house rules, and how dues work.
              Send it for review and you can host sessions at any venue that allows it.
            </div>
          </div>

          <ul className="flex flex-wrap gap-2">
            <Fact icon={ShieldCheck}>Checked before it's listed</Fact>
            <Fact icon={UsersRound}>Free to start</Fact>
            <Fact icon={Wallet}>Collect dues in GCash or Maya</Fact>
          </ul>
        </div>
      </header>

      <div className="mt-6 flex flex-col-reverse gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0">
          <section className="app-panel min-w-0 overflow-hidden">
            <StepProgress steps={steps} step={step} badge="New club" />
            <div className="p-5 sm:p-7 lg:p-8">
              <CommunityForm
                formId="start-club"
                step={step}
                pending={create.isPending}
                error={create.error}
                submitLabel="Send for review"
                onChange={setDraft}
                onSubmit={(input) =>
                  create.mutate(input, {
                    onSuccess: (club) => {
                      toast({
                        tone: "success",
                        message: `${club.name} is waiting for review. You can set up membership plans while you wait.`,
                      });
                      navigate(`/organizer/clubs/community/${club.slug}/manage`);
                    },
                    // The server checks are the real ones: land on the first step with a problem.
                    onError: (e) => {
                      if (!(e instanceof ApiError) || e.status !== 422) return;
                      const hit = Object.keys(e.errors).map(stepOfField);
                      if (hit.length) go(Math.min(...hit));
                    },
                  })
                }
              />
            </div>

            <div className="flex flex-col gap-3 border-t border-line/10 bg-court-deep/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <p className="hidden max-w-xs text-xs leading-relaxed text-line-dim sm:block">
                {last
                  ? essentials === 4
                    ? "Looking good. Send it in whenever you're ready."
                    : `${essentials} of 4 essentials added: name, one line, city and about.`
                  : `${steps.length - step - 1} ${steps.length - step - 1 === 1 ? "step" : "steps"} left · about five minutes in total`}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {step > 0 && (
                  <Button type="button" size="lg" onClick={() => go(step - 1)} className="w-full sm:w-auto">
                    <ArrowLeft className="size-4" aria-hidden />
                    Back
                  </Button>
                )}
                {last ? (
                  <Button
                    // Own key: without it React turns the "Next step" button into
                    // this one mid-click, and the click's default action submits
                    // the form, skipping the last step.
                    key="submit"
                    type="submit"
                    form="start-club"
                    variant="primary"
                    size="lg"
                    loading={create.isPending}
                    disabled={!online}
                    className="w-full sm:w-auto"
                  >
                    Send for review
                  </Button>
                ) : (
                  <Button
                    key="next"
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={(event) => {
                      event.preventDefault();
                      go(step + 1);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Next step
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:self-start">
          <ClubPreview draft={draft} venueName={venueName} />
          <WhatHappensNext />
        </aside>
      </div>
    </div>
  );
}

/** A small promise about starting a club, under the page title. */
function Fact({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-court-deep/40 px-3 py-1.5 text-xs font-semibold text-line-dim">
      <Icon className="size-3.5 shrink-0 text-accent" aria-hidden />
      {children}
    </li>
  );
}

/** The club card as players will see it in the directory, filled in as you type. */
function ClubPreview({ draft, venueName }: { draft: CommunityInput; venueName: string | null }) {
  const name = draft.name.trim() || "Your club";
  return (
    <section aria-labelledby="club-preview-h" className="app-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line/10 px-4 py-3">
        <h2
          id="club-preview-h"
          className="text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase"
        >
          Your club card
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-field/30 bg-field/10 px-2 py-0.5 text-[0.62rem] font-bold text-success">
          <span className="size-1.5 animate-pulse rounded-full bg-field" aria-hidden />
          Live
        </span>
      </div>

      <div className="relative">
        <ClubCover name={name} url={draft.cover_url} className="h-24" />
        <span
          className="absolute inset-0 bg-linear-to-t from-court-deep/85 via-court-deep/15 to-transparent"
          aria-hidden
        />
        <ClubLogo name={name} url={draft.logo_url} className="absolute -bottom-6 left-4 bg-court-deep" />
      </div>

      <div className="px-4 pt-9 pb-4">
        <h3 className="text-lg leading-snug font-bold tracking-[-0.02em]">
          {draft.name.trim() || <span className="text-line-dim">Your club name</span>}
        </h3>
        <p className="mt-1 text-sm text-line-dim">{draft.tagline.trim() || "One line about the club"}</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-line-dim">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          {[draft.city, draft.province].filter((x) => x.trim()).join(", ") || "City, province"}
        </p>
        {venueName && <p className="mt-0.5 truncate pl-5 text-sm text-line-dim">Plays at {venueName}</p>}

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-line/20 bg-court-raised/60 px-2.5 py-1 text-[0.65rem] font-semibold text-line-dim">
            {draft.join_policy === "open" ? "Anyone can join" : "Approval to join"}
          </span>
          <span className="rounded-full border border-signal-amber/30 bg-signal-amber/10 px-2.5 py-1 text-[0.65rem] font-semibold text-signal-amber">
            Waiting for review
          </span>
        </div>
      </div>
    </section>
  );
}

/** Three plain steps, so nobody wonders what sending it in does. */
function WhatHappensNext() {
  const steps = [
    {
      title: "We check your details",
      body: "Someone on the CourtFlex team reads every new club before it goes in the directory.",
    },
    {
      title: "Set up plans while you wait",
      body: "Add memberships, dues and your GCash or Maya account on the club page.",
    },
    {
      title: "Host your first session",
      body: "Once you're in, host at any venue that takes community sessions.",
    },
  ];
  return (
    <section aria-labelledby="next-h" className="app-panel p-4 sm:p-5">
      <h2 id="next-h" className="text-[0.65rem] font-bold tracking-[0.16em] text-line-dim uppercase">
        What happens next
      </h2>
      <ol className="mt-3 flex flex-col gap-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/50 text-[0.65rem] font-bold text-line-dim tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{s.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 flex items-center gap-1.5 border-t border-line/10 pt-3 text-xs text-line-dim">
        <Check className="size-3.5 shrink-0 text-success" aria-hidden />
        You can edit every detail later.
      </p>
      <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-accent">
        Takes about five minutes
        <ArrowRight className="size-3.5" aria-hidden />
      </p>
    </section>
  );
}
