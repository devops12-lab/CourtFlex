import { Wallet } from "lucide-react";
import { LedgerPanel } from "@courtflex/features";
import { PageHeader } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";
import { NotFoundPage } from "../clubs/NotFoundPage";

/** Everything received at the venue, in one place. */
export function PaymentsPage() {
  const { club, can } = useClubContext();
  if (!can("viewClubReports"))
    return <NotFoundPage message="Only owners and managers can see the venue's payments." />;
  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={Wallet}>Money in</PortalEyebrow>}
        title="Payments"
        description={`Money recorded at ${club.name}: court bookings, plus the fees of the open play and tournaments the venue hosts. Fees of events run by outside organizers go to them, so they aren't listed. Refunds are shown against the payment they came from.`}
      />
      <div className="mt-7 sm:mt-8">
        <LedgerPanel
          type="venue"
          id={club.id}
          kinds={["court_booking", "session_fee", "membership_dues", "court_fee", "tournament_fee"]}
        />
      </div>
    </PortalPage>
  );
}
