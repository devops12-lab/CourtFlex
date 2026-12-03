import { useState } from "react";
import { Link } from "react-router";
import { Plus, Trophy } from "lucide-react";
import { useOrganizerSessions } from "@courtflex/api";
import { PageHeader, Tabs } from "@courtflex/ui";
import { SessionGrid } from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { ReadOnlyNote } from "../../shared/FormFeedback";
import { PortalEyebrow, PortalPage, portalPrimaryLink } from "../../shared/PageChrome";

type Tab = "upcoming" | "pending" | "past";

/** Every open play session on this venue's courts: its own, and community clubs' sessions. */
export function OpenPlayPage() {
  const { club, can } = useClubContext();
  const [tab, setTab] = useState<Tab>("upcoming");
  const upcoming = useOrganizerSessions("venue", club.id, "upcoming");
  const pending = useOrganizerSessions("venue", club.id, "pending");
  const past = useOrganizerSessions("venue", club.id, "past");
  const lists = { upcoming, pending, past };
  const current = lists[tab];
  const canCreate = can("manageOpenPlay") && !club.read_only;

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={Trophy}>Sessions on your courts</PortalEyebrow>}
        title="Open play"
        description={`Your sessions and community clubs' sessions on your courts. ${
          club.settings.allow_player_open_play
            ? club.settings.require_open_play_approval
              ? "Community sessions wait for your approval."
              : "Community sessions go live without approval."
            : "Community sessions are turned off in Settings."
        }`}
        actions={
          canCreate ? (
            <Link to="new" className={portalPrimaryLink}>
              <Plus className="size-4" aria-hidden />
              New session
            </Link>
          ) : undefined
        }
      />
      <div className="mt-4">
        <ReadOnlyNote />
      </div>
      <Tabs
        className="mt-7"
        label="Sessions"
        value={tab}
        onChange={setTab}
        items={[
          { value: "upcoming", label: "Upcoming and live", count: upcoming.data?.length },
          ...(can("approvePlayerOpenPlay")
            ? [{ value: "pending" as const, label: "Needs approval", count: pending.data?.length }]
            : []),
          { value: "past", label: "Past", count: past.data?.length },
        ]}
      >
        {() => (
          <SessionGrid
            sessions={current.data}
            loading={current.isPending}
            error={current.error}
            onRetry={() => current.refetch()}
            linkTo={(s) => s.id}
            empty={
              tab === "pending"
                ? { title: "Nothing to approve", body: "Community sessions that need your OK show up here." }
                : tab === "past"
                  ? { title: "No past sessions yet" }
                  : {
                      title: "No sessions coming up",
                      body: canCreate ? "Create one, or let community clubs host on your courts." : undefined,
                    }
            }
          />
        )}
      </Tabs>
    </PortalPage>
  );
}
