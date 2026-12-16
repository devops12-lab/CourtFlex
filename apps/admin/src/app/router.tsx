import { createBrowserRouter, Outlet } from "react-router";
import { ScrollToTop } from "@courtflex/features";
import { RequireAdmin, RequireSystemAccess, SignInRedirect } from "./guards";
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
import { AnnouncementsPage } from "../modules/platform/AnnouncementsPage";
import { DatabaseBackupsPage } from "../modules/platform/DatabaseBackupsPage";
import { ErrorLogsPage } from "../modules/platform/ErrorLogsPage";
import { SettingsPage } from "../modules/platform/SettingsPage";
import { ProfilePage } from "../modules/profile/ProfilePage";
import { OrganizerRequestsPage } from "../modules/organizers/OrganizerRequestsPage";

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
          element: <RequireAdmin />,
          children: [
            {
              element: <AdminLayout />,
              children: [
                { path: "/", element: <DashboardPage /> },
                { path: "/venues", element: <VenuesPage /> },
                { path: "/venues/:id", element: <VenueDetailPage /> },
                { path: "/clubs", element: <ClubsPage /> },
                { path: "/clubs/:id", element: <ClubDetailPage /> },
                { path: "/users", element: <UsersPage /> },
                { path: "/organizer-requests", element: <OrganizerRequestsPage /> },
                { path: "/users/:id", element: <UserDetailPage /> },
                { path: "/profile", element: <ProfilePage /> },
                { path: "/billing", element: <BillingPage /> },
                { path: "/subscription-payments", element: <SubscriptionPaymentsPage /> },
                { path: "/payment-channels", element: <PaymentChannelsPage /> },
                { path: "/competition", element: <CompetitionPage /> },
                { path: "/audit-log", element: <AuditLogPage /> },
                { path: "/announcements", element: <AnnouncementsPage /> },
                { path: "/advertisements", element: <AdvertisementsPage /> },
                { path: "/settings", element: <SettingsPage /> },
                {
                  element: <RequireSystemAccess />,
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
