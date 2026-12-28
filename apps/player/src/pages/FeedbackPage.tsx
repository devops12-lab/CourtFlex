// Its own file, so the feedback form loads only when someone opens it.
import { FeedbackCenter, NotificationSettings } from "@courtflex/features";

export { NotificationSettings as NotificationSettingsPage };

export function FeedbackPage() {
  return <FeedbackCenter appVersion={import.meta.env.VITE_APP_VERSION} />;
}

/** In the organizer area it goes in as organizer feedback. */
export function OrganizerFeedbackPage() {
  return <FeedbackCenter role="organizer" appVersion={import.meta.env.VITE_APP_VERSION} />;
}
