import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useParams } from "react-router";
import { ApiError, isOfflineSyncEnabled, useMe } from "@courtflex/api";
import { CourtScorerRedirect, InstallAppAlert, ScrollToTop, UmpireDashboard } from "@courtflex/features";
import { ErrorBoundary, ImageLightboxProvider, PageLoader, ToastProvider } from "@courtflex/ui";
import { PlayerLayout, PublicOrPlayer, RequireOrganizer, RequirePlayerReady, RequireSession } from "./layout";
import { LoginPage } from "../pages/LoginPage";
import { NotFound } from "../pages/NotFound";
import { LandingPage } from "../pages/landing/LandingPage";
import { RouteSeo } from "./RouteSeo";
import { UpdatePrompt } from "./pwa";

// The landing page and sign-in stay in the entry chunk; every other screen loads
// when it is first visited. Layout still imports the public header/footer from the
// landing module, so that shared chrome is available on the first paint.
/** The Admin portal is its own app, so this is a full page load. */
function AdminLoginRedirect() {
  window.location.replace("/admin/login");
  return <PageLoader />;
}

const SessionsPage = lazy(() => import("../pages/SessionsPage").then((m) => ({ default: m.SessionsPage })));
const SessionPage = lazy(() => import("../pages/SessionPage").then((m) => ({ default: m.SessionPage })));
const OrganizerLayout = lazy(() =>
  import("./organizer-layout").then((m) => ({ default: m.OrganizerLayout })),
);
const RunSessionPage = lazy(() =>
  import("../pages/RunSessionPage").then((m) => ({ default: m.RunSessionPage })),
);
const HostSessionPage = lazy(() =>
  import("../pages/HostSessionPage").then((m) => ({ default: m.HostSessionPage })),
);
const ClubsPage = lazy(() => import("../pages/ClubsPage").then((m) => ({ default: m.ClubsPage })));
const ClubPage = lazy(() => import("../pages/ClubPage").then((m) => ({ default: m.ClubPage })));
const StartClubPage = lazy(() =>
  import("../pages/StartClubPage").then((m) => ({ default: m.StartClubPage })),
);
const ManageClubPage = lazy(() =>
  import("../pages/ManageClubPage").then((m) => ({ default: m.ManageClubPage })),
);
const MePage = lazy(() => import("../pages/MePage").then((m) => ({ default: m.MePage })));
const OrganizerPage = lazy(() =>
  import("../pages/organizer/OrganizerPage").then((m) => ({ default: m.OrganizerPage })),
);
const OrganizerSessionsPage = lazy(() =>
  import("../pages/organizer/OrganizerSessionsPage").then((m) => ({
    default: m.OrganizerSessionsPage,
  })),
);
const OrganizerClubsPage = lazy(() =>
  import("../pages/organizer/OrganizerClubsPage").then((m) => ({
    default: m.OrganizerClubsPage,
  })),
);
const OrganizerTournamentsPage = lazy(() =>
  import("../pages/organizer/OrganizerTournamentsPage").then((m) => ({
    default: m.OrganizerTournamentsPage,
  })),
);
const OrganizerProfilePage = lazy(() =>
  import("../pages/organizer/OrganizerProfilePage").then((m) => ({
    default: m.OrganizerProfilePage,
  })),
);
const OrganizerPaymentsPage = lazy(() =>
  import("../pages/organizer/OrganizerPaymentsPage").then((m) => ({
    default: m.OrganizerPaymentsPage,
  })),
);
const RegisterPage = lazy(() =>
  import("../pages/auth/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const VerifyPage = lazy(() => import("../pages/auth/VerifyPage").then((m) => ({ default: m.VerifyPage })));
const ForgotPasswordPage = lazy(() =>
  import("../pages/auth/RecoverPages").then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import("../pages/auth/RecoverPages").then((m) => ({ default: m.ResetPasswordPage })),
);
const OnboardingPage = lazy(() =>
  import("../pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage })),
);
const GenderPage = lazy(() => import("../pages/GenderPage").then((m) => ({ default: m.GenderPage })));
const HomePage = lazy(() => import("../pages/HomePage").then((m) => ({ default: m.HomePage })));
const CourtsPage = lazy(() => import("../pages/CourtsPage").then((m) => ({ default: m.CourtsPage })));
const CourtPage = lazy(() => import("../pages/CourtPage").then((m) => ({ default: m.CourtPage })));
const EditProfilePage = lazy(() =>
  import("../pages/EditProfilePage").then((m) => ({ default: m.EditProfilePage })),
);
const VenueBookingPage = lazy(() =>
  import("../pages/bookings/VenueBookingPage").then((m) => ({ default: m.VenueBookingPage })),
);
const FindBookingPage = lazy(() =>
  import("../pages/bookings/FindBookingPage").then((m) => ({ default: m.FindBookingPage })),
);
const JoinPage = lazy(() => import("../pages/JoinPage").then((m) => ({ default: m.JoinPage })));
const OwnerSignupPage = lazy(() =>
  import("../pages/OwnerSignupPage").then((m) => ({ default: m.OwnerSignupPage })),
);
const OrganizerSignupPage = lazy(() =>
  import("../pages/join/OrganizerSignupPage").then((m) => ({ default: m.OrganizerSignupPage })),
);
const MatchPage = lazy(() => import("../pages/matches/MatchPage").then((m) => ({ default: m.MatchPage })));
const MatchesPage = lazy(() =>
  import("../pages/matches/MatchesPages").then((m) => ({ default: m.MatchesPage })),
);
const NewMatchPage = lazy(() =>
  import("../pages/matches/MatchesPages").then((m) => ({ default: m.NewMatchPage })),
);
const PlayerStatsPage = lazy(() =>
  import("../pages/matches/PlayerStatsPage").then((m) => ({ default: m.PlayerStatsPage })),
);
const RankingsPage = lazy(() =>
  import("../pages/matches/RankingsPage").then((m) => ({ default: m.RankingsPage })),
);
const EventReportPage = lazy(() =>
  import("../pages/EventReportPage").then((m) => ({ default: m.EventReportPage })),
);
const TournamentsPage = lazy(() =>
  import("../pages/tournaments/TournamentsPages").then((m) => ({ default: m.TournamentsPage })),
);
const TournamentPage = lazy(() =>
  import("../pages/tournaments/TournamentsPages").then((m) => ({ default: m.TournamentPage })),
);
const NewTournamentPage = lazy(() =>
  import("../pages/tournaments/NewTournamentPage").then((m) => ({ default: m.NewTournamentPage })),
);
const PublicTournamentBracketPage = lazy(() =>
  import("../pages/public/PublicTournamentBracketPage").then((m) => ({
    default: m.PublicTournamentBracketPage,
  })),
);
const PublicOpenPlayMatchesPage = lazy(() =>
  import("../pages/public/PublicOpenPlayMatchesPage").then((m) => ({
    default: m.PublicOpenPlayMatchesPage,
  })),
);
const PublicLiveBoardPage = lazy(() =>
  import("../pages/public/PublicLiveBoardPage").then((m) => ({
    default: m.PublicLiveBoardPage,
  })),
);
const CourtBookRedirect = lazy(() =>
  import("../pages/bookings/CourtBookRedirect").then((m) => ({ default: m.CourtBookRedirect })),
);
const BookingPage = lazy(() =>
  import("../pages/bookings/BookingPage").then((m) => ({ default: m.BookingPage })),
);
const MyBookingsPage = lazy(() =>
  import("../pages/bookings/MyBookingsPage").then((m) => ({ default: m.MyBookingsPage })),
);
const MyPaymentsPage = lazy(() =>
  import("../pages/MyPaymentsPage").then((m) => ({ default: m.MyPaymentsPage })),
);
const JoinClubPage = lazy(() =>
  import("../pages/join/JoinClubPage").then((m) => ({ default: m.JoinClubPage })),
);
const PrivacyPolicyPage = lazy(() => import("../pages/LegalPage").then((m) => ({ default: m.LegalPage })));
// Same component, distinct lazy chunk name per route for clarity in builds.
const TermsPage = PrivacyPolicyPage;
const CommunityFeedPage = lazy(() =>
  import("../pages/CommunityFeedPages").then((m) => ({ default: m.CommunityFeedPage })),
);
const FeedPostPage = lazy(() =>
  import("../pages/CommunityFeedPages").then((m) => ({ default: m.FeedPostPage })),
);
const FeedbackPage = lazy(() => import("../pages/FeedbackPage").then((m) => ({ default: m.FeedbackPage })));
const NotificationSettingsPage = lazy(() =>
  import("../pages/FeedbackPage").then((m) => ({ default: m.NotificationSettingsPage })),
);
const OrganizerFeedbackPage = lazy(() =>
  import("../pages/FeedbackPage").then((m) => ({ default: m.OrganizerFeedbackPage })),
);
const MembershipPage = lazy(() =>
  import("../pages/join/MembershipPage").then((m) => ({ default: m.MembershipPage })),
);

function VenueRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/venues/${slug}`} replace />;
}

/** Player-app addresses for organizer tools now live under /organizer. */
function OrganizerRedirect({ to }: { to: "manage" | "edit" | "run" }) {
  const { type, slug, sessionId } = useParams();
  return (
    <Navigate
      to={
        to === "manage"
          ? `/organizer/clubs/${type}/${slug}/manage`
          : to === "run"
            ? `/organizer/sessions/${sessionId}/run`
            : `/organizer/sessions/${sessionId}/edit`
      }
      replace
    />
  );
}

/** Organizers run sessions in the organizer area. A co-host without one runs it here. */
function RunSession() {
  const me = useMe();
  if (!me.data) return <PageLoader />;
  if (me.data.is_organizer || me.data.can_organize) return <OrganizerRedirect to="run" />;
  return <RunSessionPage />;
}

/** Organizers create and edit in the organizer area. Players host under their own name here. */
function HostSession() {
  const me = useMe();
  const { sessionId } = useParams();
  if (!me.data) return <PageLoader />;
  if (me.data.is_organizer || me.data.can_organize) {
    return sessionId ? <OrganizerRedirect to="edit" /> : <Navigate to="/organizer/sessions/new" replace />;
  }
  return <HostSessionPage />;
}

/** Shared with main.tsx so the home's banner feed can be warmed at boot. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: isOfflineSyncEnabled() ? "offlineFirst" : "online",
      retry: (count, error) =>
        !(error instanceof ApiError && error.status > 0 && error.status < 500) && count < 2,
    },
    // Changes never wait silently for a connection: the ones that work offline save on the
    // device, the others say at once that they need the internet.
    mutations: { networkMode: isOfflineSyncEnabled() ? "always" : "online" },
  },
});

const router = createBrowserRouter([
  {
    element: (
      <>
        <ScrollToTop />
        <RouteSeo />
        <Outlet />
      </>
    ),
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      // Other names people use for the same pages.
      { path: "/roles/register", element: <Navigate to="/join" replace /> },
      { path: "/courtflex/admin/login", element: <AdminLoginRedirect /> },
      { path: "/forgot-password", element: <ForgotPasswordPage /> },
      { path: "/reset-password", element: <ResetPasswordPage /> },
      // Published legal documents: open to everyone, no account needed.
      { path: "/privacy-policy", element: <PrivacyPolicyPage type="privacy_policy" /> },
      { path: "/terms-and-conditions", element: <TermsPage type="terms_and_conditions" /> },
      // Open to visitors: explore courts and venues without an account. Booking asks them to sign in.
      {
        element: <PublicOrPlayer />,
        children: [
          { path: "/courts", element: <CourtsPage /> },
          { path: "/courts/:courtId", element: <CourtPage /> },
          { path: "/venues/:slug", element: <ClubPage venue /> },
          // Old venue addresses: venues aren't clubs.
          { path: "/clubs/venue/:slug", element: <VenueRedirect /> },
          { path: "/clubs/:type/:slug", element: <ClubPage /> },
          { path: "/venues/:slug/book", element: <VenueBookingPage /> },
          { path: "/find-booking", element: <FindBookingPage /> },
          { path: "/join", element: <JoinPage /> },
          { path: "/join/owner", element: <OwnerSignupPage /> },
          { path: "/join/organizer", element: <OrganizerSignupPage /> },
          // Anyone with the link can watch a match; its scorer scores here.
          { path: "/matches/:matchId", element: <MatchPage /> },
          // Open Play matches keep the open-play prefix in the live scorer URL.
          { path: "/open-play/:sessionId/matches/:matchId", element: <MatchPage /> },
          // Court-level umpire/scorer notifications resolve to the court's live match.
          { path: "/open-play/:sessionId/courts/:courtId/score", element: <CourtScorerRedirect /> },
          { path: "/sessions", element: <SessionsPage /> },
          { path: "/sessions/:sessionId", element: <SessionPage /> },
          { path: "/sessions/:sessionId/report", element: <EventReportPage type="open_play" /> },
          { path: "/rankings", element: <RankingsPage /> },
          { path: "/feed", element: <CommunityFeedPage /> },
          { path: "/feed/:postId", element: <FeedPostPage /> },
          { path: "/feedback", element: <FeedbackPage /> },
          { path: "/tournaments", element: <TournamentsPage /> },
          { path: "/tournaments/:slug/bracket", element: <PublicTournamentBracketPage /> },
          { path: "/tournaments/:slug", element: <TournamentPage /> },
          { path: "/tournaments/:slug/report", element: <EventReportPage type="tournament" /> },
          { path: "/open-play/:slug/matches", element: <PublicOpenPlayMatchesPage /> },
          { path: "/live/:slug", element: <PublicLiveBoardPage /> },
          // Old address for booking one court: opens the venue booking page with that court picked.
          { path: "/courts/:courtId/book", element: <CourtBookRedirect /> },
          // A wrong address says so, instead of asking a visitor to sign in first.
          { path: "*", element: <NotFound /> },
        ],
      },
      {
        element: <RequireSession />,
        children: [
          { path: "/verify", element: <VerifyPage /> },
          { path: "/onboarding", element: <OnboardingPage /> },
          { path: "/welcome/gender", element: <GenderPage /> },
          {
            element: <RequirePlayerReady />,
            children: [
              {
                // The organizer area is restricted strictly to organizers.
                element: <RequireOrganizer />,
                children: [
                  {
                    element: <OrganizerLayout />,
                    children: [
                      { path: "/organizer", element: <OrganizerPage /> },
                      { path: "/organizer/sessions", element: <OrganizerSessionsPage /> },
                      { path: "/organizer/sessions/new", element: <HostSessionPage /> },
                      { path: "/organizer/sessions/:sessionId/edit", element: <HostSessionPage /> },
                      // Check-in, fees and the live queue, inside the organizer's own area.
                      { path: "/organizer/sessions/:sessionId/run", element: <RunSessionPage /> },
                      { path: "/organizer/tournaments", element: <OrganizerTournamentsPage /> },
                      // Tournaments run from here stay in the organizer area, not the player app.
                      { path: "/organizer/tournaments/new", element: <NewTournamentPage /> },
                      { path: "/organizer/tournaments/:slug", element: <TournamentPage /> },
                      // A draw match opened from the organizer area: scored inside the same shell.
                      { path: "/organizer/matches/:matchId", element: <MatchPage /> },
                      // Open Play matches keep the open-play prefix inside the organizer shell.
                      { path: "/organizer/open-play/:sessionId/matches/:matchId", element: <MatchPage /> },
                      {
                        path: "/organizer/open-play/:sessionId/courts/:courtId/score",
                        element: (
                          <CourtScorerRedirect
                            basePrefix="/organizer"
                            sessionPath={(sid) => `/organizer/sessions/${sid}/run`}
                          />
                        ),
                      },
                      { path: "/organizer/clubs", element: <OrganizerClubsPage /> },
                      { path: "/organizer/clubs/new", element: <StartClubPage /> },
                      { path: "/organizer/clubs/:type/:slug/manage", element: <ManageClubPage /> },
                      { path: "/organizer/feed", element: <CommunityFeedPage basePath="/organizer/feed" /> },
                      {
                        path: "/organizer/feed/:postId",
                        element: <FeedPostPage basePath="/organizer/feed" />,
                      },
                      { path: "/organizer/payments", element: <OrganizerPaymentsPage /> },
                      { path: "/organizer/feedback", element: <OrganizerFeedbackPage /> },
                      { path: "/organizer/notifications", element: <NotificationSettingsPage /> },
                      { path: "/organizer/profile", element: <OrganizerProfilePage /> },
                    ],
                  },
                ],
              },
              {
                element: <PlayerLayout />,
                children: [
                  { path: "/home", element: <HomePage /> },
                  { path: "/bookings", element: <MyBookingsPage /> },
                  { path: "/bookings/:bookingId", element: <BookingPage /> },
                  { path: "/me/payments", element: <MyPaymentsPage /> },
                  { path: "/me/profile", element: <EditProfilePage /> },
                  { path: "/me/notifications", element: <NotificationSettingsPage /> },
                  { path: "/matches", element: <MatchesPage /> },
                  // An umpire's courts: current, next and finished matches.
                  { path: "/umpire", element: <UmpireDashboard /> },
                  { path: "/matches/new", element: <NewMatchPage /> },
                  { path: "/players/:playerId", element: <PlayerStatsPage /> },
                  { path: "/tournaments/new", element: <Navigate to="/organizer/tournaments/new" replace /> },
                  { path: "/sessions/new", element: <HostSession /> },
                  { path: "/sessions/:sessionId/run", element: <RunSession /> },
                  { path: "/sessions/:sessionId/edit", element: <HostSession /> },
                  { path: "/clubs", element: <ClubsPage /> },
                  { path: "/clubs/new", element: <Navigate to="/organizer/clubs/new" replace /> },
                  { path: "/clubs/community/:slug/join", element: <JoinClubPage /> },
                  { path: "/clubs/community/:slug/membership", element: <MembershipPage /> },
                  { path: "/clubs/:type/:slug/manage", element: <OrganizerRedirect to="manage" /> },
                  { path: "/me", element: <MePage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ImageLightboxProvider>
            <Suspense fallback={<PageLoader />}>
              <RouterProvider router={router} />
            </Suspense>
            <UpdatePrompt />
            <InstallAppAlert />
          </ImageLightboxProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
