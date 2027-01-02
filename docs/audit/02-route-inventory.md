# Route inventory

Measured December 29, 2026. Generated from `php artisan route:list`, the access probe and the browser pass, so it lists what ran, not what was expected.

- [Pages](#pages)
- [API routes](#api-routes)

## Pages

All 129 pages were opened at 1280 px, then resized to 320, 360, 375, 390, 430, 600, 768, 1024, 1280, 1440, 1920 and 2560 px. "Accessibility" counts the rule types that failed (axe-core, WCAG 2.2 A and AA). Pages opened by address from the route files; screens that need special data are listed as not covered in [03](03-playwright-audit.md).

### Guest

| Page | Search engines | Address uses | Sideways scroll at | Accessibility | API calls | Notes |
|---|---|---|---|---|---|---|
| `/join/owner` | indexed | - | 1024 px | pass | 3 |  |
| `/` | indexed | - | none | pass | 6 |  |
| `/login` | not indexed | - | none | pass | 3 |  |
| `/join/organizer` | indexed | - | 1024 px | pass | 3 |  |
| `/register` | not indexed | - | none | pass | 3 |  |
| `/matches/1` | not indexed | number | 1024 px | pass | 3 |  |
| `/roles/register` | indexed | - | 1024 px | pass | 3 | opens `/join` |
| `/sessions` | indexed | - | 1024 px | pass | 3 |  |
| `/forgot-password` | not indexed | - | none | pass | 2 |  |
| `/reset-password` | not indexed | - | none | pass | 2 |  |
| `/sessions/1` | indexed | number | 1024 px | 2 | 3 |  |
| `/privacy-policy` | indexed | - | 1024 px | pass | 2 |  |
| `/sessions/1/report` | indexed | number | 1024 px | pass | 3 | 409 /events/open_play/1/report |
| `/terms-and-conditions` | indexed | - | 1024 px | pass | 2 |  |
| `/open-play/1/matches/4` | not indexed | number | 1024 px | pass | 3 |  |
| `/courts` | indexed | - | 1024 px | pass | 2 |  |
| `/rankings` | indexed | - | 1024 px | pass | 2 | 404 /rankings |
| `/courts/1` | indexed | number | 1024 px | pass | 3 |  |
| `/feed` | indexed | - | 1024 px | pass | 3 |  |
| `/venues/riverside` | indexed | name | 1024 px | pass | 4 |  |
| `/feed/1` | not indexed | number | 1024 px | pass | 3 |  |
| `/clubs/venue/riverside` | not indexed | name | none | pass | 3 | opens `/login` |
| `/tournaments` | indexed | - | 1024 px | pass | 3 |  |
| `/clubs/community/weekend-warriors` | not indexed | name | 1024 px | pass | 5 | 401 /organizers/community/1/sessions |
| `/tournaments/dink-cup` | indexed | name | 1024 px | 1 | 3 |  |
| `/venues/riverside/book` | not indexed | name | 1024 px | 1 | 3 |  |
| `/tournaments/dink-cup/bracket` | indexed | name | 1024 px | pass | 3 | no main heading seen |
| `/find-booking` | not indexed | - | 1024 px | pass | 2 |  |
| `/tournaments/dink-cup/report` | indexed | name | 1024 px | pass | 3 | 409 /events/tournament/dink-cup/report |
| `/join` | indexed | - | 1024 px | pass | 3 |  |
| `/no-such-page` | not indexed | - | none | pass | 3 | opens `/login` |

### Player

| Page | Search engines | Address uses | Sideways scroll at | Accessibility | API calls | Notes |
|---|---|---|---|---|---|---|
| `/home` | not indexed | - | 320 px | 1 | 11 |  |
| `/bookings` | not indexed | - | none | 1 | 9 |  |
| `/bookings/4` | not indexed | number | none | 1 | 13 |  |
| `/me` | not indexed | - | none | 1 | 10 |  |
| `/me/payments` | not indexed | - | none | 1 | 7 |  |
| `/me/profile` | not indexed | - | none | 1 | 9 | 422 /geo/regions |
| `/me/notifications` | not indexed | - | none | 1 | 14 |  |
| `/matches` | not indexed | - | none | 3 | 13 |  |
| `/matches/new` | not indexed | - | none | 1 | 13 |  |
| `/umpire` | not indexed | - | none | 1 | 21 |  |
| `/players/3` | not indexed | number | none | 1 | 15 |  |
| `/sessions/new` | indexed | - | none | 1 | 14 |  |
| `/sessions/5` | indexed | number | none | 1 | 10 | no main heading seen. 404 /open-play/5 |
| `/clubs` | not indexed | - | none | 1 | 8 |  |
| `/feedback` | not indexed | - | none | 1 | 3 |  |
| `/courts/1/book` | not indexed | number | none | 1 | 13 | opens `/venues/riverside/book` |

### Organizer

| Page | Search engines | Address uses | Sideways scroll at | Accessibility | API calls | Notes |
|---|---|---|---|---|---|---|
| `/organizer` | not indexed | - | none | 1 | 6 |  |
| `/organizer/sessions` | not indexed | - | none | 1 | 7 |  |
| `/organizer/sessions/new` | not indexed | - | none | 1 | 8 |  |
| `/organizer/sessions/1/edit` | not indexed | number | none | 1 | 11 |  |
| `/organizer/sessions/1/run` | not indexed | number | none | 1 | 11 |  |
| `/organizer/tournaments` | not indexed | - | none | 1 | 2 |  |
| `/organizer/tournaments/new` | not indexed | - | none | 1 | 10 |  |
| `/organizer/clubs` | not indexed | - | none | 3 | 11 |  |
| `/organizer/clubs/new` | not indexed | - | none | 1 | 7 |  |
| `/organizer/feed` | not indexed | - | none | 1 | 12 |  |
| `/organizer/payments` | not indexed | - | none | 1 | 17 |  |
| `/organizer/feedback` | not indexed | - | none | 1 | 10 |  |
| `/organizer/notifications` | not indexed | - | none | 1 | 7 |  |
| `/organizer/profile` | not indexed | - | none | 3 | 8 |  |
| `/organizer/open-play/1/courts/1/score` | not indexed | number | none | 1 | 6 | opens `/organizer/matches/1`. no main heading seen |

### Owner

| Page | Search engines | Address uses | Sideways scroll at | Accessibility | API calls | Notes |
|---|---|---|---|---|---|---|
| `/owner/v/riverside` | not indexed | name | none | 3 | 13 |  |
| `/owner/v/riverside/umpire` | not indexed | name | none | 1 | 9 |  |
| `/owner/v/riverside/feed` | not indexed | name | none | 1 | 5 |  |
| `/owner/v/riverside/bookings` | not indexed | name | none | 1 | 3 |  |
| `/owner/v/riverside/bookings/4` | not indexed | number | none | pass | 2 | no main heading seen |
| `/owner/v/riverside/matches` | not indexed | name | none | 1 | 3 |  |
| `/owner/v/riverside/matches/new` | not indexed | name | none | 1 | 8 |  |
| `/owner/v/riverside/tournaments` | not indexed | name | none | 1 | 18 |  |
| `/owner/v/riverside/tournaments/dink-cup` | not indexed | name | none | 2 | 20 |  |
| `/owner/v/riverside/tournaments/new` | not indexed | name | none | 1 | 17 |  |
| `/owner/v/riverside/open-play` | not indexed | name | none | 1 | 32 |  |
| `/owner/v/riverside/open-play/new` | not indexed | name | none | 1 | 15 |  |
| `/owner/v/riverside/open-play/1` | not indexed | number | none | 1 | 24 |  |
| `/owner/v/riverside/open-play/1/edit` | not indexed | number | none | 1 | 32 | 403 /organizer/court-bookings |
| `/owner/v/riverside/payments` | not indexed | name | none | 1 | 29 |  |
| `/owner/v/riverside/courts` | not indexed | name | none | 1 | 29 |  |
| `/owner/v/riverside/courts/1` | not indexed | number | none | 1 | 26 |  |
| `/owner/v/riverside/staff` | not indexed | name | 320 px | 1 | 26 |  |
| `/owner/v/riverside/profile` | not indexed | name | none | 1 | 23 |  |
| `/owner/v/riverside/feedback` | not indexed | name | none | 1 | 26 |  |
| `/owner/v/riverside/notifications` | not indexed | name | none | 1 | 26 |  |
| `/owner/v/riverside/settings` | not indexed | name | none | 1 | 26 |  |
| `/owner/v/riverside/subscription` | not indexed | name | none | 1 | 26 |  |

### Manager

| Page | Search engines | Address uses | Sideways scroll at | Accessibility | API calls | Notes |
|---|---|---|---|---|---|---|
| `/staff/v/riverside` | not indexed | name | none | 3 | 8 |  |
| `/staff/v/riverside/umpire` | not indexed | name | none | 1 | 9 |  |
| `/staff/v/riverside/feed` | not indexed | name | none | 2 | 4 |  |
| `/staff/v/riverside/bookings` | not indexed | name | none | pass | 1 | no main heading seen |
| `/staff/v/riverside/bookings/4` | not indexed | number | none | pass | 3 |  |
| `/staff/v/riverside/matches` | not indexed | name | none | 1 | 2 | no main heading seen |
| `/staff/v/riverside/matches/new` | not indexed | name | none | 1 | 2 |  |
| `/staff/v/riverside/tournaments` | not indexed | name | none | 1 | 15 |  |
| `/staff/v/riverside/tournaments/dink-cup` | not indexed | name | none | 2 | 16 |  |
| `/staff/v/riverside/tournaments/new` | not indexed | name | none | 1 | 26 |  |
| `/staff/v/riverside/open-play` | not indexed | name | none | 1 | 20 |  |
| `/staff/v/riverside/open-play/new` | not indexed | name | none | 1 | 20 |  |
| `/staff/v/riverside/open-play/1` | not indexed | number | none | 1 | 20 |  |
| `/staff/v/riverside/open-play/1/edit` | not indexed | number | none | 1 | 32 | 403 /organizer/court-bookings |
| `/staff/v/riverside/payments` | not indexed | name | none | 1 | 26 |  |
| `/staff/v/riverside/courts` | not indexed | name | none | 1 | 26 |  |
| `/staff/v/riverside/courts/1` | not indexed | number | none | 1 | 23 |  |
| `/staff/v/riverside/staff` | not indexed | name | none | 1 | 20 |  |
| `/staff/v/riverside/profile` | not indexed | name | none | 1 | 20 |  |
| `/staff/v/riverside/feedback` | not indexed | name | none | 1 | 23 |  |
| `/staff/v/riverside/notifications` | not indexed | name | none | 1 | 23 |  |
| `/staff/v/riverside/settings` | not indexed | name | none | 1 | 20 |  |
| `/staff/v/riverside/subscription` | not indexed | name | none | 1 | 20 |  |

### Admin

| Page | Search engines | Address uses | Sideways scroll at | Accessibility | API calls | Notes |
|---|---|---|---|---|---|---|
| `/admin/` | not indexed | - | none | 1 | 7 |  |
| `/admin/advertisements` | not indexed | - | none | 1 | 6 |  |
| `/admin/announcements` | not indexed | - | none | 1 | 3 |  |
| `/admin/audit-log` | not indexed | - | none | 1 | 15 |  |
| `/admin/billing` | not indexed | - | none | 1 | 15 |  |
| `/admin/clubs` | not indexed | - | none | 1 | 12 |  |
| `/admin/clubs/1` | not indexed | number | none | 3 | 20 |  |
| `/admin/community-feed` | not indexed | - | none | 1 | 17 |  |
| `/admin/competition` | not indexed | - | none | 1 | 25 |  |
| `/admin/error-logs` | not indexed | - | none | 1 | 14 | no main heading seen |
| `/admin/feedback` | not indexed | - | none | 1 | 20 |  |
| `/admin/organizer-requests` | not indexed | - | none | 1 | 17 |  |
| `/admin/payment-channels` | not indexed | - | none | 1 | 17 |  |
| `/admin/profile` | not indexed | - | none | 1 | 14 |  |
| `/admin/settings` | not indexed | - | none | 1 | 17 |  |
| `/admin/subscription-payments` | not indexed | - | none | 1 | 20 |  |
| `/admin/sync-health` | not indexed | - | none | 1 | 20 |  |
| `/admin/users` | not indexed | - | none | 1 | 17 |  |
| `/admin/users/3` | not indexed | number | none | 3 | 20 |  |
| `/admin/venues` | not indexed | - | none | 1 | 17 |  |
| `/admin/venues/1` | not indexed | number | none | 4 | 20 |  |

## API routes

673 API routes. "Worked for" lists the test accounts that got a successful answer; everyone else was refused, or the request needed input or data the probe did not have. "Other" accounts have no link to the venue, session or booking they asked for. "Queries" is the highest database query count seen with an empty cache.

### account

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| PATCH | `account` | any account | AccountController@update | - | none |  |
| DELETE | `account/avatar` | any account | AccountController@removeAvatar | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 11 |
| POST | `account/avatar` | any account | AccountController@uploadAvatar | - | none |  |
| PATCH | `account/gender` | any account | AccountController@setGender | - | none |  |
| POST | `account/password` | any account | AccountController@changePassword | - | none |  |
| POST | `account/two-step/confirm` | admin, sysadmin | TwoStepController@confirm | - | none |  |
| POST | `account/two-step/disable` | admin, sysadmin | TwoStepController@disable | - | none |  |
| POST | `account/two-step/setup` | admin, sysadmin | TwoStepController@setup | - | none |  |

### admin

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `admin/advertisements` | admin, sysadmin | AdvertisementController@adminIndex | - | Admin, Sysadmin | 6 |
| POST | `admin/advertisements` | admin, sysadmin | AdvertisementController@store | - | none |  |
| DELETE | `admin/advertisements/{advertisement}` | admin, sysadmin | AdvertisementController@destroy | number | Admin, Sysadmin | 8 |
| PATCH | `admin/advertisements/{advertisement}` | admin, sysadmin | AdvertisementController@update | number | Admin, Sysadmin | 16 |
| GET | `admin/analytics` | admin | AnalyticsController@analytics | - | Admin | 3 |
| GET | `admin/analytics/bookings` | admin | CeoAnalyticsController@bookings | - | Admin | 9 |
| GET | `admin/analytics/clubs` | admin | CeoAnalyticsController@clubs | - | Admin | 7 |
| GET | `admin/analytics/facilities` | admin | CeoAnalyticsController@facilities | - | Admin | 8 |
| GET | `admin/analytics/overview` | admin | CeoAnalyticsController@overview | - | Admin | 14 |
| GET | `admin/analytics/revenue` | admin | CeoAnalyticsController@revenue | - | Admin | 8 |
| GET | `admin/analytics/subscriptions` | admin | CeoAnalyticsController@subscriptions | - | Admin | 8 |
| GET | `admin/analytics/tournaments` | admin | CeoAnalyticsController@tournaments | - | Admin | 7 |
| GET | `admin/analytics/users` | admin | CeoAnalyticsController@users | - | Admin | 9 |
| GET | `admin/announcements` | admin | PlatformController@adminAnnouncements | - | Admin | 4 |
| POST | `admin/announcements` | admin | PlatformController@storeAnnouncement | - | none |  |
| PATCH | `admin/announcements/{announcement}` | admin | PlatformController@updateAnnouncement | number | none |  |
| POST | `admin/announcements/{announcement}/end` | admin | PlatformController@endAnnouncement | number | none |  |
| GET | `admin/audit-logs` | admin | PlatformController@auditLogs | - | Admin | 8 |
| POST | `admin/auth/change-password` | admin | AdminAuthController@changePassword | - | none |  |
| POST | `admin/auth/forgot-password` | public | AdminAuthController@forgotPassword | - | none |  |
| POST | `admin/auth/login` | public | AdminAuthController@login | - | none |  |
| POST | `admin/auth/logout` | admin | AdminAuthController@logout | - | not called |  |
| GET | `admin/auth/me` | admin | AdminAuthController@me | - | Admin | 9 |
| POST | `admin/auth/reset-password` | public | AdminAuthController@resetPassword | - | none |  |
| POST | `admin/auth/tokens/revoke-all` | admin | AdminAuthController@revokeAll | - | Admin | 3 |
| GET | `admin/clubs` | admin | AdminOrgController@clubs | - | Admin | 7 |
| POST | `admin/clubs` | admin | ClubController@store | - | none |  |
| DELETE | `admin/clubs/{club}` | admin | AdminOrgController@deleteClub | number | none |  |
| GET | `admin/clubs/{club}` | admin | AdminOrgController@club | number | Admin | 9 |
| PATCH | `admin/clubs/{club}/admin` | admin | ClubController@update | number | Admin | 8 |
| POST | `admin/clubs/{club}/decision` | admin | AdminOrgController@decideClub | number | none |  |
| GET | `admin/dashboard` | admin | AdminDashboardController@index | - | Admin | 20 |
| GET | `admin/disputes` | admin | CompetitionAdminController@disputes | - | Admin | 4 |
| GET | `admin/email-settings` | admin | AdminEmailSettingsController@show | - | Admin | 12 |
| PUT | `admin/email-settings` | admin | AdminEmailSettingsController@update | - | not called |  |
| POST | `admin/email-settings/test` | admin | AdminEmailSettingsController@sendTest | - | not called |  |
| POST | `admin/feed/comments/{comment}/moderate` | admin, sysadmin | AdminFeedController@moderateComment | number | none |  |
| GET | `admin/feed/history` | admin, sysadmin | AdminFeedController@history | - | Admin, Sysadmin | 6 |
| GET | `admin/feed/posts` | admin, sysadmin | AdminFeedController@posts | - | Admin, Sysadmin | 15 |
| POST | `admin/feed/posts/{post}/moderate` | admin, sysadmin | AdminFeedController@moderatePost | number | none |  |
| GET | `admin/feed/reports` | admin, sysadmin | AdminFeedController@reports | - | Admin, Sysadmin | 8 |
| POST | `admin/feed/reports/dismiss` | admin, sysadmin | AdminFeedController@dismissReports | - | none |  |
| GET | `admin/feed/restrictions` | admin, sysadmin | AdminFeedController@restrictions | - | Admin, Sysadmin | 6 |
| POST | `admin/feed/restrictions` | admin, sysadmin | AdminFeedController@restrict | - | none |  |
| POST | `admin/feed/restrictions/{restriction}/lift` | admin, sysadmin | AdminFeedController@liftRestriction | number | none |  |
| GET | `admin/feedback` | admin | AdminFeedbackController@index | - | Admin | 4 |
| GET | `admin/feedback/assignees` | admin | AdminFeedbackController@assignees | - | Admin | 5 |
| GET | `admin/feedback/summary` | admin | AdminFeedbackController@summary | - | Admin | 7 |
| GET | `admin/feedback/{feedback}` | admin | AdminFeedbackController@show | number | none |  |
| PATCH | `admin/feedback/{feedback}` | admin | AdminFeedbackController@update | number | none |  |
| POST | `admin/feedback/{feedback}/notes` | admin | AdminFeedbackController@addNote | number | none |  |
| GET | `admin/invoices` | admin | AdminBillingController@invoices | - | Admin | 4 |
| POST | `admin/invoices/{invoice}/mark-paid` | admin | AdminBillingController@markPaid | number | none |  |
| POST | `admin/invoices/{invoice}/void` | admin | AdminBillingController@voidInvoice | number | none |  |
| GET | `admin/legal` | admin | AdminLegalController@index | - | Admin | 4 |
| POST | `admin/legal` | admin | AdminLegalController@store | - | none |  |
| GET | `admin/legal/{document}` | admin | AdminLegalController@show | number | Admin | 5 |
| PATCH | `admin/legal/{document}` | admin | AdminLegalController@update | number | none |  |
| GET | `admin/legal/{document}/acceptances` | admin | AdminLegalController@acceptances | number | Admin | 5 |
| POST | `admin/legal/{document}/publish` | admin | AdminLegalController@publish | number | none |  |
| POST | `admin/matches/{match}/resolve` | admin | CompetitionAdminController@resolve | number | none |  |
| POST | `admin/matches/{match}/reverse` | admin | CompetitionAdminController@reverse | number | none |  |
| GET | `admin/notifications` | admin | NotificationController@index | - | Admin | 3 |
| POST | `admin/notifications/read-all` | admin | NotificationController@readAll | - | Admin | 3 |
| POST | `admin/notifications/{notification}/read` | admin | NotificationController@read | number | none |  |
| GET | `admin/organizer-applications` | admin | AdminOrganizerController@index | - | Admin | 5 |
| POST | `admin/organizer-applications/{application}/decision` | admin | AdminOrganizerController@decide | number | none |  |
| GET | `admin/payment-methods` | admin | PlatformPaymentMethodController@index | - | Admin | 3 |
| POST | `admin/payment-methods` | admin | PlatformPaymentMethodController@store | - | none |  |
| DELETE | `admin/payment-methods/{paymentMethod}` | admin | PlatformPaymentMethodController@destroy | number | Admin | 5 |
| GET | `admin/payment-methods/{paymentMethod}` | admin | PlatformPaymentMethodController@show | number | Admin | 3 |
| PATCH | `admin/payment-methods/{paymentMethod}` | admin | PlatformPaymentMethodController@update | number | Admin | 6 |
| GET | `admin/plans` | admin | AdminBillingController@plans | - | Admin | 4 |
| POST | `admin/plans` | admin | AdminBillingController@storePlan | - | none |  |
| DELETE | `admin/plans/{code}` | admin | AdminBillingController@destroyPlan | slug | none |  |
| PATCH | `admin/plans/{code}` | admin | AdminBillingController@updatePlan | slug | none |  |
| GET | `admin/rating-rules` | admin | AdminRatingController@rules | - | Admin | 4 |
| PUT | `admin/rating-rules` | admin | AdminRatingController@updateRules | - | none |  |
| GET | `admin/ratings` | admin | AdminRatingController@index | - | Admin | 7 |
| POST | `admin/ratings/adjust` | admin | AdminRatingController@adjust | - | none |  |
| GET | `admin/ratings/adjustments` | admin | AdminRatingController@adjustments | - | Admin | 4 |
| GET | `admin/revenue` | admin | AdminBillingController@revenue | - | Admin | 8 |
| GET | `admin/settings` | admin | PlatformController@adminSettings | - | Admin | 12 |
| PUT | `admin/settings` | admin | PlatformController@updateSettings | - | not called |  |
| GET | `admin/settings/app` | admin | AdminSettingsController@getAppSettings | - | Admin | 3 |
| PUT | `admin/settings/app` | admin | AdminSettingsController@updateAppSettings | - | not called |  |
| GET | `admin/settings/socials` | admin | AdminSettingsController@getSocials | - | Admin | 3 |
| POST | `admin/settings/socials` | admin | AdminSettingsController@addSocial | - | not called |  |
| DELETE | `admin/settings/socials/{index}` | admin | AdminSettingsController@removeSocial | number | not called |  |
| PUT | `admin/settings/socials/{index}` | admin | AdminSettingsController@updateSocial | number | not called |  |
| GET | `admin/subscription-plans` | admin | SubscriptionController@index | - | Admin | 4 |
| POST | `admin/subscription-plans` | admin | SubscriptionController@storePlan | - | none |  |
| DELETE | `admin/subscription-plans/{code}` | admin | SubscriptionController@destroyPlan | slug | Admin | 6 |
| GET | `admin/subscription-plans/{code}` | admin | SubscriptionController@showPlan | slug | Admin | 3 |
| PATCH | `admin/subscription-plans/{code}` | admin | SubscriptionController@updatePlan | slug | Admin | 7 |
| GET | `admin/subscriptions` | admin | AdminBillingController@subscriptions | - | Admin | 4 |
| GET | `admin/subscriptions/{subscription}` | admin | AdminBillingController@subscription | number | none |  |
| POST | `admin/subscriptions/{subscription}/change-plan` | admin | AdminBillingController@changePlan | number | none |  |
| POST | `admin/subscriptions/{subscription}/end-trial` | admin | AdminBillingController@endTrial | number | none |  |
| POST | `admin/subscriptions/{subscription}/extend-trial` | admin | AdminBillingController@extendTrial | number | none |  |
| GET | `admin/sync-health` | admin, sysadmin | SyncHealthController@index | - | Admin, Sysadmin | 7 |
| GET | `admin/tenants` | admin | TenantController@index | - | Admin | 4 |
| POST | `admin/tenants` | admin | TenantController@store | - | none |  |
| GET | `admin/tenants/{tenant}` | admin | TenantController@show | number | Admin | 5 |
| PATCH | `admin/tenants/{tenant}/status` | admin | TenantController@updateStatus | number | none |  |
| GET | `admin/users` | admin | AdminUserController@index | - | Admin | 11 |
| POST | `admin/users` | admin | AdminUserController@store | - | none |  |
| DELETE | `admin/users/{user}` | admin | AdminUserController@destroy | number | Admin | 10 |
| GET | `admin/users/{user}` | admin | AdminUserController@show | number | Admin | 24 |
| PATCH | `admin/users/{user}` | admin | AdminUserController@update | number | Admin | 20 |
| POST | `admin/users/{user}/password-reset` | admin | AdminUserController@sendPasswordReset | number | Admin | 18 |
| PATCH | `admin/users/{user}/status` | admin | AdminUserController@updateStatus | number | none |  |
| POST | `admin/users/{user}/verify` | admin | AdminUserController@verifyEmail | number | none |  |
| GET | `admin/venues` | admin | AdminOrgController@venues | - | Admin | 10 |
| GET | `admin/venues/{venue}` | admin | AdminOrgController@venue | number | Admin | 13 |
| POST | `admin/venues/{venue}/decision` | admin | AdminOrgController@decideVenue | number | none |  |

### advertisements

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `advertisements` | public | AdvertisementController@index | - | all | 2 |

### announcements

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `announcements` | public | PlatformController@publicAnnouncements | - | none |  |

### auth

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `auth/forgot-password` | public | PlayerAuthController@forgotPassword | - | none |  |
| POST | `auth/google` | public | AuthController@google | - | none |  |
| GET | `auth/google/callback` | public | AuthController@googleCallback | - | none |  |
| GET | `auth/google/redirect` | public | AuthController@googleRedirect | - | not called |  |
| POST | `auth/login` | public | AuthController@login | - | none |  |
| POST | `auth/logout` | any account | AuthController@logout | - | not called |  |
| POST | `auth/register` | public | PlayerAuthController@register | - | none |  |
| POST | `auth/register/check-email` | public | PlayerAuthController@checkEmail | - | none |  |
| POST | `auth/register/complete` | public | PlayerAuthController@completeRegistration | - | none |  |
| POST | `auth/register/resend` | public | PlayerAuthController@resendRegistration | - | none |  |
| POST | `auth/register/start` | public | PlayerAuthController@startRegistration | - | none |  |
| POST | `auth/register/verify` | public | PlayerAuthController@verifyRegistration | - | none |  |
| POST | `auth/reset-password` | public | PlayerAuthController@resetPassword | - | none |  |
| POST | `auth/verify` | any account | PlayerAuthController@verify | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 10 |
| POST | `auth/verify/resend` | any account | PlayerAuthController@resend | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 13 |

### bookings

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `bookings` | player, organizer | PlayerBookingController@store | - | none |  |
| GET | `bookings/quote` | public | PlayerBookingController@quote | - | none |  |
| GET | `bookings/{booking}` | player, organizer | PlayerBookingController@show | number | none |  |
| POST | `bookings/{booking}/cancel` | player, organizer | PlayerBookingController@cancel | number | none |  |
| POST | `bookings/{booking}/receipt` | player, organizer | PlayerBookingController@receipt | number | none |  |

### clubs

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `clubs/{club}` | owner, staff | ClubController@show | number | Scorer, Owner | 7 |
| PATCH | `clubs/{club}` | owner, staff | ClubController@update | number | Owner | 9 |
| GET | `clubs/{club}/bookings/lookup` | owner, staff | BookingController@lookup | number | none |  |
| POST | `clubs/{club}/bookings/walk-in` | owner, staff | BookingController@walkIn | number | none |  |
| GET | `clubs/{club}/bookings/{booking}` | owner, staff | BookingController@show | number | Scorer, Owner | 14 |
| POST | `clubs/{club}/bookings/{booking}/cancel` | owner, staff | BookingController@cancel | number | none |  |
| POST | `clubs/{club}/bookings/{booking}/pay-at-court` | owner, staff | BookingController@payAtCourt | number | Owner | 15 |
| POST | `clubs/{club}/bookings/{booking}/payments` | owner, staff | BookingController@recordPayment | number | none |  |
| POST | `clubs/{club}/bookings/{booking}/payments/{payment}/adjustments` | owner, staff | BookingController@adjustPayment | number | none |  |
| POST | `clubs/{club}/bookings/{booking}/receipt/{action}` | owner, staff | BookingController@reviewReceipt | number, word | none |  |
| GET | `clubs/{club}/calendar` | owner, staff | CalendarController@show | number | none |  |
| GET | `clubs/{club}/court-exceptions` | owner, staff | CourtExceptionController@index | number | Scorer, Owner | 6 |
| POST | `clubs/{club}/court-exceptions` | owner, staff | CourtExceptionController@store | number | none |  |
| DELETE | `clubs/{club}/court-exceptions/{exception}` | owner, staff | CourtExceptionController@destroy | number | none |  |
| GET | `clubs/{club}/courts` | owner, staff | CourtController@index | number | Scorer, Owner | 7 |
| POST | `clubs/{club}/courts` | owner, staff | CourtController@store | number | none |  |
| GET | `clubs/{club}/courts/{court}` | owner, staff | CourtController@show | number | Scorer, Owner | 9 |
| PATCH | `clubs/{club}/courts/{court}` | owner, staff | CourtController@update | number | Owner | 9 |
| GET | `clubs/{club}/courts/{court}/availability` | owner, staff | CourtController@availability | number | none |  |
| PUT | `clubs/{club}/courts/{court}/hours` | owner, staff | CourtController@updateHours | number | none |  |
| POST | `clubs/{club}/courts/{court}/images` | owner, staff | CourtController@addImages | number | none |  |
| POST | `clubs/{club}/courts/{court}/images/reorder` | owner, staff | CourtController@reorderImages | number | none |  |
| DELETE | `clubs/{club}/courts/{court}/images/{image}` | owner, staff | CourtController@deleteImage | number | none |  |
| PUT | `clubs/{club}/courts/{court}/price-rules` | owner, staff | CourtController@updatePriceRules | number | none |  |
| GET | `clubs/{club}/matches` | owner, staff | MatchController@clubIndex | number | Scorer, Owner | 16 |
| GET | `clubs/{club}/payment-methods` | owner, staff | PaymentMethodController@index | number | Scorer, Owner | 6 |
| POST | `clubs/{club}/payment-methods` | owner, staff | PaymentMethodController@store | number | none |  |
| DELETE | `clubs/{club}/payment-methods/{paymentMethod}` | owner, staff | PaymentMethodController@destroy | number | Owner | 7 |
| PATCH | `clubs/{club}/payment-methods/{paymentMethod}` | owner, staff | PaymentMethodController@update | number | Owner | 6 |
| GET | `clubs/{club}/players` | owner, staff | PlayerDirectoryController@index | number | Scorer, Owner | 5 |
| GET | `clubs/{club}/receipts` | owner, staff | BookingController@receipts | number | Scorer, Owner | 7 |
| GET | `clubs/{club}/reports/daily` | owner, staff | ReportController@show | number | none |  |
| GET | `clubs/{club}/staff` | owner, staff | StaffController@index | number | Owner | 11 |
| POST | `clubs/{club}/staff` | owner, staff | StaffController@store | number | none |  |
| DELETE | `clubs/{club}/staff/{membership}` | owner, staff | StaffController@destroy | number | none |  |
| PATCH | `clubs/{club}/staff/{membership}` | owner, staff | StaffController@update | number | none |  |
| GET | `clubs/{club}/subscription` | owner, staff | SubscriptionController@show | number | Owner | 5 |
| POST | `clubs/{club}/subscription/invoices/{invoice}/pay` | owner, staff | SubscriptionController@payInvoice | number | none |  |
| GET | `clubs/{club}/subscription/payment-methods` | owner, staff | SubscriptionController@paymentMethods | number | Owner | 5 |
| POST | `clubs/{club}/subscription/plan` | owner, staff | SubscriptionController@subscribe | number | none |  |
| GET | `clubs/{club}/subscription/plans` | owner, staff | SubscriptionController@plans | number | Owner | 11 |
| POST | `clubs/{club}/subscription/renew` | owner, staff | SubscriptionController@renew | number | none |  |
| GET | `clubs/{club}/tournaments` | owner, staff | TournamentController@clubIndex | number | Scorer, Owner | 18 |

### communities

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `communities` | organizer | CommunityController@store | - | none |  |
| POST | `communities/media` | organizer | CommunityController@uploadMedia | - | none |  |
| DELETE | `communities/{club}` | organizer | CommunityController@destroy | number | Host | 16 |
| PATCH | `communities/{club}` | organizer | CommunityController@update | number | none |  |

### courts

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `courts/{court}` | public | DiscoveryController@court | number | all | 9 |
| GET | `courts/{court}/availability` | public | DiscoveryController@availability | number | all | 11 |

### discovery

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `discovery/amenities` | public | DiscoveryController@amenities | - | all | 1 |
| GET | `discovery/clubs` | any account | CommunityController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 6 |
| GET | `discovery/clubs/{type}/{slug}` | public | CommunityController@show | slug, word | all | 11 |
| GET | `discovery/courts` | public | DiscoveryController@courts | - | all | 18 |

### email

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `email/unsubscribe/{user}/{category}` | public | EmailUnsubscribeController | number, word | none |  |

### errors

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `errors` | public | ErrorReportController@store | - | none |  |

### events

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `events/{type}/{event}/invites` | any account | EventInviteController@index | number, word | Host | 4 |
| POST | `events/{type}/{event}/invites` | any account | EventInviteController@store | number, word | none |  |
| DELETE | `events/{type}/{event}/invites/{user}` | any account | EventInviteController@destroy | number, word | Host | 6 |
| GET | `events/{type}/{event}/messages` | any account | EventDiscussionController@index | number, word | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 19 |
| POST | `events/{type}/{event}/messages` | any account | EventDiscussionController@store | number, word | none |  |
| POST | `events/{type}/{event}/messages/read` | any account | EventDiscussionController@read | number, word | none |  |
| DELETE | `events/{type}/{event}/messages/{message}` | any account | EventDiscussionController@destroy | number, word | none |  |
| POST | `events/{type}/{event}/messages/{message}/restore` | any account | EventDiscussionController@restore | number, word | none |  |
| PUT | `events/{type}/{event}/muted/{user}` | any account | EventDiscussionController@mute | number, word | Host, Admin, Sysadmin | 13 |
| GET | `events/{type}/{event}/report` | public | EventReportController@show | number, word | none |  |

### feed

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `feed` | public | FeedController@index | - | all | 5 |
| POST | `feed` | any account | FeedController@store | - | none |  |
| DELETE | `feed/comments/{comment}` | any account | FeedController@destroyComment | number | none |  |
| PATCH | `feed/comments/{comment}` | any account | FeedController@updateComment | number | none |  |
| GET | `feed/options` | any account | FeedController@options | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 7 |
| GET | `feed/people` | any account | FeedController@people | - | none |  |
| POST | `feed/reports` | any account | FeedController@report | - | none |  |
| POST | `feed/seen` | any account | FeedController@markSeen | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| GET | `feed/unread-count` | any account | FeedController@unreadCount | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| DELETE | `feed/{post}` | any account | FeedController@destroy | number | Admin, Sysadmin | 20 |
| GET | `feed/{post}` | public | FeedController@show | number | all | 18 |
| PATCH | `feed/{post}` | any account | FeedController@update | number | Admin, Sysadmin | 37 |
| GET | `feed/{post}/comments` | any account | FeedController@comments | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 14 |
| POST | `feed/{post}/comments` | any account | FeedController@storeComment | number | none |  |
| DELETE | `feed/{post}/reaction` | any account | FeedController@unreact | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 23 |
| PUT | `feed/{post}/reaction` | any account | FeedController@react | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 24 |
| POST | `feed/{post}/shares` | any account | FeedController@share | number | none |  |

### feedback

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `feedback` | player, organizer, owner, staff | FeedbackController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner | 9 |
| POST | `feedback` | player, organizer, owner, staff | FeedbackController@store | - | none |  |
| GET | `feedback/attachments/{attachment}` | player, organizer, owner, staff, admin | FeedbackController@attachment | number | none |  |
| GET | `feedback/{feedback}` | player, organizer, owner, staff | FeedbackController@show | number | none |  |

### form-drafts

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `form-drafts` | any account | FormDraftController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| POST | `form-drafts` | any account | FormDraftController@store | - | none |  |
| DELETE | `form-drafts/{formDraft}` | any account | FormDraftController@destroy | number | none |  |
| GET | `form-drafts/{formDraft}` | any account | FormDraftController@show | number | none |  |
| PATCH | `form-drafts/{formDraft}` | any account | FormDraftController@update | number | none |  |

### geo

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `geo/reverse` | public | GeoController@reverse | - | none |  |
| GET | `geo/{level}` | public | GeoController@index | word | none |  |

### guest

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `guest/booking` | public | GuestBookingController@find | - | none |  |
| POST | `guest/booking/cancel` | public | GuestBookingController@cancelBooking | - | none |  |
| POST | `guest/booking/receipt` | public | GuestBookingController@sendReceipt | - | none |  |
| POST | `guest/bookings` | public | GuestBookingController@store | - | none |  |
| POST | `guest/code` | public | GuestBookingController@code | - | none |  |

### matches

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `matches` | player, organizer, owner, staff | MatchController@store | - | none |  |
| GET | `matches/{match}` | public | MatchController@show | number | all | 11 |
| POST | `matches/{match}/confirm-result` | player | MatchController@confirm | number | none |  |
| POST | `matches/{match}/dispute` | player | MatchController@dispute | number | none |  |
| GET | `matches/{match}/events` | public | MatchController@events | number | all | 3 |
| POST | `matches/{match}/score-events` | player, organizer, owner, staff, admin, sysadmin | MatchController@score | number | none |  |
| POST | `matches/{match}/scorer` | organizer, owner, staff | MatchController@changeScorer | number | none |  |
| POST | `matches/{match}/start` | player, organizer, owner, staff, admin, sysadmin | MatchController@start | number | none |  |
| POST | `matches/{match}/submit-result` | player, organizer, owner, staff, admin, sysadmin | MatchController@submit | number | none |  |
| POST | `matches/{match}/undo` | player, organizer, owner, staff, admin, sysadmin | MatchController@undo | number | none |  |
| POST | `matches/{match}/verify` | organizer, owner, staff | MatchController@verify | number | none |  |
| POST | `matches/{match}/void` | organizer, owner, staff | MatchController@void | number | none |  |

### me

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `me` | any account | AuthController@me | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 10 |
| GET | `me/payments` | any account | MyPaymentController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 5 |

### notification-preferences

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `notification-preferences` | any account | NotificationController@preferences | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| PUT | `notification-preferences` | any account | NotificationController@updatePreferences | - | none |  |

### notifications

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `notifications` | any account | NotificationController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| POST | `notifications/read-all` | any account | NotificationController@readAll | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| POST | `notifications/{notification}/read` | any account | NotificationController@read | number | none |  |

### open-play

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `open-play` | public | OpenPlaySessionController@index | - | all | 35 |
| POST | `open-play` | any account | OpenPlaySessionController@store | - | none |  |
| GET | `open-play/court-search` | any account | OpenPlayCourtSearchController | - | none |  |
| POST | `open-play/validate-config` | any account | OpenPlayPlayoffController@validateConfig | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 1 |
| DELETE | `open-play/{session}` | any account | OpenPlaySessionController@destroy | number | none |  |
| GET | `open-play/{session}` | public | OpenPlaySessionController@show | number | all | 33 |
| PATCH | `open-play/{session}` | any account | OpenPlaySessionController@update | number | Host | 56 |
| PATCH | `open-play/{session}/automation` | any account | OpenPlayPlayoffController@updateAutomation | number | Host | 140 |
| GET | `open-play/{session}/automation-logs` | any account | OpenPlayPlayoffController@automationLogs | number | Host | 3 |
| POST | `open-play/{session}/cancel` | any account | OpenPlaySessionController@cancel | number | none |  |
| POST | `open-play/{session}/co-hosts` | any account | OpenPlaySetupController@addCoHost | number | none |  |
| DELETE | `open-play/{session}/co-hosts/{user}` | any account | OpenPlaySetupController@removeCoHost | number | Host | 4 |
| POST | `open-play/{session}/complete` | any account | OpenPlaySessionController@complete | number | none |  |
| GET | `open-play/{session}/completion` | any account | EventReportController@checks | number | Host | 6 |
| POST | `open-play/{session}/copies` | any account | OpenPlaySetupController@copy | number | none |  |
| POST | `open-play/{session}/copies/check` | any account | OpenPlaySetupController@checkCopies | number | none |  |
| POST | `open-play/{session}/court-fee` | organizer, owner, staff | OpenPlayController@courtFee | number | none |  |
| GET | `open-play/{session}/court-status` | any account | OpenPlaySessionController@courtStatus | number | Host | 5 |
| GET | `open-play/{session}/courts/{court}/live-match` | any account | OpenPlaySessionController@courtLiveMatch | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 6 |
| PATCH | `open-play/{session}/courts/{court}/scorer` | any account | OpenPlaySessionController@assignCourtScorer | number | none |  |
| PATCH | `open-play/{session}/courts/{court}/status` | any account | OpenPlayCourtController@updateStatus | number | none |  |
| DELETE | `open-play/{session}/cover` | any account | OpenPlaySetupController@removeCover | number | Host | 34 |
| POST | `open-play/{session}/cover` | any account | OpenPlaySetupController@saveCover | number | none |  |
| GET | `open-play/{session}/dashboard` | any account | OpenPlaySessionController@dashboard | number | Host | 176 |
| GET | `open-play/{session}/eligible-scorers` | any account | OpenPlaySessionController@eligibleScorers | number | Host | 109 |
| POST | `open-play/{session}/freeze-qualifying` | any account | OpenPlayPlayoffController@freezeQualifying | number | none |  |
| PUT | `open-play/{session}/groups` | any account | OpenPlayGroupController@save | number | none |  |
| POST | `open-play/{session}/groups/place` | any account | OpenPlayGroupController@place | number | Host | 178 |
| POST | `open-play/{session}/guests` | any account | OpenPlayRegistrationController@addGuest | number | none |  |
| GET | `open-play/{session}/leaderboard` | any account | OpenPlaySessionController@leaderboard | number | Scorer, Host, Owner, Admin, Sysadmin | 15 |
| POST | `open-play/{session}/lifecycle` | any account | OpenPlaySessionController@lifecycle | number | none |  |
| POST | `open-play/{session}/manual-match` | any account | OpenPlaySessionController@createManualMatch | number | none |  |
| GET | `open-play/{session}/matches` | any account | OpenPlayBracketController@index | number | Scorer, Host, Owner, Admin, Sysadmin | 18 |
| POST | `open-play/{session}/matches/generate` | any account | OpenPlayBracketController@generate | number | none |  |
| POST | `open-play/{session}/matches/{match}/assign-court` | any account | OpenPlaySessionController@assignCourt | number | none |  |
| POST | `open-play/{session}/matches/{match}/call` | any account | OpenPlaySessionController@callMatch | number | none |  |
| POST | `open-play/{session}/matches/{match}/cancel` | any account | OpenPlaySessionController@cancelMatch | number | Host | 158 |
| POST | `open-play/{session}/matches/{match}/complete` | any account | OpenPlaySessionController@completeMatch | number | none |  |
| POST | `open-play/{session}/matches/{match}/correction-requests` | any account | OpenPlaySessionController@requestMatchCorrection | number | none |  |
| POST | `open-play/{session}/matches/{match}/corrections` | any account | OpenPlaySessionController@correctMatch | number | none |  |
| POST | `open-play/{session}/matches/{match}/result` | any account | OpenPlayBracketController@submitResult | number | none |  |
| POST | `open-play/{session}/matches/{match}/rotate` | any account | OpenPlayBracketController@rotate | number | none |  |
| POST | `open-play/{session}/matches/{match}/score` | any account | OpenPlaySessionController@scoreMatch | number | none |  |
| PATCH | `open-play/{session}/matches/{match}/scorer` | any account | OpenPlaySessionController@assignMatchScorer | number | none |  |
| POST | `open-play/{session}/matches/{match}/start` | any account | OpenPlaySessionController@startMatch | number | none |  |
| POST | `open-play/{session}/matches/{match}/submissions/{submission}/review` | any account | OpenPlaySessionController@reviewMatchSubmission | number | none |  |
| POST | `open-play/{session}/matchmake` | any account | OpenPlaySessionController@matchmake | number | Host | 143 |
| GET | `open-play/{session}/my-status` | any account | OpenPlaySessionController@myStatus | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 46 |
| POST | `open-play/{session}/participants` | player, organizer, owner, staff | OpenPlayController@addParticipant | number | none |  |
| POST | `open-play/{session}/participants/check-in-all` | player, organizer, owner, staff | OpenPlayController@checkInAll | number | Host | 36 |
| POST | `open-play/{session}/participants/{participant}/accept` | any account | OpenPlayRegistrationController@accept | number | none |  |
| POST | `open-play/{session}/participants/{participant}/approve` | any account | OpenPlayRegistrationController@approve | number | none |  |
| POST | `open-play/{session}/participants/{participant}/check-in` | any account | OpenPlaySessionController@checkIn | number | none |  |
| POST | `open-play/{session}/participants/{participant}/decline` | any account | OpenPlayRegistrationController@decline | number | none |  |
| POST | `open-play/{session}/participants/{participant}/give-up` | any account | OpenPlayRegistrationController@giveUp | number | none |  |
| PUT | `open-play/{session}/participants/{participant}/group` | any account | OpenPlayGroupController@assign | number | Host | 182 |
| POST | `open-play/{session}/participants/{participant}/move-up` | any account | OpenPlaySessionController@moveUpParticipant | number | Host | 27 |
| POST | `open-play/{session}/participants/{participant}/offer` | any account | OpenPlayRegistrationController@offer | number | none |  |
| POST | `open-play/{session}/participants/{participant}/payment/{decision}` | player, organizer, owner, staff | OpenPlayController@participantPaymentDecision | number, word | none |  |
| POST | `open-play/{session}/participants/{participant}/payments` | player, organizer, owner, staff | OpenPlayController@participantPayment | number | none |  |
| POST | `open-play/{session}/participants/{participant}/promote` | any account | OpenPlayRegistrationController@promote | number | none |  |
| POST | `open-play/{session}/participants/{participant}/receipt` | any account | OpenPlayRegistrationController@sendReceipt | number | none |  |
| POST | `open-play/{session}/participants/{participant}/refund` | player, organizer, owner, staff | OpenPlayController@participantRefund | number | none |  |
| POST | `open-play/{session}/participants/{participant}/replace` | any account | OpenPlayRegistrationController@replace | number | none |  |
| POST | `open-play/{session}/participants/{participant}/rest` | any account | OpenPlaySessionController@restParticipant | number | Host | 11 |
| POST | `open-play/{session}/participants/{participant}/return` | any account | OpenPlaySessionController@returnParticipant | number | Host | 145 |
| PUT | `open-play/{session}/participants/{participant}/waitlist-position` | any account | OpenPlayRegistrationController@reorder | number | none |  |
| POST | `open-play/{session}/participants/{participant}/withdraw` | any account | OpenPlaySessionController@withdrawParticipant | number | Host | 17 |
| POST | `open-play/{session}/participants/{participant}/{action}` | player, organizer, owner, staff | OpenPlayController@participantAction | number, word | none |  |
| POST | `open-play/{session}/pause` | any account | OpenPlaySessionController@pause | number | Host | 6 |
| GET | `open-play/{session}/payments` | any account | OpenPlayRegistrationController@payments | number | Host | 4 |
| GET | `open-play/{session}/payments/export` | any account | OpenPlayRegistrationController@exportPayments | number | Host | 3 |
| GET | `open-play/{session}/playoffs/bracket` | any account | OpenPlayPlayoffController@bracket | number | Scorer, Host, Owner, Admin, Sysadmin | 10 |
| POST | `open-play/{session}/playoffs/bracket` | any account | OpenPlayPlayoffController@generatePlayoffBracket | number | none |  |
| POST | `open-play/{session}/playoffs/teams` | any account | OpenPlayPlayoffController@generatePlayoffTeams | number | none |  |
| POST | `open-play/{session}/publish` | any account | OpenPlayBracketController@publish | number | Host, Admin, Sysadmin | 15 |
| GET | `open-play/{session}/qualifying-status` | any account | OpenPlayPlayoffController@qualifyingStatus | number | Scorer, Host, Owner, Admin, Sysadmin | 16 |
| GET | `open-play/{session}/queue` | player, organizer, owner, staff | OpenPlayQueueController@show | number | Scorer, Host, Owner | 16 |
| POST | `open-play/{session}/queue/{command}` | player, organizer, owner, staff | OpenPlayQueueController@command | number, word | none |  |
| GET | `open-play/{session}/receipts/{payment}` | any account | OpenPlayRegistrationController@receipt | number | none |  |
| GET | `open-play/{session}/recommendations` | any account | OpenPlayPlayoffController@recommendations | number | Host | 6 |
| POST | `open-play/{session}/recommendations/{match}/approve` | any account | OpenPlayPlayoffController@approveRecommendation | number | none |  |
| POST | `open-play/{session}/recommendations/{match}/dismiss` | any account | OpenPlayPlayoffController@dismissRecommendation | number | none |  |
| POST | `open-play/{session}/register` | any account | OpenPlaySessionController@register | number | none |  |
| POST | `open-play/{session}/resume` | any account | OpenPlaySessionController@resume | number | Host | 3 |
| DELETE | `open-play/{session}/schedule` | any account | OpenPlayScheduleController@destroy | number | Host | 146 |
| GET | `open-play/{session}/schedule` | public | OpenPlayScheduleController@show | number | all | 8 |
| PUT | `open-play/{session}/schedule` | any account | OpenPlayScheduleController@save | number | none |  |
| POST | `open-play/{session}/schedule/matches/{slot}/{action}` | any account | OpenPlayScheduleController@act | number, word | none |  |
| POST | `open-play/{session}/schedule/preview` | any account | OpenPlayScheduleController@preview | number | none |  |
| GET | `open-play/{session}/share` | any account | OpenPlaySessionController@shareInfo | number | Host | 2 |
| PATCH | `open-play/{session}/share` | any account | EventShareController@updateSession | number | none |  |
| GET | `open-play/{session}/standings` | any account | OpenPlaySessionController@standings | number | Scorer, Host, Owner, Admin, Sysadmin | 15 |
| POST | `open-play/{session}/start` | any account | OpenPlaySessionController@start | number | none |  |
| GET | `open-play/{session}/teams` | public | OpenPlaySessionController@teamsIndex | number | all | 5 |
| POST | `open-play/{session}/teams` | any account | OpenPlaySessionController@storeTeam | number | none |  |
| DELETE | `open-play/{session}/teams/{team}` | any account | OpenPlaySessionController@destroyTeam | number | none |  |
| GET | `open-play/{session}/umpires` | any account | UmpireAssignmentController@sessionHistory | number | Host | 3 |
| POST | `open-play/{session}/unpublish` | any account | OpenPlayBracketController@unpublish | number | Host, Admin, Sysadmin | 15 |
| POST | `open-play/{session}/withdraw` | any account | OpenPlaySessionController@withdraw | number | none |  |
| POST | `open-play/{session}/{action}` | player, organizer, owner, staff | OpenPlayController@act | number, word | none |  |

### organizer

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `organizer/clubs` | organizer | PlayerClubController@organizerIndex | - | Other organizer, Host | 8 |
| GET | `organizer/court-bookings` | organizer | OrganizerCourtBookingController@index | - | Other organizer, Host | 3 |
| GET | `organizer/payment-methods` | organizer | OrganizerPaymentMethodController@index | - | Other organizer, Host | 2 |
| POST | `organizer/payment-methods` | organizer | OrganizerPaymentMethodController@store | - | none |  |
| DELETE | `organizer/payment-methods/{paymentMethod}` | organizer | OrganizerPaymentMethodController@destroy | number | none |  |
| PATCH | `organizer/payment-methods/{paymentMethod}` | organizer | OrganizerPaymentMethodController@update | number | none |  |
| GET | `organizer/payment-reviews` | organizer | OrganizerReceiptController@index | - | Other organizer, Host | 3 |

### organizer-signup

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `organizer-signup` | public | OrganizerSignupController@store | - | none |  |
| POST | `organizer-signup/code` | public | OrganizerSignupController@code | - | none |  |
| GET | `organizer-signup/status` | public | OrganizerSignupController@status | - | none |  |
| POST | `organizer-signup/verify` | public | OrganizerSignupController@verify | - | none |  |

### organizers

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `organizers/auth/accept-assignment` | organizer | OrganizerAuthController@acceptAssignment | - | none |  |
| POST | `organizers/auth/change-password` | organizer | OrganizerAuthController@changePassword | - | none |  |
| POST | `organizers/auth/forgot-password` | public | OrganizerAuthController@forgotPassword | - | none |  |
| POST | `organizers/auth/google` | public | OrganizerAuthController@google | - | none |  |
| POST | `organizers/auth/login` | public | OrganizerAuthController@login | - | none |  |
| POST | `organizers/auth/logout` | organizer | OrganizerAuthController@logout | - | not called |  |
| GET | `organizers/auth/me` | organizer | OrganizerAuthController@me | - | none |  |
| POST | `organizers/auth/reset-password` | public | OrganizerAuthController@resetPassword | - | none |  |
| POST | `organizers/auth/tokens/revoke-all` | organizer | OrganizerAuthController@revokeAll | - | none |  |
| GET | `organizers/clubs` | organizer | ClubController@index | - | none |  |
| POST | `organizers/clubs` | organizer | ClubController@store | - | none |  |
| DELETE | `organizers/clubs/{club}` | organizer | ClubController@destroy | number | none |  |
| GET | `organizers/clubs/{club}` | organizer | ClubController@show | number | none |  |
| PATCH | `organizers/clubs/{club}` | organizer | ClubController@update | number | none |  |
| GET | `organizers/clubs/{club}/members` | organizer | ClubController@members | number | none |  |
| POST | `organizers/clubs/{club}/members/{player}/approve` | organizer | ClubController@approveMember | number | none |  |
| POST | `organizers/community/{id}/membership/receipt` | player | MembershipController@receipt | number | none |  |
| GET | `organizers/dashboard` | organizer | DashboardController@index | - | none |  |
| GET | `organizers/tournaments` | organizer | TournamentController@index | - | none |  |
| POST | `organizers/tournaments` | organizer | TournamentController@store | - | none |  |
| DELETE | `organizers/tournaments/{tournament}` | organizer | TournamentController@destroy | number | none |  |
| GET | `organizers/tournaments/{tournament}` | organizer | TournamentController@show | number | none |  |
| PATCH | `organizers/tournaments/{tournament}` | organizer | TournamentController@update | number | none |  |
| POST | `organizers/tournaments/{tournament}/matches/{match}/results` | organizer | MatchResultController@submitScore | number | none |  |
| POST | `organizers/{type}/{id}/join` | player | MembershipController@join | number, word | none |  |
| POST | `organizers/{type}/{id}/leave` | player | MembershipController@leave | number, word | none |  |
| GET | `organizers/{type}/{id}/members` | any account | MembershipController@members | number, word | none |  |
| GET | `organizers/{type}/{id}/members/{member}` | organizer, owner, staff | MembershipController@member | number, word | none |  |
| POST | `organizers/{type}/{id}/members/{member}/dues` | organizer, owner, staff | MembershipController@dues | number, word | none |  |
| POST | `organizers/{type}/{id}/members/{member}/{action}` | organizer, owner, staff | MembershipController@action | number, word | none |  |
| GET | `organizers/{type}/{id}/payments` | organizer, owner, staff, admin, sysadmin | OrganizerMoneyController@payments | number, word | Owner, Admin, Sysadmin | 12 |
| GET | `organizers/{type}/{id}/plans` | organizer, owner, staff | MembershipController@plans | number, word | none |  |
| POST | `organizers/{type}/{id}/plans` | organizer, owner, staff | MembershipController@storePlan | number, word | none |  |
| PATCH | `organizers/{type}/{id}/plans/{plan}` | organizer, owner, staff | MembershipController@updatePlan | number, word | none |  |
| GET | `organizers/{type}/{id}/reports/revenue` | organizer, owner, staff, admin, sysadmin | OrganizerMoneyController@revenue | number, word | Owner, Admin, Sysadmin | 14 |
| GET | `organizers/{type}/{id}/sessions` | public | OpenPlayController@organizerSessions | number, word | all | 53 |

### owner-signup

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `owner-signup` | public | OwnerSignupController@store | - | none |  |
| POST | `owner-signup/code` | public | OwnerSignupController@code | - | none |  |
| POST | `owner-signup/google/code` | public | OwnerSignupController@googleOwnerCode | - | none |  |
| POST | `owner-signup/google/verify` | public | OwnerSignupController@googleOwnerVerify | - | none |  |
| POST | `owner-signup/verify` | public | OwnerSignupController@verify | - | none |  |

### owners

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `owners/auth/change-password` | owner | OwnerAuthController@changePassword | - | none |  |
| POST | `owners/auth/forgot-password` | public | OwnerAuthController@forgotPassword | - | none |  |
| POST | `owners/auth/google` | public | OwnerAuthController@google | - | none |  |
| POST | `owners/auth/login` | public | OwnerAuthController@login | - | none |  |
| POST | `owners/auth/logout` | owner | OwnerAuthController@logout | - | not called |  |
| GET | `owners/auth/me` | owner | OwnerAuthController@me | - | Other owner, Owner | 5 |
| POST | `owners/auth/register` | public | OwnerAuthController@register | - | none |  |
| POST | `owners/auth/reset-password` | public | OwnerAuthController@resetPassword | - | none |  |
| POST | `owners/auth/tokens/revoke-all` | owner | OwnerAuthController@revokeAll | - | Other owner, Owner | 3 |
| POST | `owners/auth/verify-email` | owner | OwnerAuthController@verifyEmail | - | none |  |
| GET | `owners/bookings` | owner | BookingController@index | - | Owner | 8 |
| GET | `owners/bookings/{booking}` | owner | BookingController@show | number | Owner | 10 |
| GET | `owners/court-front` | owner + court_front.manage | CourtFrontController@show | - | Owner | 12 |
| PATCH | `owners/court-front` | owner + court_front.manage | CourtFrontController@update | - | Owner | 13 |
| POST | `owners/court-front/cover` | owner + court_front.manage | CourtFrontController@uploadCover | - | none |  |
| POST | `owners/court-front/logo` | owner + court_front.manage | CourtFrontController@uploadLogo | - | none |  |
| GET | `owners/courts` | owner | CourtController@index | - | Owner | 7 |
| POST | `owners/courts` | owner | CourtController@store | - | none |  |
| DELETE | `owners/courts/{court}` | owner | CourtController@destroy | number | Owner | 7 |
| GET | `owners/courts/{court}` | owner | CourtController@show | number | Owner | 8 |
| PATCH | `owners/courts/{court}` | owner | CourtController@update | number | Owner | 5 |
| POST | `owners/courts/{court}/images` | owner | CourtController@addImages | number | none |  |
| POST | `owners/courts/{court}/images/reorder` | owner | CourtController@reorderImages | number | none |  |
| DELETE | `owners/courts/{court}/images/{image}` | owner | CourtController@deleteImage | number | none |  |
| GET | `owners/dashboard` | owner | DashboardController@index | - | Owner | 10 |
| GET | `owners/facilities` | owner | FacilityController@index | - | Owner | 5 |
| POST | `owners/facilities` | owner | FacilityController@store | - | none |  |
| DELETE | `owners/facilities/{facility}` | owner | FacilityController@destroy | number | none |  |
| GET | `owners/facilities/{facility}` | owner | FacilityController@show | number | none |  |
| PATCH | `owners/facilities/{facility}` | owner | FacilityController@update | number | none |  |
| GET | `owners/guest-bookings` | owner | GuestBookingController@index | - | Owner | 5 |
| POST | `owners/guest-bookings` | owner | GuestBookingController@store | - | none |  |
| GET | `owners/guest-bookings/{booking}` | owner | GuestBookingController@show | number | Owner | 7 |
| POST | `owners/guest-bookings/{booking}/cancel` | owner | GuestBookingController@cancel | number | Owner | 10 |
| GET | `owners/payment-methods` | owner + payment_methods.manage | PaymentMethodController@index | - | Owner | 8 |
| POST | `owners/payment-methods` | owner + payment_methods.manage | PaymentMethodController@store | - | none |  |
| DELETE | `owners/payment-methods/{paymentMethod}` | owner + payment_methods.manage | PaymentMethodController@destroy | number | Owner | 10 |
| GET | `owners/payment-methods/{paymentMethod}` | owner + payment_methods.manage | PaymentMethodController@show | number | Owner | 8 |
| PATCH | `owners/payment-methods/{paymentMethod}` | owner + payment_methods.manage | PaymentMethodController@update | number | Owner | 10 |
| GET | `owners/payments` | owner | PaymentController@index | - | Owner | 10 |
| POST | `owners/payments/{payment}/verify` | owner | PaymentController@verify | number | Owner | 11 |
| GET | `owners/reports` | owner | ReportController@index | - | Owner | 7 |
| GET | `owners/staff` | owner | StaffController@index | - | Owner | 7 |
| POST | `owners/staff` | owner | StaffController@store | - | none |  |
| DELETE | `owners/staff/{user}` | owner | StaffController@destroy | number | none |  |
| GET | `owners/staff/{user}` | owner | StaffController@show | number | none |  |
| PUT | `owners/staff/{user}` | owner | StaffController@update | number | none |  |
| PUT | `owners/staff/{user}/credentials` | owner | StaffController@updateCredentials | number | none |  |
| PATCH | `owners/staff/{user}/status` | owner | StaffController@updateStatus | number | none |  |
| GET | `owners/storefront/social-links` | owner | StorefrontSocialLinkController@index | - | Owner | 5 |
| POST | `owners/storefront/social-links` | owner | StorefrontSocialLinkController@store | - | none |  |
| POST | `owners/storefront/social-links/reorder` | owner | StorefrontSocialLinkController@reorder | - | none |  |
| DELETE | `owners/storefront/social-links/{link}` | owner | StorefrontSocialLinkController@destroy | number | none |  |
| PATCH | `owners/storefront/social-links/{link}` | owner | StorefrontSocialLinkController@update | number | none |  |
| GET | `owners/subscription` | owner | SubscriptionController@show | - | Owner | 9 |
| PUT | `owners/subscription/billing-interval` | owner | SubscriptionController@changeBillingInterval | - | none |  |
| POST | `owners/subscription/cancel` | owner | SubscriptionController@cancel | - | none |  |
| POST | `owners/subscription/downgrade` | owner | SubscriptionController@downgrade | - | none |  |
| GET | `owners/subscription/invoices` | owner | SubscriptionController@invoices | - | Owner | 5 |
| GET | `owners/subscription/payment-methods` | owner | SubscriptionController@paymentMethods | - | Owner | 5 |
| POST | `owners/subscription/subscribe` | owner | SubscriptionController@subscribe | - | none |  |
| POST | `owners/subscription/upgrade` | owner | SubscriptionController@upgrade | - | none |  |
| GET | `owners/subscription/usage` | owner | SubscriptionController@usage | - | Owner | 8 |

### platform

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `platform/settings` | public | PlatformController@settings | - | all | 10 |

### player

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `player/bookings` | player, organizer | PlayerBookingController@index | - | Other organizer, Host | 3 |
| GET | `player/clubs` | player | PlayerClubController@index | - | Other player | 3 |
| GET | `player/home` | player | PlayerHomeController@show | - | Other player | 5 |
| PATCH | `player/location` | player | PlayerProfileController@updateLocation | - | none |  |
| GET | `player/matches` | player | MatchController@playerIndex | - | Other player | 4 |
| GET | `player/profile` | player | PlayerProfileController@show | - | none |  |
| PATCH | `player/profile` | player | PlayerProfileController@update | - | none |  |

### players

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `players` | any account | PlayerSearchController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 1 |
| POST | `players/auth/change-password` | player | PlayerAuthController@changePassword | - | none |  |
| POST | `players/auth/email/verification-notification` | player | PlayerAuthController@sendVerificationNotification | - | Other player | 2 |
| POST | `players/auth/forgot-password` | public | PlayerAuthController@forgotPassword | - | none |  |
| POST | `players/auth/google` | public | PlayerAuthController@google | - | none |  |
| POST | `players/auth/login` | public | PlayerAuthController@login | - | none |  |
| POST | `players/auth/logout` | player | PlayerAuthController@logout | - | not called |  |
| GET | `players/auth/me` | player | PlayerAuthController@me | - | Other player | 5 |
| POST | `players/auth/register` | public | PlayerAuthController@register | - | none |  |
| POST | `players/auth/reset-password` | public | PlayerAuthController@resetPassword | - | none |  |
| POST | `players/auth/tokens/revoke-all` | player | PlayerAuthController@revokeAll | - | Other player | 3 |
| POST | `players/auth/verify-email` | player | PlayerAuthController@verifyEmail | - | none |  |
| GET | `players/bookings` | player | BookingController@index | - | Other player | 3 |
| POST | `players/bookings` | player | BookingController@store | - | none |  |
| GET | `players/bookings/{booking}` | player | BookingController@show | number | none |  |
| POST | `players/bookings/{booking}/cancel` | player | BookingController@cancel | number | none |  |
| GET | `players/clubs` | player | ClubController@index | - | Other player | 3 |
| GET | `players/clubs/available` | player | ClubController@available | - | Other player | 5 |
| POST | `players/clubs/{club}/join` | player | ClubController@join | number | Other player | 17 |
| DELETE | `players/clubs/{club}/leave` | player | ClubController@leave | number | none |  |
| GET | `players/dashboard` | player | DashboardController@index | - | Other player | 5 |
| GET | `players/open-play` | player | OpenPlayController@index | - | Other player | 3 |
| POST | `players/open-play/{session}/join` | player | OpenPlayController@join | number | none |  |
| GET | `players/payment-history` | player | PaymentController@history | - | Other player | 5 |
| POST | `players/payments/{payment}/proof` | player | PaymentController@uploadProof | number | none |  |
| GET | `players/profile` | player | ProfileController@show | - | Other player | 5 |
| PATCH | `players/profile` | player | ProfileController@update | - | Other player | 6 |
| DELETE | `players/profile/avatar` | player | ProfileController@removeAvatar | - | Other player | 6 |
| POST | `players/profile/avatar` | player | ProfileController@uploadAvatar | - | none |  |
| GET | `players/rankings` | player | RankingController@index | - | Other player | 3 |
| GET | `players/statistics` | player | RankingController@statistics | - | Other player | 3 |
| GET | `players/tenants/{tenant}/payment-methods` | player | PaymentController@tenantMethods | number | Other player | 4 |
| GET | `players/tournaments` | player | TournamentController@index | - | Other player | 3 |
| POST | `players/tournaments/{tournament}/register` | player | TournamentController@register | number | none |  |
| GET | `players/{player}/stats` | any account | MatchController@stats | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 15 |

### public

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `public/app-config` | public | AppConfigController | - | all | 2 |
| GET | `public/clubs` | public | ClubController@index | - | all | 3 |
| GET | `public/clubs/{club}` | public | ClubController@show | number | all | 3 |
| GET | `public/courts` | public | CourtController@index | - | all | 4 |
| GET | `public/courts/{court}` | public | CourtController@show | number | all | 5 |
| GET | `public/courts/{court}/availability` | public | CourtController@checkAvailability | number | none |  |
| GET | `public/facilities` | public | FacilityController@index | - | all | 4 |
| GET | `public/facilities/{facility}` | public | FacilityController@show | number | all | 3 |
| POST | `public/guest-bookings` | public | GuestBookingController@store | - | none |  |
| POST | `public/guest-bookings/cancel` | public | GuestBookingController@cancel | - | none |  |
| POST | `public/guest-bookings/code` | public | GuestBookingController@requestCode | - | none |  |
| POST | `public/guest-bookings/find` | public | GuestBookingController@find | - | none |  |
| GET | `public/legal/{type}` | public | LegalController@show | word | none |  |
| GET | `public/open-play` | public | OpenPlayController@index | - | all | 34 |
| GET | `public/open-play/{session}` | public | OpenPlayController@show | number | all | 23 |
| GET | `public/open-play/{session}/results` | public | OpenPlayController@results | number | none |  |
| GET | `public/open-play/{slug}/live` | public | OpenPlaySessionController@publicLive | slug | all | 27 |
| GET | `public/open-play/{slug}/matches` | public | OpenPlayBracketController@publicShow | slug | all | 10 |
| GET | `public/rankings` | public | RankingController@index | - | all | 4 |
| GET | `public/tenants/{tenant}/court-front` | public | CourtFrontController@show | number | none |  |
| GET | `public/tournaments` | public | TournamentController@index | - | all | 5 |
| GET | `public/tournaments/{slug}/bracket` | public | TournamentBracketController@publicShow | slug | all | 10 |
| GET | `public/tournaments/{tournament}` | public | TournamentController@show | number | all | 5 |
| GET | `public/tournaments/{tournament}/results` | public | TournamentController@results | number | none |  |

### rankings

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `rankings` | public | RankingController@index | - | none |  |
| GET | `rankings/areas` | public | RankingController@areas | - | none |  |

### staff

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `staff/auth/accept-invitation` | public | StaffAuthController@acceptInvitation | - | none |  |
| POST | `staff/auth/change-password` | staff | StaffAuthController@changePassword | - | none |  |
| POST | `staff/auth/forgot-password` | public | StaffAuthController@forgotPassword | - | none |  |
| POST | `staff/auth/google` | public | StaffAuthController@google | - | none |  |
| POST | `staff/auth/login` | public | StaffAuthController@login | - | none |  |
| POST | `staff/auth/logout` | staff | StaffAuthController@logout | - | not called |  |
| GET | `staff/auth/me` | staff | StaffAuthController@me | - | Scorer | 7 |
| POST | `staff/auth/reset-password` | public | StaffAuthController@resetPassword | - | none |  |
| POST | `staff/auth/tokens/revoke-all` | staff | StaffAuthController@revokeAll | - | Scorer | 3 |
| GET | `staff/bookings` | staff | BookingController@index | - | Scorer | 8 |
| GET | `staff/bookings/{booking}` | staff | BookingController@show | number | Scorer | 9 |
| POST | `staff/bookings/{booking}/check-in` | staff | CheckInController@checkIn | number | none |  |
| PATCH | `staff/bookings/{booking}/status` | staff | BookingController@updateStatus | number | none |  |
| GET | `staff/dashboard` | staff | DashboardController@index | - | Scorer | 9 |
| GET | `staff/guest-bookings` | staff | GuestBookingController@index | - | Scorer | 5 |
| POST | `staff/guest-bookings` | staff | GuestBookingController@store | - | none |  |
| GET | `staff/guest-bookings/{booking}` | staff | GuestBookingController@show | number | Scorer | 7 |
| POST | `staff/guest-bookings/{booking}/cancel` | staff | GuestBookingController@cancel | number | none |  |
| GET | `staff/payments/pending` | staff | PaymentController@pending | - | Scorer | 10 |
| POST | `staff/payments/{payment}/verify` | staff | PaymentController@verify | number | none |  |

### sync

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `sync/batch` | any account | SyncController@batch | - | none |  |
| GET | `sync/bootstrap` | any account | SyncController@bootstrap | - | none |  |
| GET | `sync/conflicts` | any account | SyncController@conflicts | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 7 |
| POST | `sync/conflicts/{conflict}/resolve` | any account | SyncController@resolveConflict | number | none |  |
| POST | `sync/devices/register` | any account | SyncController@registerDevice | - | none |  |
| GET | `sync/history` | any account | SyncController@history | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 2 |
| DELETE | `sync/holds` | any account | OfflineHoldController@destroy | - | none |  |
| GET | `sync/holds` | any account | OfflineHoldController@show | - | none |  |
| POST | `sync/holds` | any account | OfflineHoldController@store | - | none |  |
| POST | `sync/pull` | any account | SyncController@pull | - | none |  |
| POST | `sync/push` | any account | SyncController@push | - | none |  |
| POST | `sync/retry` | any account | SyncController@retry | - | none |  |
| GET | `sync/status` | any account | SyncController@status | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 8 |
| POST | `sync/uploads` | any account | SyncController@upload | - | none |  |

### sysadmin

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `sysadmin/auth/change-password` | sysadmin | SysadminAuthController@changePassword | - | not called |  |
| POST | `sysadmin/auth/forgot-password` | public | SysadminAuthController@forgotPassword | - | not called |  |
| POST | `sysadmin/auth/login` | public | SysadminAuthController@login | - | not called |  |
| POST | `sysadmin/auth/logout` | sysadmin | SysadminAuthController@logout | - | not called |  |
| GET | `sysadmin/auth/me` | sysadmin | SysadminAuthController@me | - | Sysadmin | 9 |
| POST | `sysadmin/auth/reset-password` | public | SysadminAuthController@resetPassword | - | not called |  |
| POST | `sysadmin/auth/tokens/revoke-all` | sysadmin | SysadminAuthController@revokeAll | - | not called |  |
| GET | `sysadmin/backup-schedules` | sysadmin + database_backups.manage_schedule | DatabaseBackupScheduleController@index | - | Sysadmin | 18 |
| PATCH | `sysadmin/backup-schedules/{schedule}` | sysadmin + database_backups.manage_schedule | DatabaseBackupScheduleController@update | number | not called |  |
| POST | `sysadmin/backup-schedules/{schedule}/run` | sysadmin + database_backups.create | DatabaseBackupScheduleController@run | number | not called |  |
| GET | `sysadmin/config` | sysadmin | SystemConfigController@show | - | Sysadmin | 2 |
| PATCH | `sysadmin/config` | sysadmin | SystemConfigController@update | - | not called |  |
| GET | `sysadmin/config/env-docker-template` | sysadmin | SystemConfigController@envDockerTemplate | - | Sysadmin | 2 |
| POST | `sysadmin/config/reset` | sysadmin | SystemConfigController@reset | - | not called |  |
| POST | `sysadmin/config/test-email` | sysadmin | SystemConfigController@sendTestEmail | - | not called |  |
| GET | `sysadmin/dashboard` | sysadmin | SystemHealthController@dashboard | - | Sysadmin | 17 |
| GET | `sysadmin/database-backups` | sysadmin + database_backups.view | DatabaseBackupController@index | - | Sysadmin | 10 |
| POST | `sysadmin/database-backups` | sysadmin + database_backups.create | DatabaseBackupController@store | - | not called |  |
| GET | `sysadmin/database-backups/audit-logs` | sysadmin + database_backups.view | DatabaseBackupLogController@auditLogs | - | Sysadmin | 10 |
| POST | `sysadmin/database-backups/bulk-delete` | sysadmin + database_backups.delete | DatabaseBackupController@bulkDestroy | - | not called |  |
| GET | `sysadmin/database-backups/monitoring` | sysadmin + database_backups.view | DatabaseBackupController@monitoring | - | Sysadmin | 17 |
| GET | `sysadmin/database-backups/operations` | sysadmin + database_backups.view | DatabaseBackupLogController@restores | - | Sysadmin | 10 |
| POST | `sysadmin/database-backups/operations/bulk-delete` | sysadmin + database_backups.delete | DatabaseBackupLogController@bulkDestroyRestores | - | not called |  |
| DELETE | `sysadmin/database-backups/operations/{restoreLog}` | sysadmin + database_backups.delete | DatabaseBackupLogController@destroyRestore | number | not called |  |
| GET | `sysadmin/database-backups/operations/{restoreLog}` | sysadmin + database_backups.view | DatabaseBackupLogController@showRestore | number | none |  |
| POST | `sysadmin/database-backups/restore-upload` | sysadmin + database_backups.create, database_backups.restore | DatabaseBackupController@restoreUploaded | - | not called |  |
| POST | `sysadmin/database-backups/upload` | sysadmin + database_backups.create | DatabaseBackupController@upload | - | not called |  |
| DELETE | `sysadmin/database-backups/{backup}` | sysadmin + database_backups.delete | DatabaseBackupController@destroy | number | not called |  |
| GET | `sysadmin/database-backups/{backup}` | sysadmin + database_backups.view | DatabaseBackupController@show | number | none |  |
| GET | `sysadmin/database-backups/{backup}/download` | sysadmin + database_backups.view | DatabaseBackupController@download | number | not called |  |
| POST | `sysadmin/database-backups/{backup}/restore` | sysadmin + database_backups.restore | DatabaseBackupController@restore | number | not called |  |
| GET | `sysadmin/error-logs` | sysadmin + system_logs.view | SystemErrorLogController@index | - | Sysadmin | 10 |
| POST | `sysadmin/error-logs/clear` | sysadmin + system_logs.view | SystemErrorLogController@clear | - | not called |  |
| DELETE | `sysadmin/error-logs/{errorLog}` | sysadmin + system_logs.view | SystemErrorLogController@destroy | number | not called |  |
| GET | `sysadmin/error-logs/{errorLog}` | sysadmin + system_logs.view | SystemErrorLogController@show | number | none |  |
| GET | `sysadmin/health` | sysadmin | SystemHealthController@index | - | Sysadmin | 15 |
| GET | `sysadmin/logs/application` | sysadmin | SystemLogController@application | - | Sysadmin | 2 |
| GET | `sysadmin/logs/audit` | sysadmin | SystemLogController@audit | - | Sysadmin | 5 |
| GET | `sysadmin/logs/backups` | sysadmin | SystemLogController@backups | - | Sysadmin | 4 |
| GET | `sysadmin/logs/email` | sysadmin | SystemLogController@email | - | Sysadmin | 3 |
| POST | `sysadmin/ops/audit-logs/prune` | sysadmin | SystemOperationsController@pruneAuditLogs | - | not called |  |
| POST | `sysadmin/ops/backups/sweep` | sysadmin | SystemOperationsController@sweepOrphanedBackups | - | not called |  |
| POST | `sysadmin/ops/backups/weekly-report` | sysadmin | SystemOperationsController@sendWeeklyBackupReport | - | not called |  |
| POST | `sysadmin/ops/cache-clear` | sysadmin | SystemOperationsController@clearCache | - | not called |  |
| GET | `sysadmin/ops/failed-jobs` | sysadmin | SystemOperationsController@failedJobs | - | Sysadmin | 4 |
| DELETE | `sysadmin/ops/failed-jobs/{id}` | sysadmin | SystemOperationsController@forgetFailedJob | number | not called |  |
| POST | `sysadmin/ops/failed-jobs/{id}/retry` | sysadmin | SystemOperationsController@retryFailedJob | number | not called |  |
| GET | `sysadmin/users` | sysadmin | SystemUserController@index | - | Sysadmin | 8 |
| POST | `sysadmin/users` | sysadmin | SystemUserController@store | - | not called |  |
| GET | `sysadmin/users/venues` | sysadmin | SystemUserController@venues | - | Sysadmin | 3 |
| DELETE | `sysadmin/users/{user}` | sysadmin | SystemUserController@destroy | number | not called |  |
| GET | `sysadmin/users/{user}` | sysadmin | SystemUserController@show | number | Sysadmin | 7 |
| PATCH | `sysadmin/users/{user}` | sysadmin | SystemUserController@update | number | not called |  |
| PATCH | `sysadmin/users/{user}/status` | sysadmin | SystemUserController@updateStatus | number | not called |  |

### tournaments

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `tournaments` | public | TournamentController@index | - | all | 18 |
| POST | `tournaments` | organizer, owner, staff | TournamentController@store | - | none |  |
| GET | `tournaments/hosting-options` | organizer, owner, staff | TournamentController@hostingOptions | - | Other owner, Other organizer, Scorer, Host, Owner | 15 |
| DELETE | `tournaments/{tournament}` | organizer, owner, staff | TournamentController@destroy | number | none |  |
| GET | `tournaments/{tournament}` | public | TournamentController@show | number | all | 24 |
| PATCH | `tournaments/{tournament}` | organizer, owner, staff | TournamentController@update | number | none |  |
| GET | `tournaments/{tournament}/bracket` | any account | TournamentBracketController@show | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 21 |
| POST | `tournaments/{tournament}/bracket/generate` | any account | TournamentBracketController@generate | number | none |  |
| PATCH | `tournaments/{tournament}/bracket/settings` | any account | TournamentBracketController@updateSettings | number | not called |  |
| POST | `tournaments/{tournament}/cancel` | organizer, owner, staff | TournamentController@cancel | number | none |  |
| POST | `tournaments/{tournament}/court-request/{decision}` | organizer, owner, staff | TournamentController@decideCourts | number, word | none |  |
| PUT | `tournaments/{tournament}/court-rules` | organizer, owner, staff | TournamentDivisionController@saveCourtRules | number | Host | 39 |
| PATCH | `tournaments/{tournament}/courts/{court}/umpire` | any account | UmpireAssignmentController@assignTournamentCourt | number | none |  |
| POST | `tournaments/{tournament}/divisions/{division}/cancel` | organizer, owner, staff | TournamentDivisionController@cancel | number | none |  |
| POST | `tournaments/{tournament}/entries/{participant}/division` | organizer, owner, staff | TournamentDivisionController@moveEntry | number | none |  |
| POST | `tournaments/{tournament}/entries/{participant}/payment/{decision}` | organizer, owner, staff | TournamentController@decideEntryPayment | number, word | none |  |
| POST | `tournaments/{tournament}/entries/{participant}/payments` | organizer, owner, staff | TournamentPaymentController@store | number | none |  |
| GET | `tournaments/{tournament}/entries/{participant}/receipt` | any account | TournamentController@entryReceipt | number | none |  |
| POST | `tournaments/{tournament}/entries/{participant}/refund` | organizer, owner, staff | TournamentPaymentController@refund | number | none |  |
| PATCH | `tournaments/{tournament}/matches/{match}/court` | organizer, owner, staff | TournamentDivisionController@moveMatch | number | none |  |
| POST | `tournaments/{tournament}/matches/{match}/dispute` | any account | TournamentBracketController@dispute | number | none |  |
| POST | `tournaments/{tournament}/matches/{match}/result` | any account | TournamentBracketController@submitResult | number | none |  |
| GET | `tournaments/{tournament}/payments` | organizer, owner, staff | TournamentPaymentController@index | number | Host | 8 |
| POST | `tournaments/{tournament}/publish` | any account | TournamentBracketController@publish | number | Host, Admin, Sysadmin | 17 |
| POST | `tournaments/{tournament}/register` | player | TournamentController@register | number | none |  |
| GET | `tournaments/{tournament}/share` | any account | EventShareController@showTournament | number | Host | 3 |
| PATCH | `tournaments/{tournament}/share` | any account | EventShareController@updateTournament | number | none |  |
| POST | `tournaments/{tournament}/start` | organizer, owner, staff | TournamentController@start | number | none |  |
| GET | `tournaments/{tournament}/umpires` | any account | UmpireAssignmentController@tournamentIndex | number | Host | 5 |
| GET | `tournaments/{tournament}/umpires/candidates` | any account | UmpireAssignmentController@tournamentCandidates | number | Host | 110 |
| POST | `tournaments/{tournament}/unpublish` | any account | TournamentBracketController@unpublish | number | Host, Admin, Sysadmin | 17 |
| POST | `tournaments/{tournament}/withdraw` | player | TournamentController@withdraw | number | none |  |

### umpire

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `umpire/assignments` | any account | UmpireAssignmentController@index | - | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 3 |

### venues

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| GET | `venues/{slug}/booking-day` | public | PlayerBookingController@day | slug | all | 199 |
| GET | `venues/{venue}/court-options` | any account | CommunityController@courtOptions | number | none |  |
| GET | `venues/{venue}/hours` | any account | CommunityController@hours | number | Other player, Other owner, Other organizer, Scorer, Host, Owner, Admin, Sysadmin | 7 |

### webhooks

| Method | Route | Allowed roles | Handler | ID type | Worked for | Queries |
|---|---|---|---|---|---|---|
| POST | `webhooks/telegram/backup-bot` | public | TelegramBackupWebhookController | - | not called |  |

