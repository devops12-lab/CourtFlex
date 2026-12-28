import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import type { ClubProfile, OrganizerType } from "@courtflex/api";
import { useClubProfile, useDeleteCommunity, useUpdateCommunity } from "@courtflex/api";
import { Button, ErrorState, Field, Input, Sheet, Skeleton, Tabs, useToast } from "@courtflex/ui";
import { ClubLogo, LedgerPanel, MembersPanel, PlansEditor } from "@courtflex/features";
import { CommunityForm } from "./CommunityForm";
import { NotFound } from "./NotFound";
import { PageBack } from "../components/PageBack";

type Tab = "members" | "plans" | "payments" | "details";

/** Owners and admins run their community club here. Venues are managed in the owner portal (/owner). */
export function ManageClubPage() {
  const { type, slug } = useParams();
  const profile = useClubProfile(type as OrganizerType, slug);
  const [tab, setTab] = useState<Tab>("members");

  if (profile.isPending) return <Skeleton className="mx-auto h-96 max-w-6xl" />;
  if (profile.error) return <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} />;
  const club = profile.data;
  if (club.type === "venue")
    return <NotFound message="Venues are managed by their staff in the CourtFlex owner portal." />;
  if (!club.me.can_manage) return <NotFound message="Only the club's owner and admins can manage it." />;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to="/organizer" className="mb-0">
        {club.name}
      </PageBack>
      <section className="app-hero mt-3" aria-labelledby="manage-club-h">
        <div className="relative z-10 flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex min-w-0 items-center gap-4 max-sm:flex-col max-sm:items-start">
            <ClubLogo name={club.name} url={club.logo_url} />
            <div className="min-w-0">
              <span className="inline-flex h-6 items-center rounded-full border border-ball/25 bg-ball/8 px-2.5 text-2xs font-bold tracking-[0.12em] text-accent uppercase">
                Club workspace
              </span>
              <h1
                id="manage-club-h"
                className="mt-2 text-2xl leading-tight font-extrabold tracking-[-0.035em] text-balance sm:text-3xl"
              >
                Manage {club.name}
              </h1>
              <p className="mt-1 text-sm text-line-dim">
                {club.city ? `${club.city} · ` : ""}Members, memberships and money.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-line-dim">
              <strong className="font-condensed text-line">{club.member_count}</strong> members
            </span>
            <span className="rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-line-dim">
              <strong className="font-condensed text-line">{club.stats.sessions_held}</strong> sessions held
            </span>
            <span className="rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-line-dim">
              <strong className="font-condensed text-line">{club.stats.players_hosted}</strong> players hosted
            </span>
          </div>
        </div>
      </section>
      <Tabs
        className="mt-5 sm:mt-6"
        label="Manage club"
        value={tab}
        onChange={setTab}
        items={[
          { value: "members", label: "Members", count: club.member_count },
          { value: "plans", label: "Plans" },
          { value: "payments", label: "Payments" },
          { value: "details", label: "Details" },
        ]}
      >
        {(t) =>
          t === "members" ? (
            <MembersPanel
              type="community"
              id={club.id}
              canChooseAdmins={club.me.role === "owner"}
              readOnly={false}
            />
          ) : t === "plans" ? (
            <PlansEditor type="community" id={club.id} readOnly={false} />
          ) : t === "payments" ? (
            <LedgerPanel type="community" id={club.id} kinds={["session_fee", "tournament_fee", "membership_dues"]} />
          ) : (
            <DetailsTab club={club} />
          )
        }
      </Tabs>
    </div>
  );
}

function DetailsTab({ club }: { club: ClubProfile }) {
  const update = useUpdateCommunity(club.id);
  const toast = useToast();
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-6">
      <CommunityForm
        initial={club}
        pending={update.isPending}
        error={update.error}
        submitLabel="Save details"
        onSubmit={(input) =>
          update.mutate(input, {
            onSuccess: (c) => {
              toast({ tone: "success", message: "Club details saved." });
              if (c.slug !== club.slug)
                navigate(`/organizer/clubs/community/${c.slug}/manage`, { replace: true });
            },
          })
        }
      />
      <DeleteClubPanel club={club} />
    </div>
  );
}

/** Removes the club and everything it hosted. Only the club's owners and admins see this tab. */
function DeleteClubPanel({ club }: { club: ClubProfile }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const remove = useDeleteCommunity(club.id);
  const toast = useToast();
  const navigate = useNavigate();
  const close = () => {
    remove.reset();
    setOpen(false);
    setTyped("");
  };
  return (
    <section aria-labelledby="delete-club-h" className="app-panel border-signal-red/25 p-5">
      <h2 id="delete-club-h" className="text-lg font-bold tracking-[-0.02em]">
        Delete club
      </h2>
      <p className="mt-1 max-w-prose text-sm text-line-dim">
        Removes {club.name}, its members and the sessions and tournaments it hosted. Recorded payments stay in
        the ledger. This can't be undone.
      </p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        Delete club
      </Button>
      <Sheet
        open={open}
        onClose={close}
        title={`Delete ${club.name}?`}
        description="Members are removed and every session and tournament this club hosted is deleted. Payments already recorded stay on record."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Keep club</Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              disabled={typed.trim() !== club.name}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => {
                    toast({ tone: "success", message: `${club.name} was deleted.` });
                    close();
                    navigate("/organizer");
                  },
                })
              }
            >
              Delete club
            </Button>
          </div>
        }
      >
        <Field label={`Type "${club.name}" to confirm`}>
          {(p) => (
            <Input {...p} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          )}
        </Field>
        {remove.error && (
          <p role="alert" className="mt-3 border-l-2 border-signal-red pl-3 text-sm">
            {remove.error.message}
          </p>
        )}
      </Sheet>
    </section>
  );
}
