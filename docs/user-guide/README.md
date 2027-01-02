# CourtFlex User Guide & Documentation Workspace

This directory contains the live-verified, multi-device documentation suite for the **CourtFlex Pickleball Booking Application**, covering **Public Pages**, **Player**, **Owner**, **Staff**, **Organizer**, and **Super Admin** portals across four screen profiles.

## Device Editions & Deliverables

| Device Screen | Viewport / Video Canvas | PDF User Manual | Video Guides (7 MP4 + 7 SRT) | Screenshots |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop** | `1920x1080` (`1920x1080` Full HD) | `pdf/desktop/CourtFlex-Complete-User-Manual.pdf` | `videos/desktop/` | `screenshots/{public,player,owner,staff,organizer,admin}/` |
| **Laptop** | `1280x800` (`1280x800` 16:10 HD) | `pdf/laptop/CourtFlex-Laptop-User-Manual.pdf` | `videos/laptop/` | `screenshots/laptop/{public,player,owner,staff,organizer,admin}/` |
| **Tablet** | `820x1180` (`1080x1440` Portrait HD) | `pdf/tablet/CourtFlex-Tablet-User-Manual.pdf` | `videos/tablet/` | `screenshots/tablet/{public,player,owner,staff,organizer,admin}/` |
| **Mobile** | `390x844` (`720x1280` Portrait HD) | `pdf/mobile/CourtFlex-Mobile-User-Manual.pdf` | `videos/mobile/` | `screenshots/mobile/{public,player,owner,staff,organizer,admin}/` |

## Video Tutorials Included Per Device (`videos/<device>/`)

- `00-courtflex-overview.mp4` (+ `.srt`) — Complete Application Overview
- `01-public-pages-guide.mp4` (+ `.srt`) — Public Pages Guide
- `02-player-user-guide.mp4` (+ `.srt`) — Player Portal Guide
- `03-owner-user-guide.mp4` (+ `.srt`) — Owner Portal Guide
- `04-staff-user-guide.mp4` (+ `.srt`) — Staff Portal Guide
- `05-organizer-user-guide.mp4` (+ `.srt`) — Organizer Portal Guide
- `06-admin-user-guide.mp4` (+ `.srt`) — Admin Portal Guide

## Open Play Tutorials (`videos/open-play/`)

One video per role, each with captions in the picture and in a `.srt` file. The apps show the same videos under **How it works** on the Open Play pages. They were made after the 4-step form, so where the guides above show Open Play differently, these are right.

- `open-play-players.mp4` — Find a session, register, pay in cash, play, follow the bracket, host a casual game
- `open-play-owners-and-staff.mp4` — Every input of the form, updating and approvals, fees, check-in, courts, scoring, brackets, what each staff role can do
- `open-play-organizers.mp4` — Host at a venue or at your own place, run the day, pick the bracket teams

The scripts that make them are in `scripts/documentation/open-play/`. The top of `demo-data.php`, `recorder.mjs` and `render.py` says how to run each one.

## Form Tutorials (`videos/forms/`)

One short video per form, with captions in the picture and in a `.srt` file. The apps show the same videos under **How it works**, on the page and in the side panel of that form.

| Video | For | Shows |
| :--- | :--- | :--- |
| `form-staff.mp4` | Owner | Create a manager, front desk or umpire / scorer account, change the role or the sign-in details |
| `form-courts.mp4` | Owner | Add a court, opening hours, rates |
| `form-closures.mp4` | Owner | Close a court and open it again |
| `form-walk-in.mp4` | Owner, staff | Book for someone at the counter |
| `form-payments.mp4` | Owner, staff | Record a payment, a refund or a correction |
| `form-venue-settings.mp4` | Owner | Venue profile, booking rules, payment methods |
| `form-match.mp4` | Everyone who plays or runs matches | Set up a match and keep the score |
| `form-tournament.mp4` | Owner, organizer | The eight steps, and changing the tournament later |
| `form-club.mp4` | Organizer | Start a club and update its details |
| `form-club-plans.mp4` | Organizer | Add and change a membership plan |
| `form-book-a-court.mp4` | Player | Pick a time, pay, find the booking code |
| `form-join-a-club.mp4` | Player | The four steps of the join form |
| `form-admin-users-and-plans.mp4` | Admin | Add and edit users, make a subscription plan |
| `form-admin-adverts.mp4` | Admin | Publish an advertisement and an announcement |

The scripts that make them are in `scripts/documentation/forms/`. The top of `demo-data.php` and `forms.mjs` says how to run them.

## Reports & Matrices

- `reports/FINAL-EXPLORATION-REPORT.md`
- `reports/WORKFLOW-MATRIX.md`
- `reports/ROUTE-AND-FEATURE-INVENTORY.md`

## Reproducing Automation

Run for any device profile (`mobile`, `tablet`, `laptop`, or `desktop`):

```powershell
$env:DOC_DEVICE = "mobile" # or tablet | laptop | desktop
pnpm exec playwright test --config=playwright.docs.config.ts
python scripts/documentation/produce-videos.py --device $env:DOC_DEVICE
node scripts/documentation/generate-reports-and-manual.mjs --device $env:DOC_DEVICE
```
