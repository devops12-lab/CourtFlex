import { FeedbackCenter } from "@courtflex/features";
import { useClubContext } from "../../app/club-context";

/** Feedback from the venue portal goes in as owner or staff feedback, by the role here. */
export function FeedbackPage() {
  const { membership } = useClubContext();
  const role = membership.role_key === "owner" ? "owner" : membership.role_key === "staff" ? "staff" : undefined;
  return <FeedbackCenter role={role} appVersion={import.meta.env.VITE_APP_VERSION} />;
}
