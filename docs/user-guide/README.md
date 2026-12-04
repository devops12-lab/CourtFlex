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
