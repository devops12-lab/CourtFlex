# CourtFlex User Guide & Documentation Workspace

This directory contains the live-verified documentation suite for the **CourtFlex Pickleball Booking Application**.

## Deliverables

- **Complete PDF User Manual:** `pdf/CourtFlex-Complete-User-Manual.pdf`
- **MP4 Video Tutorials (1920x1080):**
  - `videos/00-courtflex-overview.mp4` — Complete Application Overview
  - `videos/01-public-pages-guide.mp4` — Public Pages Guide
  - `videos/02-player-user-guide.mp4` — Player Portal Guide
  - `videos/03-owner-user-guide.mp4` — Owner Portal Guide
  - `videos/04-staff-user-guide.mp4` — Staff Portal Guide
  - `videos/05-organizer-user-guide.mp4` — Organizer Portal Guide
  - `videos/06-admin-user-guide.mp4` — Admin Portal Guide
- **Reports & Matrices:**
  - `reports/FINAL-EXPLORATION-REPORT.md`
  - `reports/WORKFLOW-MATRIX.md`
  - `reports/ROUTE-AND-FEATURE-INVENTORY.md`
- **Live Application Screenshots:** `screenshots/{public,player,owner,staff,organizer,admin}/`

## Reproducing Automation

```powershell
pnpm exec playwright test --config=playwright.docs.config.ts
python scripts/documentation/produce-videos.py
node scripts/documentation/generate-reports-and-manual.mjs
```
