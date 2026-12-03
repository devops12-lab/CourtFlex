# CourtFlex Final Exploration & Documentation Report

Generated: 2026-12-03T13:47:41.901Z

## Executive Metrics

| Metric | Count / Status |
| :--- | :--- |
| Total Unique Routes Discovered & Explored | **74** |
| Total Page States Inspected | **79** |
| Total Workflows Tested | **82** |
| Passed Workflows | **81** |
| Partially Passed Workflows | **1** |
| Failed Workflows | **0** |
| Blocked Workflows | **0** |
| Actual UI Screenshots Captured (PNG) | **82** |
| MP4 Video Guides Generated | **7** |
| PDF User Manual Status | **GENERATED** (`docs/user-guide/pdf/CourtFlex-Complete-User-Manual.pdf`, 20.95 MB) |
| Credential Redaction Audit | **PASSED (0 passwords exposed)** |

## Video Deliverables

- `docs/user-guide/videos/00-courtflex-overview.mp4` (3.17 MB, 89.6s) — 1920x1080 MP4 with 20–30 male voice narration (`en-US-AndrewNeural`), title cards, and live captions
- `docs/user-guide/videos/01-public-pages-guide.mp4` (5.75 MB, 159.5s) — 1920x1080 MP4 with pure SPA click navigation, click highlights, 20–30 male voice narration, and captions
- `docs/user-guide/videos/02-player-user-guide.mp4` (4.98 MB, 139.1s) — 1920x1080 MP4 with pure SPA click navigation, click highlights, 20–30 male voice narration, and captions
- `docs/user-guide/videos/03-owner-user-guide.mp4` (4.46 MB, 134.0s) — 1920x1080 MP4 with pure SPA click navigation, click highlights, 20–30 male voice narration, and captions
- `docs/user-guide/videos/04-staff-user-guide.mp4` (3.32 MB, 104.4s) — 1920x1080 MP4 with pure SPA click navigation, click highlights, 20–30 male voice narration, and captions
- `docs/user-guide/videos/05-organizer-user-guide.mp4` (3.92 MB, 111.3s) — 1920x1080 MP4 with pure SPA click navigation, click highlights, 20–30 male voice narration, and captions
- `docs/user-guide/videos/06-admin-user-guide.mp4` (6.39 MB, 146.1s) — 1920x1080 MP4 with pure SPA click navigation, click highlights, 20–30 male voice narration, and captions

## Observed Console Errors, Page Errors & Expected RBAC Responses

- **Uncaught Page Errors:** 0
- **Console Errors Observed:** 9
- **HTTP >= 400 Responses Observed:** 7

### Recorded HTTP >= 400 Responses
| Role | Method | Status | URL |
| :--- | :--- | :---: | :--- |
| Player Portal | GET | 403 | `http://localhost:5174/storage/advertisements/sample-evening-doubles.jpg` |
| Player Portal | GET | 403 | `http://localhost:5174/storage/advertisements/sample-courts.jpg` |
| Player Portal | GET | 403 | `http://localhost:5174/storage/advertisements/sample-courtside-play.jpg` |
| Staff Portal | GET | 403 | `http://localhost:5174/api/v1/clubs/2/staff` |
| Admin Portal | GET | 403 | `http://localhost:5174/storage/advertisements/sample-evening-doubles.jpg` |
| Admin Portal | GET | 403 | `http://localhost:5174/storage/advertisements/sample-courts.jpg` |
| Admin Portal | GET | 403 | `http://localhost:5174/storage/advertisements/sample-courtside-play.jpg` |

## Known Application Observations & Areas for Manual Verification

1. **Public Venue Visibility (`metro-pickleball-club` vs. `lapu-lapu-pickleball-club`):** In the live seeded demo environment, `lapu-lapu-pickleball-club` is publicly discoverable and bookable at `/venues/lapu-lapu-pickleball-club`, whereas `/venues/metro-pickleball-club` currently shows an *"Out of bounds"* screen to unauthenticated visitors while remaining fully manageable inside the Owner and Staff portals.
2. **Single Staff Demo Account (`front_desk`):** `DEMO_CREDENTIALS.md` provides one Staff demo account (`role_key: front_desk`). Owner (`owner`), Manager (`manager` via Organizer account), and Front Desk (`front_desk`) permission tiers were verified live; dedicated `scorer`-only or `court_attendant`-only demo accounts are not seeded in `DEMO_CREDENTIALS.md` and would require separate demo accounts to test independently.
3. **Read-Only Administrative Governance:** Destructive Admin operations (Database Restore, User Deletion, SMTP credential modification, and real payment gateway transactions) were inspected read-only by policy to protect the demo environment.
4. **Voiceover Narration & Smooth SPA Navigation:** All 7 MP4 videos include a natural 20–30 male voiceover (`en-US-AndrewNeural`, broadcast-normalized to `-16 LUFS` 48kHz stereo AAC) synchronized with pure SPA click navigation (lime highlight ring on every clicked menu/button, zero full-page reloads inside each portal), title cards, and live on-screen captions.
