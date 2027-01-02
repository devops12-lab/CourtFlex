import { createBrowserRouter, Outlet } from "react-router";
import { lazyPage, ScrollToTop } from "@courtflex/features";
import { RequireAdminPage, RequireSystemAccess, RequireSystemAdmin, SignInRedirect } from "./guards";
import { AdminLayout } from "../layouts/AdminLayout";
import { DashboardPage } from "../modules/dashboard/DashboardPage";
import { NotFoundPage } from "../modules/NotFoundPage";

// Each page is its own download. The dashboard stays in the main file, and
// `keepPortalOffline` fetches the rest once the browser is quiet.
const ClubsPage = lazyPage(() => import("../modules/orgs/ListPages").then((m) => m.ClubsPage));
const VenuesPage = lazyPage(() => import("../modules/orgs/ListPages").then((m) => m.VenuesPage));
const ClubDetailPage = lazyPage(() => import("../modules/orgs/DetailPages").then((m) => m.ClubDetailPage));
const VenueDetailPage = lazyPage(() => import("../modules/orgs/DetailPages").then((m) => m.VenueDetailPage));
const UserDetailPage = lazyPage(() => import("../modules/users/UsersPages").then((m) => m.UserDetailPage));
const UsersPage = lazyPage(() => import("../modules/users/UsersPages").then((m) => m.UsersPage));
const BillingPage = lazyPage(() => import("../modules/billing/BillingPage").then((m) => m.BillingPage));
const SubscriptionPaymentsPage = lazyPage(() =>
  import("../modules/billing/SubscriptionPaymentsPage").then((m) => m.SubscriptionPaymentsPage),
);
const PaymentChannelsPage = lazyPage(() =>
  import("../modules/billing/PaymentChannelsPage").then((m) => m.PaymentChannelsPage),
);
const CompetitionPage = lazyPage(() =>
  import("../modules/competition/CompetitionPage").then((m) => m.CompetitionPage),
);
const AuditLogPage = lazyPage(() => import("../modules/platform/AuditLogPage").then((m) => m.AuditLogPage));
const AdvertisementsPage = lazyPage(() =>
  import("../modules/platform/AdvertisementsPage").then((m) => m.AdvertisementsPage),
);
const CommunityFeedPage = lazyPage(() =>
  import("../modules/platform/CommunityFeedPage").then((m) => m.CommunityFeedPage),
);
const AnnouncementsPage = lazyPage(() =>
  import("../modules/platform/AnnouncementsPage").then((m) => m.AnnouncementsPage),
);
const DatabaseBackupsPage = lazyPage(() =>
  import("../modules/platform/DatabaseBackupsPage").then((m) => m.DatabaseBackupsPage),
);
const ErrorLogsPage = lazyPage(() =>
  import("../modules/platform/ErrorLogsPage").then((m) => m.ErrorLogsPage),
);
const SyncHealthPage = lazyPage(() =>
  import("../modules/platform/SyncHealthPage").then((m) => m.SyncHealthPage),
);
const SettingsPage = lazyPage(() => import("../modules/platform/SettingsPage").then((m) => m.SettingsPage));
const ProfilePage = lazyPage(() => import("../modules/profile/ProfilePage").then((m) => m.ProfilePage));
const OrganizerRequestsPage = lazyPage(() =>
  import("../modules/organizers/OrganizerRequestsPage").then((m) => m.OrganizerRequestsPage),
);
const FeedbackDetailPage = lazyPage(() =>
  import("../modules/feedback/FeedbackPages").then((m) => m.FeedbackDetailPage),
);
const FeedbackInboxPage = lazyPage(() =>
  import("../modules/feedback/FeedbackPages").then((m) => m.FeedbackInboxPage),
);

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
                    { path: "/feedback", element: <FeedbackInboxPage /> },
                    { path: "/feedback/:id", element: <FeedbackDetailPage /> },
                    { path: "/settings", element: <SettingsPage /> },
                  ],
                },
                { path: "/community-feed", element: <CommunityFeedPage /> },
                { path: "/advertisements", element: <AdvertisementsPage /> },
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
