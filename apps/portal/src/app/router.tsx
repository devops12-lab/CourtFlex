import { createBrowserRouter, Outlet } from "react-router";
import { ScrollToTop } from "@courtflex/features";
import { RequireSession, HomeRedirect, SignInRedirect } from "./guards";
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
        { path: "/style", element: <StylePage /> },
        {
          element: <RequireSession />,
          children: [
            { path: "/", element: <HomeRedirect /> },
            { path: "/venues", element: <ClubPickerPage /> },
            {
              path: "/v/:clubSlug",
              element: <ClubLayout />,
              children: [
                { index: true, element: <TodayPage /> },
                { path: "bookings", element: <BookingsPage /> },
                { path: "open-play", element: <OpenPlayPage /> },
                { path: "open-play/new", element: <SessionEditorPage /> },
                { path: "open-play/:sessionId", element: <OpenPlaySessionPage /> },
                { path: "open-play/:sessionId/edit", element: <SessionEditorPage /> },
                { path: "payments", element: <PaymentsPage /> },
                { path: "matches", element: <MatchesPage /> },
                { path: "matches/new", element: <NewMatchPage /> },
                { path: "matches/:matchId", element: <MatchPage /> },
                { path: "tournaments", element: <TournamentsPage /> },
                { path: "tournaments/new", element: <NewTournamentPage /> },
                { path: "tournaments/:slug", element: <TournamentPage /> },
                { path: "courts", element: <CourtsPage /> },
                { path: "courts/:courtId", element: <CourtDetailPage /> },
                { path: "staff", element: <StaffPage /> },
                { path: "profile", element: <ProfilePage /> },
                { path: "settings", element: <SettingsPage /> },
                { path: "subscription", element: <SubscriptionPage /> },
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
