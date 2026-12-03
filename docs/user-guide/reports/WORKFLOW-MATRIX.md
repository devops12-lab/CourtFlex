# CourtFlex Workflow Validation Matrix

Generated: 2026-12-03T13:47:25.367Z

| Role | Feature | Route | Workflow Tested | Result | Screenshot | Video | Notes |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| Public | Homepage / Landing | `/` | Load landing page, inspect hero, sections, and navigation | **PASSED** | Yes | Yes | Full-page capture saved at screenshots/public/02-landing-full.png |
| Public | Court Discovery | `/courts` | Browse venues/courts and filter by keyword | **PASSED** | Yes | Yes |  |
| Public | Public Venue Page | `/venues/lapu-lapu-pickleball-club` | Open public venue page and inspect courts and amenities | **PASSED** | Yes | Yes |  |
| Public | Public Court Availability | `/venues/lapu-lapu-pickleball-club/book` | Inspect venue booking screen and live court availability | **PASSED** | Yes | Yes |  |
| Public | Court Details | `/courts/4` | View individual court details and availability | **PASSED** | Yes | Yes |  |
| Public | Find Booking | `/find-booking` | Open guest booking lookup page | **PASSED** | Yes | Yes |  |
| Public | Open Play Discovery | `/sessions` | Browse public open play sessions | **PASSED** | Yes | Yes |  |
| Public | Open Play Session Detail | `/sessions/2` | Open a public open play session detail page | **PASSED** | Yes | Yes |  |
| Public | Tournament Discovery | `/tournaments` | Browse public tournament listings | **PASSED** | Yes | Yes |  |
| Public | Tournament Details | `/tournaments/austin-open-pickleball-championship-2026` | Inspect public tournament details page | **PASSED** | Yes | Yes |  |
| Public | Public Rankings | `/rankings` | View public rankings and leaderboards | **PASSED** | Yes | Yes |  |
| Public | Join Options | `/join` | Open and inspect Join Options (/join) | **PASSED** | Yes | Yes |  |
| Public | Owner Signup Page | `/join/owner` | Open and inspect Owner Signup Page (/join/owner) | **PASSED** | Yes | Yes |  |
| Public | Organizer Signup Page | `/join/organizer` | Open and inspect Organizer Signup Page (/join/organizer) | **PASSED** | Yes | Yes |  |
| Public | Player Registration | `/register` | Open and inspect Player Registration (/register) | **PASSED** | Yes | Yes |  |
| Public | Login Page | `/login` | Open and inspect Login Page (/login) | **PASSED** | Yes | Yes |  |
| Public | Password Recovery | `/forgot-password` | Open and inspect Password Recovery (/forgot-password) | **PASSED** | Yes | Yes |  |
| Player | Player Login & Dashboard | `/home` | Sign in as Player and load /home dashboard | **PASSED** | Yes | Yes |  |
| Player | Notifications | `/home (Notification Drawer)` | Open notification center and view alerts | **PASSED** | Yes | Yes |  |
| Player | Court Discovery | `/courts` | Browse available pickleball venues and courts | **PASSED** | Yes | Yes |  |
| Player | Court Booking | `/venues/lapu-lapu-pickleball-club/book` | Select court/time slot and submit booking | **PARTIALLY PASSED** | Yes | Yes | Inspected venue booking screen and live availability. |
| Player | Booking History | `/bookings` | View player booking list and statuses | **PASSED** | Yes | Yes |  |
| Player | Booking Detail & Payment Status | `/bookings/1` | Open individual booking detail, inspect payment status and actions | **PASSED** | Yes | Yes |  |
| Player | Open Play Sessions | `/sessions` | Browse open play sessions as a signed-in player | **PASSED** | Yes | Yes |  |
| Player | Clubs Directory | `/clubs` | Explore player community clubs | **PASSED** | Yes | Yes |  |
| Player | Tournament Discovery | `/tournaments` | Browse tournaments as a signed-in player | **PASSED** | Yes | Yes |  |
| Player | Match History | `/matches` | View player match history | **PASSED** | Yes | Yes |  |
| Player | Record New Match | `/matches/new` | Inspect new match creation form | **PASSED** | Yes | Yes |  |
| Player | Rankings & Leaderboards | `/rankings` | Inspect rankings and leaderboard scopes | **PASSED** | Yes | Yes |  |
| Player | Player Profile Overview | `/me` | Open /me profile and account hub | **PASSED** | Yes | Yes |  |
| Player | Edit Profile & Location | `/me/profile` | Open edit profile settings screen | **PASSED** | Yes | Yes |  |
| Player | Logout | `/me` | Click Sign out and verify session ends | **PASSED** | No | Yes |  |
| Owner | Owner Login & Venue Picker | `/owner/venues` | Sign in as Owner and view owned venues | **PASSED** | Yes | Yes |  |
| Owner | Owner Dashboard / Court Board | `/owner/v/metro-pickleball-club` | Open Today's court board and inspect live schedule | **PASSED** | Yes | Yes |  |
| Owner | Booking Management | `/owner/v/metro-pickleball-club/bookings` | Inspect venue booking calendar and booking list | **PASSED** | Yes | Yes |  |
| Owner | Court Management | `/owner/v/metro-pickleball-club/courts` | View all venue courts and management actions | **PASSED** | Yes | Yes |  |
| Owner | Open Play Management | `/owner/v/metro-pickleball-club/open-play` | Navigate to Open Play Management (/owner/v/metro-pickleball-club/open-play) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Payments & Reports | `/owner/v/metro-pickleball-club/payments` | Navigate to Payments & Reports (/owner/v/metro-pickleball-club/payments) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Venue Matches | `/owner/v/metro-pickleball-club/matches` | Navigate to Venue Matches (/owner/v/metro-pickleball-club/matches) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Venue Tournaments | `/owner/v/metro-pickleball-club/tournaments` | Navigate to Venue Tournaments (/owner/v/metro-pickleball-club/tournaments) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Staff Management | `/owner/v/metro-pickleball-club/staff` | Navigate to Staff Management (/owner/v/metro-pickleball-club/staff) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Venue Settings | `/owner/v/metro-pickleball-club/settings` | Navigate to Venue Settings (/owner/v/metro-pickleball-club/settings) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Subscription & Plan | `/owner/v/metro-pickleball-club/subscription` | Navigate to Subscription & Plan (/owner/v/metro-pickleball-club/subscription) and verify UI | **PASSED** | Yes | Yes |  |
| Owner | Owner Profile | `/owner/v/metro-pickleball-club/profile` | Navigate to Owner Profile (/owner/v/metro-pickleball-club/profile) and verify UI | **PASSED** | Yes | Yes |  |
| Staff | Staff Login & Venue Picker | `/staff/venues` | Sign in as Staff (front_desk) and verify redirect to /staff/venues | **PASSED** | Yes | Yes | Verified assigned role_key = front_desk with 8 operational permissions. |
| Staff | Staff Dashboard / Court Board | `/staff/v/metro-pickleball-club` | Open Staff Dashboard / Court Board as Front Desk staff (/staff/v/metro-pickleball-club) | **PASSED** | Yes | Yes |  |
| Staff | Booking & Walk-in Management | `/staff/v/metro-pickleball-club/bookings` | Open Booking & Walk-in Management as Front Desk staff (/staff/v/metro-pickleball-club/bookings) | **PASSED** | Yes | Yes |  |
| Staff | Open Play Check-in | `/staff/v/metro-pickleball-club/open-play` | Open Open Play Check-in as Front Desk staff (/staff/v/metro-pickleball-club/open-play) | **PASSED** | Yes | Yes |  |
| Staff | On-site Payments | `/staff/v/metro-pickleball-club/payments` | Open On-site Payments as Front Desk staff (/staff/v/metro-pickleball-club/payments) | **PASSED** | Yes | Yes |  |
| Staff | Match Scoring | `/staff/v/metro-pickleball-club/matches` | Open Match Scoring as Front Desk staff (/staff/v/metro-pickleball-club/matches) | **PASSED** | Yes | Yes |  |
| Staff | Venue Tournaments | `/staff/v/metro-pickleball-club/tournaments` | Open Venue Tournaments as Front Desk staff (/staff/v/metro-pickleball-club/tournaments) | **PASSED** | Yes | Yes |  |
| Staff | Staff Profile | `/staff/v/metro-pickleball-club/profile` | Open Staff Profile as Front Desk staff (/staff/v/metro-pickleball-club/profile) | **PASSED** | Yes | Yes |  |
| Staff | RBAC: Owner Portal Redirect | `/owner/venues` | Attempt to access /owner/venues as front_desk staff | **PASSED** | Yes | Yes | Actual URL after navigation: http://localhost:5174/staff/venues |
| Staff | RBAC: Staff Management Restricted | `/staff/v/metro-pickleball-club/staff` | Verify Front Desk access behavior on /staff/v/metro-pickleball-club/staff | **PASSED** | Yes | Yes | Landed at http://localhost:5174/staff/v/metro-pickleball-club/staff; headings: Out of bounds |
| Staff | RBAC: Venue Settings Restricted | `/staff/v/metro-pickleball-club/settings` | Verify Front Desk access behavior on /staff/v/metro-pickleball-club/settings | **PASSED** | Yes | Yes | Landed at http://localhost:5174/staff/v/metro-pickleball-club/settings; headings: Out of bounds |
| Staff | RBAC: Subscription Restricted | `/staff/v/metro-pickleball-club/subscription` | Verify Front Desk access behavior on /staff/v/metro-pickleball-club/subscription | **PASSED** | Yes | Yes | Landed at http://localhost:5174/staff/v/metro-pickleball-club/subscription; headings: Out of bounds |
| Organizer | Organizer Login & Dashboard | `/organizer` | Sign in as Organizer and inspect /organizer dashboard | **PASSED** | Yes | Yes |  |
| Organizer | Organizer Sessions List | `/organizer/sessions` | View managed open play sessions | **PASSED** | Yes | Yes |  |
| Organizer | Create Open Play Session Form | `/organizer/sessions/new` | Open Host Session creation screen and inspect fields | **PASSED** | Yes | Yes |  |
| Organizer | Tournament Management | `/organizer/tournaments` | View organizer tournaments dashboard | **PASSED** | Yes | Yes |  |
| Organizer | Tournament Detail & Brackets | `/organizer/tournaments/austin-open-pickleball-championship-2026` | Open tournament management console and inspect divisions/participants/brackets | **PASSED** | Yes | Yes |  |
| Organizer | Create Tournament Form | `/organizer/tournaments/new` | Inspect Create Tournament workflow and configuration fields | **PASSED** | Yes | Yes |  |
| Organizer | Organizer Clubs | `/organizer/clubs` | Open and inspect Organizer Clubs (/organizer/clubs) | **PASSED** | Yes | Yes |  |
| Organizer | Start Community Club | `/organizer/clubs/new` | Open and inspect Start Community Club (/organizer/clubs/new) | **PASSED** | Yes | Yes |  |
| Organizer | Organizer Payments | `/organizer/payments` | Open and inspect Organizer Payments (/organizer/payments) | **PASSED** | Yes | Yes |  |
| Organizer | Organizer Profile | `/organizer/profile` | Open and inspect Organizer Profile (/organizer/profile) | **PASSED** | Yes | Yes |  |
| Admin | Admin Login & Dashboard | `/admin/` | Sign in via /admin/login and inspect platform dashboard analytics | **PASSED** | Yes | Yes |  |
| Admin | Venue / Tenant Management | `/admin/venues` | Read-only inspection of Venue / Tenant Management (/admin/venues) | **PASSED** | Yes | Yes |  |
| Admin | Club Management | `/admin/clubs` | Read-only inspection of Club Management (/admin/clubs) | **PASSED** | Yes | Yes |  |
| Admin | User Management | `/admin/users` | Read-only inspection of User Management (/admin/users) | **PASSED** | Yes | Yes |  |
| Admin | Organizer Requests | `/admin/organizer-requests` | Read-only inspection of Organizer Requests (/admin/organizer-requests) | **PASSED** | Yes | Yes |  |
| Admin | Billing & Plan Management | `/admin/billing` | Read-only inspection of Billing & Plan Management (/admin/billing) | **PASSED** | Yes | Yes |  |
| Admin | Invoice & Payment Verification | `/admin/subscription-payments` | Read-only inspection of Invoice & Payment Verification (/admin/subscription-payments) | **PASSED** | Yes | Yes |  |
| Admin | Payment Channels (E-wallet / Bank / QRPH) | `/admin/payment-channels` | Read-only inspection of Payment Channels (E-wallet / Bank / QRPH) (/admin/payment-channels) | **PASSED** | Yes | Yes |  |
| Admin | Competition & Rankings | `/admin/competition` | Read-only inspection of Competition & Rankings (/admin/competition) | **PASSED** | Yes | Yes |  |
| Admin | Advertisement Management | `/admin/advertisements` | Read-only inspection of Advertisement Management (/admin/advertisements) | **PASSED** | Yes | Yes |  |
| Admin | Announcements | `/admin/announcements` | Read-only inspection of Announcements (/admin/announcements) | **PASSED** | Yes | Yes |  |
| Admin | Database Backup & Restore | `/admin/database-backups` | Read-only inspection of Database Backup & Restore (/admin/database-backups) | **PASSED** | Yes | Yes |  |
| Admin | Audit Log | `/admin/audit-log` | Read-only inspection of Audit Log (/admin/audit-log) | **PASSED** | Yes | Yes |  |
| Admin | System & SMTP Settings | `/admin/settings` | Read-only inspection of System & SMTP Settings (/admin/settings) | **PASSED** | Yes | Yes |  |
| Admin | Admin Profile | `/admin/profile` | Read-only inspection of Admin Profile (/admin/profile) | **PASSED** | Yes | Yes |  |
| Admin | Venue Detail Inspection | `/admin/venues/3` | Open an individual venue detail page (read-only) | **PASSED** | Yes | Yes |  |
