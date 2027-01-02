import { createBrowserRouter, Outlet } from "react-router";
import { lazyPage, PageSuspense, ScrollToTop } from "@courtflex/features";
import { RequirePermission, RequireSession, HomeRedirect, SignInRedirect } from "./guards";
import { portalBase } from "./portal-base";
import { ClubLayout } from "../layouts/ClubLayout";
import { ClubPickerPage } from "../modules/clubs/ClubPickerPage";
import { TodayPage } from "../modules/today/TodayPage";
import { NotFoundPage } from "../modules/clubs/NotFoundPage";

// Each page is its own download. The first page of the portal and the pages shown outside its
// layout stay in the main file; `keepPortalOffline` fetches the rest once the browser is quiet.
const StylePage = lazyPage(() => import("../modules/style/StylePage").then((m) => m.StylePage));
const BookingsPage = lazyPage(() => import("../modules/bookings/BookingsPage").then((m) => m.BookingsPage));
const SubscriptionPage = lazyPage(() =>
  import("../modules/subscription/SubscriptionPage").then((m) => m.SubscriptionPage),
);
const CourtsPage = lazyPage(() => import("../modules/courts/CourtsPage").then((m) => m.CourtsPage));
const CourtDetailPage = lazyPage(() =>
  import("../modules/courts/CourtDetailPage").then((m) => m.CourtDetailPage),
);
const StaffPage = lazyPage(() => import("../modules/staff/StaffPage").then((m) => m.StaffPage));
const SettingsPage = lazyPage(() => import("../modules/settings/SettingsPage").then((m) => m.SettingsPage));
const ProfilePage = lazyPage(() => import("../modules/profile/ProfilePage").then((m) => m.ProfilePage));
const FeedbackPage = lazyPage(() => import("../modules/feedback/FeedbackPage").then((m) => m.FeedbackPage));
const PortalFeedPage = lazyPage(() => import("../modules/shared/FeedPages").then((m) => m.PortalFeedPage));
const PortalFeedPostPage = lazyPage(() =>
  import("../modules/shared/FeedPages").then((m) => m.PortalFeedPostPage),
);
const PortalCourtScorerRedirect = lazyPage(() =>
  import("../modules/shared/UmpirePages").then((m) => m.PortalCourtScorerRedirect),
);
const PortalUmpirePage = lazyPage(() =>
  import("../modules/shared/UmpirePages").then((m) => m.PortalUmpirePage),
);
const NotificationSettingsPage = lazyPage(() =>
  import("../modules/shared/NotificationSettingsPage").then((m) => m.NotificationSettingsPage),
);
const OpenPlayPage = lazyPage(() => import("../modules/open-play/OpenPlayPage").then((m) => m.OpenPlayPage));
const OpenPlaySessionPage = lazyPage(() =>
  import("../modules/open-play/OpenPlaySessionPage").then((m) => m.OpenPlaySessionPage),
);
const SessionEditorPage = lazyPage(() =>
  import("../modules/open-play/SessionEditorPage").then((m) => m.SessionEditorPage),
);
const PaymentsPage = lazyPage(() => import("../modules/payments/PaymentsPage").then((m) => m.PaymentsPage));
const MatchesPage = lazyPage(() => import("../modules/matches/MatchesPage").then((m) => m.MatchesPage));
const NewMatchPage = lazyPage(() => import("../modules/matches/NewMatchPage").then((m) => m.NewMatchPage));
const MatchPage = lazyPage(() => import("../modules/matches/MatchPage").then((m) => m.MatchPage));
const TournamentsPage = lazyPage(() =>
  import("../modules/tournaments/TournamentsPage").then((m) => m.TournamentsPage),
);
const NewTournamentPage = lazyPage(() =>
  import("../modules/tournaments/NewTournamentPage").then((m) => m.NewTournamentPage),
);
const TournamentPage = lazyPage(() =>
  import("../modules/tournaments/TournamentPage").then((m) => m.TournamentPage),
);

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
            {
              path: "/style",
              element: (
                <PageSuspense>
                  <StylePage />
                </PageSuspense>
              ),
            },
            { path: "/venues", element: <ClubPickerPage /> },
            {
              path: "/v/:clubSlug",
              element: <ClubLayout />,
              children: [
                { index: true, element: <TodayPage /> },
                { path: "umpire", element: <PortalUmpirePage /> },
                { path: "feed", element: <PortalFeedPage /> },
                { path: "feed/:postId", element: <PortalFeedPostPage /> },
                {
                  path: "open-play/:sessionId/courts/:courtId/score",
                  element: <PortalCourtScorerRedirect />,
                },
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
                    // Everyone who works here can host; the owner approves sessions by staff.
                    { path: "open-play/new", element: <SessionEditorPage /> },
                    { path: "open-play/:sessionId/edit", element: <SessionEditorPage /> },
                    { path: "open-play/:sessionId", element: <OpenPlaySessionPage /> },
                    { path: "open-play/:sessionId/matches/:matchId", element: <MatchPage /> },
                  ],
                },
                {
                  element: (
                    <RequirePermission
                      anyOf={["manageOpenPlay"]}
                      message="Your role can't create tournaments."
                    />
                  ),
                  children: [{ path: "tournaments/new", element: <NewTournamentPage /> }],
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
                { path: "notifications", element: <NotificationSettingsPage /> },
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
