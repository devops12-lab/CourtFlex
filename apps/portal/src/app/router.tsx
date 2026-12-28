import { createBrowserRouter, Outlet, useParams } from "react-router";
import { CommunityFeedPage, CourtScorerRedirect, FeedPostPage, ScrollToTop, UmpireDashboard } from "@courtflex/features";
import { RequirePermission, RequireSession, HomeRedirect, SignInRedirect } from "./guards";
import { portalBase } from "./portal-base";
import { ClubLayout } from "../layouts/ClubLayout";
import { ClubPickerPage } from "../modules/clubs/ClubPickerPage";
import { TodayPage } from "../modules/today/TodayPage";
import { BookingsPage } from "../modules/bookings/BookingsPage";
import { SubscriptionPage } from "../modules/subscription/SubscriptionPage";
import { NotFoundPage } from "../modules/clubs/NotFoundPage";
import { StylePage } from "../modules/style/StylePage";
import { CourtsPage } from "../modules/courts/CourtsPage";
import { CourtDetailPage } from "../modules/courts/CourtDetailPage";
import { StaffPage } from "../modules/staff/StaffPage";
import { SettingsPage } from "../modules/settings/SettingsPage";
import { ProfilePage } from "../modules/profile/ProfilePage";
import { FeedbackPage } from "../modules/feedback/FeedbackPage";
import { NotificationSettings } from "@courtflex/features";
import { OpenPlayPage } from "../modules/open-play/OpenPlayPage";
import { OpenPlaySessionPage } from "../modules/open-play/OpenPlaySessionPage";
import { SessionEditorPage } from "../modules/open-play/SessionEditorPage";
import { PaymentsPage } from "../modules/payments/PaymentsPage";
import { MatchesPage } from "../modules/matches/MatchesPage";
import { NewMatchPage } from "../modules/matches/NewMatchPage";
import { MatchPage } from "../modules/matches/MatchPage";
import { TournamentsPage } from "../modules/tournaments/TournamentsPage";
import { NewTournamentPage } from "../modules/tournaments/NewTournamentPage";
import { TournamentPage } from "../modules/tournaments/TournamentPage";

function PortalCourtScorerRedirect() {
  const { clubSlug = "" } = useParams();
  return (
    <CourtScorerRedirect
      basePrefix={`/v/${clubSlug}`}
      sessionPath={(sid) => `/v/${clubSlug}/open-play/${sid}`}
    />
  );
}

/** The same feed players see. Its links to courts and events open the player app. */
function PortalFeedPage() {
  const { clubSlug = "" } = useParams();
  return <CommunityFeedPage basePath={`/v/${clubSlug}/feed`} isSeparateApp />;
}

function PortalFeedPostPage() {
  const { clubSlug = "" } = useParams();
  return <FeedPostPage basePath={`/v/${clubSlug}/feed`} isSeparateApp />;
}

function PortalUmpirePage() {
  const { clubSlug = "" } = useParams();
  return <UmpireDashboard basePrefix={`/v/${clubSlug}`} />;
}

/**
 * The same routes at both bases: /owner for owners and managers, /staff for the rest of a
 * venue's staff. Everyone signs in on the shared page at /login.
 */
export const router = createBrowserRouter(
  [
    {
      element: (
        <>
          <ScrollToTop />
          <Outlet />
        </>
      ),
      children: [
        { path: "/login", element: <SignInRedirect /> },
        {
          element: <RequireSession />,
          children: [
            { path: "/", element: <HomeRedirect /> },
            { path: "/style", element: <StylePage /> },
            { path: "/venues", element: <ClubPickerPage /> },
            {
              path: "/v/:clubSlug",
              element: <ClubLayout />,
              children: [
                { index: true, element: <TodayPage /> },
                { path: "umpire", element: <PortalUmpirePage /> },
                { path: "feed", element: <PortalFeedPage /> },
                { path: "feed/:postId", element: <PortalFeedPostPage /> },
                { path: "open-play/:sessionId/courts/:courtId/score", element: <PortalCourtScorerRedirect /> },
                {
                  element: <RequirePermission anyOf={["viewBookings"]} />,
                  children: [
                    { path: "bookings", element: <BookingsPage /> },
                    { path: "bookings/:bookingId", element: <BookingsPage /> },
                    { path: "matches", element: <MatchesPage /> },
                    { path: "matches/new", element: <NewMatchPage /> },
                    { path: "matches/:matchId", element: <MatchPage /> },
                    { path: "tournaments", element: <TournamentsPage /> },
                    { path: "tournaments/:slug", element: <TournamentPage /> },
                  ],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["manageOpenPlay", "checkInOpenPlay", "approvePlayerOpenPlay"]}
                    />
                  ),
                  children: [
                    { path: "open-play", element: <OpenPlayPage /> },
                    { path: "open-play/:sessionId", element: <OpenPlaySessionPage /> },
                    { path: "open-play/:sessionId/matches/:matchId", element: <MatchPage /> },
                  ],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["manageOpenPlay"]}
                      message="Your role can't create or edit sessions or tournaments."
                    />
                  ),
                  children: [
                    { path: "open-play/new", element: <SessionEditorPage /> },
                    { path: "open-play/:sessionId/edit", element: <SessionEditorPage /> },
                    { path: "tournaments/new", element: <NewTournamentPage /> },
                  ],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["viewClubReports"]}
                      message="Only owners and managers can see the venue's payments."
                    />
                  ),
                  children: [{ path: "payments", element: <PaymentsPage /> }],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["manageCourts", "manageCourtSchedules"]}
                      message="Only owners and managers can manage courts."
                    />
                  ),
                  children: [
                    { path: "courts", element: <CourtsPage /> },
                    { path: "courts/:courtId", element: <CourtDetailPage /> },
                  ],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["manageClubStaff"]}
                      message="Only the venue owner can manage staff."
                    />
                  ),
                  children: [{ path: "staff", element: <StaffPage /> }],
                },
                { path: "profile", element: <ProfilePage /> },
                { path: "feedback", element: <FeedbackPage /> },
                { path: "notifications", element: <NotificationSettings /> },
                {
                  element: (
                    <RequirePermission
                      anyOf={["updateClub"]}
                      message="Only the venue owner can change venue settings."
                    />
                  ),
                  children: [{ path: "settings", element: <SettingsPage /> }],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["manageClubSubscription"]}
                      message="Only the venue owner can manage the venue plan and billing."
                    />
                  ),
                  children: [{ path: "subscription", element: <SubscriptionPage /> }],
                },
              ],
            },
          ],
        },
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ],
  { basename: portalBase() },
);
