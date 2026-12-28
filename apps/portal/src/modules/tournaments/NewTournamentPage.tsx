import { Link, useNavigate } from "react-router";
import { ChevronLeft } from "lucide-react";
import { PageHeader, useToast } from "@courtflex/ui";
import { TournamentWizard } from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { PortalPage } from "../../shared/PageChrome";
import { NotFoundPage } from "../clubs/NotFoundPage";

/**
 * Run a tournament at this venue: players register on its page, and when it
 * starts the draw is seeded by rating and every match is scored live.
 */
export function NewTournamentPage() {
  const { club, can } = useClubContext();
  const navigate = useNavigate();
  const toast = useToast();

  if (!can("manageOpenPlay"))
    return <NotFoundPage message="Your role can't run tournaments at this venue." />;
  if (club.read_only)
    return <NotFoundPage message="This venue is read-only, so new tournaments can't be started." />;

  const back = () => navigate("..", { relative: "path" });
  return (
    <PortalPage>
      <Link
        to=".."
        relative="path"
        className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim transition-colors hover:text-line"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Tournaments
      </Link>
      <PageHeader
        eyebrow="Competition at your venue"
        title="Run a tournament"
        description="Players register on its page. When you start it, the draw is seeded by rating and every match is scored live."
        className="my-5"
      />
      <TournamentWizard
        hosts={[{ type: "venue", id: club.id, name: club.name, venue_id: club.id }]}
        timeZone={club.timezone}
        venueCity={club.city}
        onCancel={back}
        onCreated={(t) => {
          toast({ tone: "success", message: `${t.name} is taking entries.` });
          back();
        }}
      />
    </PortalPage>
  );
}
