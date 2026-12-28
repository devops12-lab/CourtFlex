import { Wallet } from "lucide-react";
import { MyPaymentsPanel } from "@courtflex/features";
import { PageHeader } from "@courtflex/ui";
import { PageBack } from "../components/PageBack";

/** What the signed-in person paid for courts, sessions, tournaments and clubs. */
export function MyPaymentsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageBack to="/bookings">My bookings</PageBack>
      <PageHeader
        eyebrow={
          <>
            <Wallet className="size-3.5" aria-hidden /> Money out
          </>
        }
        title="My payments"
        description="What you paid, who you paid, and anything refunded."
      />
      <div className="mt-6">
        <MyPaymentsPanel />
      </div>
    </div>
  );
}
