import { createBrowserRouter, Outlet } from "react-router";
import { ScrollToTop } from "@courtflex/features";
import { RequireAdminPage, RequireSystemAccess, RequireSystemAdmin, SignInRedirect } from "./guards";
import { AdminLayout } from "../layouts/AdminLayout";
import { DashboardPage } from "../modules/dashboard/DashboardPage";
import { NotFoundPage } from "../modules/NotFoundPage";
import { ClubsPage, VenuesPage } from "../modules/orgs/ListPages";
import { ClubDetailPage, VenueDetailPage } from "../modules/orgs/DetailPages";
import { UserDetailPage, UsersPage } from "../modules/users/UsersPages";
import { BillingPage } from "../modules/billing/BillingPage";
import { SubscriptionPaymentsPage } from "../modules/billing/SubscriptionPaymentsPage";
import { PaymentChannelsPage } from "../modules/billing/PaymentChannelsPage";
import { CompetitionPage } from "../modules/competition/CompetitionPage";
import { AuditLogPage } from "../modules/platform/AuditLogPage";
import { AdvertisementsPage } from "../modules/platform/AdvertisementsPage";
import { CommunityFeedPage } from "../modules/platform/CommunityFeedPage";
import { AnnouncementsPage } from "../modules/platform/AnnouncementsPage";
import { DatabaseBackupsPage } from "../modules/platform/DatabaseBackupsPage";
import { ErrorLogsPage } from "../modules/platform/ErrorLogsPage";
import { SyncHealthPage } from "../modules/platform/SyncHealthPage";
import { SettingsPage } from "../modules/platform/SettingsPage";
import { ProfilePage } from "../modules/profile/ProfilePage";
import { OrganizerRequestsPage } from "../modules/organizers/OrganizerRequestsPage";
import { FeedbackDetailPage, FeedbackInboxPage } from "../modules/feedback/FeedbackPages";

/** Paths below are inside /admin. Everyone signs in on the shared page at /login. */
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
          // Admins run everything. System Admins also run the community feed,
          // and the system pages are theirs alone.
          element: <RequireSystemAccess />,
          children: [
            {
              element: <AdminLayout />,
              children: [
                {
                  element: <RequireAdminPage />,
                  children: [
                    { path: "/", element: <DashboardPage /> },
                    { path: "/venues", element: <VenuesPage /> },
                    { path: "/venues/:id", element: <VenueDetailPage /> },
                    { path: "/clubs", element: <ClubsPage /> },
                    { path: "/clubs/:id", element: <ClubDetailPage /> },
                    { path: "/users", element: <UsersPage /> },
                    { path: "/organizer-requests", element: <OrganizerRequestsPage /> },
                    { path: "/users/:id", element: <UserDetailPage /> },
                    { path: "/billing", element: <BillingPage /> },
                    { path: "/subscription-payments", element: <SubscriptionPaymentsPage /> },
                    { path: "/payment-channels", element: <PaymentChannelsPage /> },
                    { path: "/competition", element: <CompetitionPage /> },
                    { path: "/audit-log", element: <AuditLogPage /> },
                    { path: "/announcements", element: <AnnouncementsPage /> },
                    { path: "/advertisements", element: <AdvertisementsPage /> },
                    { path: "/feedback", element: <FeedbackInboxPage /> },
                    { path: "/feedback/:id", element: <FeedbackDetailPage /> },
                    { path: "/settings", element: <SettingsPage /> },
                  ],
                },
                { path: "/community-feed", element: <CommunityFeedPage /> },
                // Admins and System Admins both review offline sync.
                { path: "/sync-health", element: <SyncHealthPage /> },
                { path: "/profile", element: <ProfilePage /> },
                {
                  element: <RequireSystemAdmin />,
                  children: [
                    { path: "/database-backups", element: <DatabaseBackupsPage /> },
                    { path: "/error-logs", element: <ErrorLogsPage /> },
                  ],
                },
                { path: "*", element: <NotFoundPage /> },
              ],
            },
          ],
        },
      ],
    },
  ],
  { basename: "/admin" },
);
