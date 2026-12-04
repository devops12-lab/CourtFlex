/**
 * Detailed, human-friendly step-by-step guides for every CourtFlex screen and role.
 * Keyed by feature title (matching recordStep() in tests/documentation/*.spec.ts)
 * so every HTML and PDF user manual gives specific, unambiguous instructions.
 */

export const ROLE_NAV_CHEATSHEET = {
  public: {
    entryPath: "Open the CourtFlex Landing Page (/) — no login required.",
    desktopNav: "Top navigation bar: Discover courts, View bookings, Open play, Tournaments, Rankings, Sign in, Join CourtFlex.",
    compactNav: "Top bar shows Join CourtFlex and the Open menu (☰) button, which opens links to Discover courts, View bookings, Open play, Tournaments, Rankings, and Sign in.",
    summary:
      "Visitors can browse venues, check real-time court schedules, view open play sessions, inspect tournament brackets, check regional leaderboards, and look up guest bookings before creating an account.",
  },
  player: {
    entryPath: "Landing Page (/) → Sign in (or Join CourtFlex to register) → automatically opens Player Home (/home).",
    desktopNav: "Left sidebar: Home, Find courts, My bookings, Open play, Clubs, Matches, Rankings, Tournaments, and Profile (/me) at the bottom.",
    compactNav: "Bottom navigation dock for core screens (Home, Courts, Bookings, Open play, Clubs) plus the top-right Profile (Me) avatar icon and in-page links for Matches, Rankings, and Tournaments.",
    summary:
      "The Player Portal is an installable Progressive Web App (PWA) where players book courts, track check-in codes and payment status, join drop-in sessions, connect with clubs, log matches, and climb regional leaderboards.",
  },
  owner: {
    entryPath: "Landing Page (/) → Sign in → automatically opens your Venue Dashboard (/owner/v/<venue-slug>) or Venue Picker (/owner/venues).",
    desktopNav: "Left sidebar: Today, Bookings, Courts, Open play, Payments, Matches, Tournaments, Staff, Settings, and Plan & billing.",
    compactNav: "Bottom navigation dock for Today, Bookings, Courts, Open play, and a 'More' button that opens a bottom sheet containing Payments, Staff, Settings, Plan & billing, and Profile.",
    summary:
      "The Owner Portal gives venue owners complete operational and administrative control over courts, hourly pricing rules, walk-in reservations, on-site payment ledgers, staff permissions, storefront settings, and subscriptions.",
  },
  staff: {
    entryPath: "Landing Page (/) → Sign in → automatically opens the Front Desk workspace (/staff/v/<venue-slug>).",
    desktopNav: "Left sidebar (RBAC-scoped): Today, Bookings, Open play, Matches, Tournaments, and Profile. Owner-only settings and billing are hidden.",
    compactNav: "Bottom navigation dock for Today, Bookings, Open play, Matches, and 'More' sheet for Tournaments and Profile.",
    summary:
      "The Staff Portal is a focused, role-restricted front-desk interface. Front Desk staff can create walk-in bookings, check players in, record on-site payments, manage open play queues, and score matches without risking owner configuration.",
  },
  organizer: {
    entryPath: "Landing Page (/) → Sign in → automatically opens the Organizer Dashboard (/organizer).",
    desktopNav: "Left sidebar: Dashboard, Open Play, Tournaments, Clubs, Payments, and Profile.",
    compactNav: "Bottom navigation dock for Dashboard, Open Play, Tournaments, Clubs, Payments, plus the top-right Profile icon.",
    summary:
      "The Organizer Portal equips approved community leaders and club managers to host drop-in open play sessions, create and manage pickleball tournaments with divisions and brackets, oversee clubs, and track fee collections.",
  },
  admin: {
    entryPath: "Landing Page (/) → Sign in (or navigate directly to /admin/login) → automatically opens the Super Admin Dashboard (/admin/).",
    desktopNav: "Left sidebar: Dashboard, Venues, Clubs, Users, Organizers, Billing, Subscription payments, Payment channels, Competition, Advertisements, Announcements, Backups, Audit log, and Settings.",
    compactNav: "Bottom navigation dock for primary admin tabs plus the 'More' button, which opens a scrollable sheet with all governance, billing, backup, audit, and system settings links.",
    summary:
      "The Super Admin Portal provides platform-wide oversight for CourtFlex administrators: tenant venues, clubs, user accounts, organizer approvals, subscription plans, invoice verification, payment channels, announcements, backups, audit logs, and SMTP settings.",
  },
};

export function getFeatureGuide(feature, route, deviceKey) {
  const isCompact = deviceKey === "mobile" || deviceKey === "tablet";
  const tap = isCompact ? "Tap" : "Click";
  const navHint = (desktopLoc, compactLoc) => (isCompact ? compactLoc : desktopLoc);

  const guides = {
    // ── PUBLIC PAGES ──────────────────────────────────────────────────────
    "Public Homepage": {
      purpose: "Your starting point on CourtFlex. Introduces how pickleball court booking works and gives one-tap access to venues, open play, sign-in, and registration.",
      where: navHint("Open the root URL (/) in your browser. All primary sections appear in the top header.", "Open the root URL (/). Use Join CourtFlex at the top right or tap the Open menu (☰) button for full navigation."),
      steps: [
        "Open CourtFlex in your browser to load the Landing Page (/).",
        "Scroll down to review the three-step booking flow: Find a court, Pick your time slot, and Show your booking code at the venue.",
        `${tap} "Discover courts" to browse venues immediately without signing in, or ${tap} "Sign in" / "Join CourtFlex" to access your account.`,
      ],
      actions: ["Jump directly to Court Discovery", "Open Guest Booking Lookup", "Sign in to any role portal (Player, Owner, Staff, Organizer, Admin)", "Start new account registration via Join CourtFlex"],
      tip: "You do not need an account to browse venues, inspect open time slots, or view public rankings.",
    },
    "Court & Venue Discovery": {
      purpose: "Search and filter every public pickleball facility on CourtFlex by location, venue name, surface type, and availability.",
      where: navHint('Click "Discover courts" in the top navigation bar (/courts).', 'Tap the Open menu (☰) button on the Landing Page and tap "Discover courts" (/courts).'),
      steps: [
        `${tap} "Discover courts" to open the live venue directory.`,
        "Browse the list of pickleball facilities—each card displays the venue name, location, court count, and starting hourly rate.",
        "Use the search bar or filter controls to narrow venues by city, indoor/outdoor court type, or amenities.",
        `${tap} any venue card to open its full public profile and court schedule.`,
      ],
      actions: ["Search venues by name or city", "Filter by indoor/outdoor surface and amenities", "Switch between list/grid and map views", "Open any venue's booking calendar"],
      tip: "Use the Map view when looking for pickleball courts closest to your current neighborhood.",
    },
    "Venue Search & Filtering": {
      purpose: "Instantly narrow down the venue directory to a specific club name, city, or barangay.",
      where: "Located at the top of the Discover Courts page (/courts).",
      steps: [
        `${tap} inside the Search input box at the top of the Courts directory.`,
        "Type a venue name, city, or keyword (for example, a club name).",
        "Results update automatically—review matching venue cards and clear the input box when you want to see all facilities again.",
      ],
      actions: ["Real-time keyword filtering", "Combine text search with surface or availability filters", "Clear search to restore the full directory"],
      tip: "Partial names work well—typing just the first few letters of a venue or city filters the list immediately.",
    },
    "Public Venue Profile": {
      purpose: "Inspect everything about a pickleball facility before booking—address, operating hours, amenities, court surfaces, and payment options.",
      where: `${tap} any venue card from the Discover Courts directory (/venues/<venue-slug>).`,
      steps: [
        "Review the venue's header banner, full street address, and contact information.",
        "Check the Amenities section (e.g., lighting, parking, showers, paddle rentals) to confirm what is available on site.",
        "Scroll through the list of individual courts to compare indoor/outdoor surfaces and hourly rates.",
        `${tap} "Book a court" (or the booking button on a specific court) to inspect real-time open slots.`,
      ],
      actions: ["Verify facility address and amenities", "Inspect individual court details and rates", "Proceed directly to live slot selection"],
      tip: "Bookmark your favorite venue's public URL so you can jump straight to its schedule next time.",
    },
    "Live Court Availability Schedule": {
      purpose: "Check real-time open court time slots by date and see exact server-calculated pricing before confirming a reservation.",
      where: `${tap} "Book a court" on any Public Venue Profile (/venues/<venue-slug>/book).`,
      steps: [
        "Choose your desired playing date using the date selector at the top of the booking screen.",
        "Select a specific court (e.g., Court 1, Court 2) to see its available hourly slots.",
        `${tap} an open time slot to preview the total duration and price.`,
        "Follow the prompt to complete your booking as a signed-in player or guest.",
      ],
      actions: ["Switch dates and compare court availability", "Select one or consecutive time slots", "Review transparent hourly pricing before confirming"],
      tip: "Unavailable or already-booked slots are greyed out in real time so double bookings cannot happen.",
    },
    "Public Open Play Directory": {
      purpose: "Find drop-in pickleball games hosted by venues and community clubs—ideal when you want to play without organizing a full four-player group.",
      where: navHint('Click "Open play" in the top navigation bar (/sessions).', 'Open the menu (☰) and tap "Open play" (/sessions).'),
      steps: [
        "Browse upcoming open play sessions listed by date and time.",
        "Check each session card for the host club/venue, skill level range, entry fee, and remaining spots.",
        `${tap} any session card to view full details, participant list, and join/waitlist instructions.`,
      ],
      actions: ["Filter open play by date or skill level", "Check remaining player slots and entry fees", "Sign in to reserve a spot or join the waitlist"],
      tip: "Sessions that are full automatically offer a waitlist option once you sign in.",
    },
    "Public Tournaments": {
      purpose: "Discover upcoming pickleball competitions, inspect skill/age divisions, and view public tournament brackets.",
      where: navHint('Click "Tournaments" in the top navigation bar (/tournaments).', 'Open the menu (☰) and tap "Tournaments" (/tournaments).'),
      steps: [
        "Browse active, upcoming, and completed pickleball tournaments.",
        `${tap} any tournament card to see dates, host venue, divisions, registration fees, and bracket progress.`,
        "Sign in as a Player to register for open divisions.",
      ],
      actions: ["Inspect tournament schedules and host venues", "Review divisions and entry requirements", "Follow live public brackets and results"],
      tip: "Check the registration deadline on each tournament card before forming a doubles team.",
    },
    "Public Player & Club Rankings": {
      purpose: "Explore verified pickleball player ratings and community club standings across barangay, city, province, and country scopes.",
      where: navHint('Click "Rankings" in the top navigation bar (/rankings).', 'Open the menu (☰) and tap "Rankings" (/rankings).'),
      steps: [
        "Switch between Singles and Doubles leaderboards using the format selector.",
        "Filter standings by geographic scope (Barangay, City, Province, Country, or Global).",
        "Review player ratings, win-loss records, and club rankings.",
      ],
      actions: ["Compare Singles vs. Doubles ELO ratings", "Filter by geographic region", "Discover top-performing local clubs"],
      tip: "Logging verified matches in the Player Portal updates your official ranking automatically.",
    },
    "Guest Booking Lookup": {
      purpose: "Check the status, schedule, and payment details of a reservation made as a guest without creating an account.",
      where: navHint('Click "View bookings" in the top navigation bar (/find-booking).', 'Open the menu (☰) and tap "View bookings" (/find-booking).'),
      steps: [
        "Locate the booking reference code sent to you when you completed your guest reservation.",
        "Enter your booking reference code (and email/contact if prompted) into the lookup form.",
        `${tap} the lookup button to view your court assignment, time slot, check-in code, and payment status.`,
      ],
      actions: ["Retrieve guest reservation details anytime", "Check payment confirmation status", "Display your check-in code at the venue counter"],
      tip: "Screenshot your booking confirmation code before heading to the court in case mobile reception is weak indoors.",
    },
    "Account Registration Paths": {
      purpose: "Choose the right CourtFlex account type when joining—Player, Venue Owner, or Community Organizer.",
      where: `${tap} "Join CourtFlex" in the top-right header on any public page (/join).`,
      steps: [
        "Review the three role cards on the Join CourtFlex page: Player, Venue Owner, and Organizer.",
        `${tap} the path that matches how you use CourtFlex to open its guided registration form.`,
        'If you already have an account, tap "Sign in to your account" at the bottom of the page.',
      ],
      actions: ["Register a free Player account", "Onboard a new pickleball facility as a Venue Owner", "Apply as a Community Club Organizer", "Switch directly to Sign in"],
      tip: "Venue Staff accounts are invited directly by their Venue Owner from the Owner Portal's Staff tab.",
    },

    // ── LANDING TO LOGIN (ALL ROLES) ──────────────────────────────────────
    "Landing Page Entry (Sign In or Join CourtFlex)": {
      purpose: "Every Player session starts on the CourtFlex Landing Page (/), where you can either create a new account via Join CourtFlex or open Sign In.",
      where: "CourtFlex Landing Page (/).",
      steps: [
        "Open CourtFlex (/) in your browser or installed PWA.",
        isCompact
          ? 'Tap "Join CourtFlex" in the top-right header (then tap "Sign in to your account" if you already have one), or tap the Open menu (☰) button and tap "Sign in".'
          : 'Click "Sign in" in the top-right header if you already have an account, or click "Join CourtFlex" to create a new Player account.',
        "Proceed to the unified CourtFlex sign-in screen (/login).",
      ],
      actions: ["Open Sign In directly from the Landing Page", "Register as a new Player via Join CourtFlex", "Browse public courts before signing in"],
      tip: "On mobile phones, you can install CourtFlex to your home screen via your browser's 'Add to Home Screen' / 'Install App' option.",
    },
    "Landing Page Entry to Owner Sign-In": {
      purpose: "Venue Owners start from the CourtFlex Landing Page (/) and use the unified Sign In page—CourtFlex routes you automatically to your Owner Portal.",
      where: "CourtFlex Landing Page (/).",
      steps: [
        "Open the CourtFlex Landing Page (/).",
        isCompact ? 'Tap the Open menu (☰) button in the top-right corner, then tap "Sign in".' : 'Click "Sign in" in the top-right navigation bar.',
        "Enter your Owner email and password on the unified sign-in screen—CourtFlex detects your owner role and opens /owner/ automatically.",
      ],
      actions: ["Navigate from Landing Page to Unified Sign In", "Automatic role-based routing into /owner/"],
      tip: "You do not need a separate owner login URL; the unified Sign In screen routes every role automatically.",
    },
    "Landing Page Entry to Staff Sign-In": {
      purpose: "Front Desk and Venue Staff start from the CourtFlex Landing Page (/) and sign in via the unified login screen.",
      where: "CourtFlex Landing Page (/).",
      steps: [
        "Open the CourtFlex Landing Page (/).",
        isCompact ? 'Tap the Open menu (☰) button in the top-right corner, then tap "Sign in".' : 'Click "Sign in" in the top-right navigation bar.',
        "Enter your assigned Staff email and password—CourtFlex routes you directly to your venue's /staff/ workspace.",
      ],
      actions: ["Navigate from Landing Page to Unified Sign In", "Automatic routing to your assigned venue's Staff Portal"],
      tip: "Always sign out at the end of your shift if you are using a shared front-desk tablet or computer.",
    },
    "Landing Page Entry to Organizer Sign-In": {
      purpose: "Approved Organizers start from the CourtFlex Landing Page (/) and sign in on the unified login screen.",
      where: "CourtFlex Landing Page (/).",
      steps: [
        "Open the CourtFlex Landing Page (/).",
        isCompact ? 'Tap the Open menu (☰) button in the top-right corner, then tap "Sign in".' : 'Click "Sign in" in the top-right navigation bar.',
        "Enter your Organizer email and password—CourtFlex opens your Organizer Dashboard (/organizer) automatically.",
      ],
      actions: ["Navigate from Landing Page to Unified Sign In", "Automatic routing to /organizer"],
      tip: "Want to become an Organizer? Tap 'Join CourtFlex' on the Landing Page and choose the Organizer application path.",
    },
    "Landing Page Entry to Admin Sign-In": {
      purpose: "Super Administrators can start from the CourtFlex Landing Page (/) and click Sign In (or open /admin/login directly).",
      where: "CourtFlex Landing Page (/) or /admin/login.",
      steps: [
        "Open the CourtFlex Landing Page (/).",
        isCompact ? 'Tap the Open menu (☰) button in the top-right corner, then tap "Sign in".' : 'Click "Sign in" in the top-right navigation bar.',
        "Enter your Super Admin email and password—CourtFlex verifies your super_admin role and opens /admin/ automatically.",
      ],
      actions: ["Sign in from the Landing Page or /admin/login", "Automatic routing into /admin/"],
      caution: "Never share Super Admin credentials or stay signed in on an unattended device.",
    },

    // ── PLAYER PORTAL ─────────────────────────────────────────────────────
    "Unified Player Sign-In": {
      purpose: "Authenticate with your CourtFlex email and password to unlock bookings, clubs, open play registration, and match logging.",
      where: "Unified Login Page (/login).",
      steps: [
        'Enter your registered email address in the "Email address" field.',
        'Enter your password in the "Password" field (tap the eye icon only in private if you need to check a typo).',
        `${tap} "Sign in" and wait a moment as CourtFlex loads your Player Home dashboard (/home).`,
      ],
      actions: ["Sign in with email and password", 'Use "Forgot password?" if you need a reset link', 'Switch to "Join CourtFlex" to create a new account'],
      tip: "If you are signing in for the first time, complete the short onboarding prompt to set your home location and skill level.",
    },
    "Player Home Dashboard": {
      purpose: "Your personal command center showing upcoming bookings, quick shortcuts to find courts or open play, and recent club activity.",
      where: navHint('Click "Home" in the left sidebar (/home).', 'Tap "Home" in the bottom navigation dock (/home).'),
      steps: [
        "Check the top summary cards for your next scheduled court reservation or open play session.",
        `${tap} quick-action shortcuts to immediately find a court, join open play, or log a match.`,
        "Scroll down to view updates from your joined clubs and active notifications.",
      ],
      actions: ["View upcoming bookings at a glance", "Launch quick actions for booking or open play", "Check notifications and club activity"],
      tip: "Check Home before heading to the venue to grab your active booking code in one tap.",
    },
    "Find Courts": {
      purpose: "Discover nearby pickleball venues from inside the Player Portal with instant access to booking.",
      where: navHint('Click "Find courts" in the left sidebar (/courts).', 'Tap "Courts" in the bottom navigation dock (/courts).'),
      steps: [
        "Browse available venues or type a club name / city into the search bar.",
        "Use surface and amenity filters to find indoor, covered, or lighted courts.",
        `${tap} a venue card to inspect its courts and tap "Book a court" to reserve a slot.`,
      ],
      actions: ["Search and filter venues", "Compare hourly rates and amenities", "Open venue booking schedules"],
      tip: "Signed-in players skip manual contact entry when booking a court.",
    },
    "Court Booking Slot Selection": {
      purpose: "Pick your preferred date, court, and open time slot to reserve a pickleball court.",
      where: `${tap} a venue in Find Courts, then ${tap} "Book a court" (/venues/<slug>/book).`,
      steps: [
        "Select your target date from the date strip at the top.",
        "Choose a court and tap one or more available time slots (green/active buttons indicate open slots).",
        "Review the booking summary showing court name, time range, and server-calculated total fee.",
        "Choose your payment option (e.g., GCash, Maya, Bank, or Pay at Front Desk if enabled by the venue) and confirm your booking.",
      ],
      actions: ["Select date, court, and time slots", "Review exact pricing breakdown", "Confirm reservation and receive a booking code"],
      tip: "After confirming, your reservation appears immediately under My Bookings with its check-in code.",
    },
    "My Bookings": {
      purpose: "Track every upcoming and past court reservation, view your check-in code, check payment status, or cancel within venue rules.",
      where: navHint('Click "My bookings" in the left sidebar (/bookings).', 'Tap "Bookings" in the bottom navigation dock (/bookings).'),
      steps: [
        "Switch between Upcoming and Past tabs to review your booking history.",
        `${tap} any booking card to open its detail view with your check-in reference code and payment status.`,
        "If payment is still pending (for example, e-wallet proof upload), follow the payment instructions on the booking detail screen.",
      ],
      actions: ["Inspect check-in codes and court numbers", "Monitor booking status and payment status separately", "Upload payment proof or cancel eligible bookings"],
      tip: "Booking Status (Confirmed/Pending) and Payment Status (Paid/Unpaid) are displayed separately so you always know if a balance is due at the counter.",
    },
    "Open Play Sessions": {
      purpose: "Join drop-in pickleball games hosted by venues and community clubs near you.",
      where: navHint('Click "Open play" in the left sidebar (/open-play).', 'Tap "Open play" in the bottom navigation dock (/open-play).'),
      steps: [
        "Browse upcoming open play sessions and check the skill level, time, venue, and entry fee.",
        `${tap} a session that fits your schedule to view the participant roster and host notes.`,
        `${tap} "Register" (or "Join waitlist" if full) to reserve your spot.`,
      ],
      actions: ["Browse drop-in sessions by date and skill level", "Register or join a waitlist", "View check-in and payment instructions"],
      tip: "Arrive 10 minutes early so the organizer or front desk can check you into the court rotation queue.",
    },
    "Community Clubs": {
      purpose: "Discover local pickleball communities, view club schedules, and manage your club memberships.",
      where: navHint('Click "Clubs" in the left sidebar (/clubs).', 'Tap "Clubs" in the bottom navigation dock (/clubs).'),
      steps: [
        "Browse public pickleball clubs in your area or check the clubs you have already joined.",
        `${tap} a club card to inspect its description, member count, hosted open play sessions, and membership plans.`,
        `${tap} "Join club" to submit a membership request or join immediately if open.`,
      ],
      actions: ["Explore public pickleball clubs", "View club-hosted sessions and leaderboards", "Join clubs and track membership status"],
      tip: "Joining a local club makes it easy to see all of their recurring weekly open play sessions in one place.",
    },
    "Match History & Live Scoring": {
      purpose: "Review your singles and doubles match history, verify opponent scores, and log new games.",
      where: navHint('Click "Matches" in the left sidebar (/matches).', 'Open Matches from your Player dashboard or navigation menu (/matches).'),
      steps: [
        "Review your list of recent singles and doubles matches along with final scores and verification status.",
        `${tap} "Log match" (or new match button) to record a new game, select players, and enter game scores.`,
        "Confirm pending match results submitted by other players so ratings stay accurate.",
      ],
      actions: ["Inspect complete match history", "Log singles or doubles games", "Verify opponent-submitted match scores"],
      tip: "Verified matches count toward your regional ELO rating on the Rankings leaderboard.",
    },
    "Regional Leaderboards": {
      purpose: "See how your pickleball rating compares across your barangay, city, province, country, and clubs.",
      where: navHint('Click "Rankings" in the left sidebar (/rankings).', 'Open Rankings from your Player menu (/rankings).'),
      steps: [
        "Choose Singles or Doubles at the top of the leaderboard.",
        "Select a geographic filter (Barangay, City, Province, Country, Global) to narrow the rankings.",
        "Scroll the standings to view player ratings, matches played, and win rates.",
      ],
      actions: ["Filter leaderboards by format and region", "Track your rank progression", "Compare club standings"],
      tip: "Set your home location in Profile so CourtFlex places you on your local city and barangay leaderboards.",
    },
    "Player Tournaments": {
      purpose: "Browse upcoming pickleball tournaments, check divisions, register to compete, and follow brackets.",
      where: navHint('Click "Tournaments" in the left sidebar (/tournaments).', 'Open Tournaments from your Player menu (/tournaments).'),
      steps: [
        "Explore open and upcoming tournaments listed with dates and host venues.",
        `${tap} a tournament to inspect available divisions (e.g., Men's Doubles, Mixed Doubles, Skill Tiers) and entry fees.`,
        `${tap} "Register" on an open division and follow payment confirmation prompts if required.`,
      ],
      actions: ["Discover local and regional tournaments", "Register for singles or doubles divisions", "Follow live brackets and placement results"],
      tip: "Check your My Tournaments / Registrations view before event day for court assignments and start times.",
    },
    "Player Profile & Sign Out": {
      purpose: "Manage your player identity, skill level, home location, account password, and sign-out controls.",
      where: navHint('Click your Profile card at the bottom of the left sidebar (/me).', 'Tap your Profile (Me) icon in the top-right header (/me).'),
      steps: [
        "Review your player profile card, rating summary, and personal details.",
        `${tap} Edit Profile to update your display name, bio, skill level, or home location.`,
        'When finished on a shared device, tap "Sign out" to end your session safely.',
      ],
      actions: ["Update display name, bio, and home location", "Review personal match statistics", "Change password and sign out securely"],
      caution: "Always tap Sign out when using a shared kiosk or friend's phone.",
    },

    // ── OWNER PORTAL ──────────────────────────────────────────────────────
    "Owner Venue Picker": {
      purpose: "If you own or manage multiple pickleball venues, choose which facility workspace to open.",
      where: "Shown automatically after login at /owner/venues when you manage more than one venue.",
      steps: [
        "Review the list of venues associated with your Owner account.",
        `${tap} the venue card you want to operate to open its Today's Court Board.`,
      ],
      actions: ["Switch between multiple facilities", "Verify venue status badges"],
      tip: "Owners with a single venue skip this screen and land directly on Today's Court Board.",
    },
    "Today's Court Board": {
      purpose: "Your live operational nerve center—see which courts are occupied right now, upcoming arrivals, walk-in creation, and today's collected revenue.",
      where: navHint('Click "Today" in the left sidebar (/owner/v/<slug>).', 'Tap "Today" in the bottom navigation dock (/owner/v/<slug>).'),
      steps: [
        "Scan the live Court Board to see active games, upcoming reservations, and open courts right now.",
        `${tap} "New walk-in" whenever a player arrives at the counter without an advance reservation.`,
        "Check the daily KPI summary strip for total bookings and payments collected today.",
      ],
      actions: ["Monitor real-time court occupancy", "Create instant walk-in bookings", "Track today's check-ins and revenue totals"],
      tip: "Keep Today's Court Board open at your front desk during peak evening hours for instant visibility.",
    },
    "Venue Bookings & Walk-ins": {
      purpose: "Manage the complete facility schedule—filter reservations, book walk-ins, verify e-wallet receipts, record on-site payments, or cancel bookings.",
      where: navHint('Click "Bookings" in the left sidebar (/owner/v/<slug>/bookings).', 'Tap "Bookings" in the bottom navigation dock (/owner/v/<slug>/bookings).'),
      steps: [
        "Filter bookings by date, status, or search by customer name or booking reference code.",
        `${tap} any booking row to inspect details, mark a player checked in, record cash/e-wallet payment, or issue a refund/adjustment.`,
        `${tap} "New walk-in" to reserve an open court for counter customers.`,
      ],
      actions: ["Search and filter facility bookings", "Create walk-in reservations", "Record or adjust on-site payments", "Cancel bookings and free up court slots"],
      tip: "Use the booking reference code search when a player shows their confirmation screen at the counter.",
    },
    "Court Management": {
      purpose: "Add, organize, and maintain your facility's pickleball courts, indoor/outdoor labels, photos, and maintenance closures.",
      where: navHint('Click "Courts" in the left sidebar (/owner/v/<slug>/courts).', 'Tap "Courts" in the bottom navigation dock (/owner/v/<slug>/courts).'),
      steps: [
        "Review all configured courts and their active/maintenance statuses.",
        `${tap} "Add court" to register a new playing surface (subject to your subscription plan limit).`,
        `${tap} any court card to configure its weekly operating hours, maintenance closures, and hourly pricing rules.`,
      ],
      actions: ["Add or edit facility courts", "Toggle court availability / maintenance status", "Open individual court schedule and pricing settings"],
      tip: "Mark a court under maintenance immediately during repairs so online players cannot book it.",
    },
    "Court Operating Hours & Pricing Rules": {
      purpose: "Define exact weekly opening/closing hours and custom peak/off-peak hourly rates for an individual court.",
      where: `${tap} any court inside the Courts list (/owner/v/<slug>/courts/<court-id>).`,
      steps: [
        "Set the daily opening and closing hours for Monday through Sunday.",
        "Add or adjust hourly price rules—for example, lower daytime off-peak rates and higher evening/weekend peak rates.",
        "Save your changes; CourtFlex immediately recalculates live booking totals on the server using your updated rules.",
      ],
      actions: ["Configure weekly operating hours", "Set peak, off-peak, and weekend hourly rates", "Add temporary court closures"],
      tip: "All booking totals are calculated securely on the server—players always see your exact published rates.",
    },
    "Venue Open Play Management": {
      purpose: "Create and run venue-hosted drop-in open play sessions, manage player approvals, check-ins, and court rotation queues.",
      where: navHint('Click "Open play" in the left sidebar (/owner/v/<slug>/open-play).', 'Tap "Open play" in the bottom navigation dock (/owner/v/<slug>/open-play).'),
      steps: [
        "View your upcoming and active venue open play sessions.",
        `${tap} "New session" to schedule a drop-in session with date, courts, skill level, player cap, and entry fee.`,
        `${tap} an active session to approve players, check in arrivals, and record session fee payments.`,
      ],
      actions: ["Schedule recurring or one-off open play", "Approve registrants and manage waitlists", "Check in players and collect entry fees"],
      tip: "Open play is one of the best ways to fill off-peak court hours and build a loyal venue community.",
    },
    "Payments & Daily Revenue Ledger": {
      purpose: "Review all facility revenue broken down by payment method (cash, GCash, Maya, bank), collected totals, and outstanding balances.",
      where: navHint('Click "Payments" in the left sidebar (/owner/v/<slug>/payments).', 'Tap "More" in the bottom navigation dock, then tap "Payments" (/owner/v/<slug>/payments).'),
      steps: [
        "Select a date range or view today's live financial summary.",
        "Review totals collected per payment channel and verify pending or partially paid bookings.",
        "Audit individual payment transactions for end-of-day cash drawer reconciliation.",
      ],
      actions: ["Track daily and periodic revenue totals", "Break down collections by payment method", "Spot unpaid balances before players leave"],
      tip: "Reconcile this ledger at closing time each night against your front-desk cash box and e-wallet transfers.",
    },
    "Staff & Role Assignments": {
      purpose: "Invite team members and assign role-based permissions (Manager vs. Front Desk) so staff only access the tools they need.",
      where: navHint('Click "Staff" in the left sidebar (/owner/v/<slug>/staff).', 'Tap "More" in the bottom navigation dock, then tap "Staff" (/owner/v/<slug>/staff).'),
      steps: [
        "Review your current venue team list and each person's assigned role.",
        `${tap} "Invite staff" (or add member), enter their email, and choose their role (e.g., Front Desk or Manager).`,
        "Update or revoke access immediately whenever a staff member changes roles or leaves.",
      ],
      actions: ["Invite new venue staff", "Assign Front Desk or Manager roles", "Revoke staff access instantly"],
      tip: "Assign Front Desk to counter attendants so they can book walk-ins and collect payments without modifying court pricing or billing.",
    },
    "Venue Storefront Settings": {
      purpose: "Keep your public venue profile accurate—facility name, description, address, map pin, amenities, social links, and accepted payment methods.",
      where: navHint('Click "Settings" in the left sidebar (/owner/v/<slug>/settings).', 'Tap "More" in the bottom navigation dock, then tap "Settings" (/owner/v/<slug>/settings).'),
      steps: [
        "Update your venue's public name, bio, contact phone, and full address.",
        "Toggle available amenities (lights, parking, restrooms, paddle rental, etc.) so players find you via filters.",
        "Configure your venue's accepted payment methods (e.g., GCash, Maya, Bank QR, Cash) and save your changes.",
      ],
      actions: ["Edit venue profile and map pin", "Manage amenities and storefront social links", "Configure venue payment receiving methods"],
      tip: "Complete amenities and clear payment instructions significantly increase completed player bookings.",
    },
    "Facility Plan & Billing": {
      purpose: "Monitor your active CourtFlex facility subscription tier, feature entitlements, billing cycle, and invoice payment history.",
      where: navHint('Click "Plan & billing" in the left sidebar (/owner/v/<slug>/subscription).', 'Tap "More" in the bottom navigation dock, then tap "Plan & billing" (/owner/v/<slug>/subscription).'),
      steps: [
        "Check your current subscription plan, active status, and court/staff entitlements.",
        "Review past invoices or submit payment proof for any pending renewal invoice.",
        "Compare available tiers if you need to upgrade for additional courts or advanced features.",
      ],
      actions: ["Inspect active plan and limits", "View billing history and invoices", "Upgrade or renew your venue subscription"],
      tip: "Keep your subscription active ahead of renewal dates so public court booking remains uninterrupted.",
    },

    // ── STAFF PORTAL ──────────────────────────────────────────────────────
    "Staff Venue Picker": {
      purpose: "Select which assigned pickleball facility you are staffing today.",
      where: "Shown at /staff/venues if your staff account is assigned to multiple facilities.",
      steps: [
        "Locate the venue where your shift is scheduled.",
        `${tap} the venue card to open your Front Desk dashboard.`,
      ],
      actions: ["Choose your active shift venue"],
      tip: "Staff assigned to a single venue go straight to Today's Court Board after signing in.",
    },
    "Front Desk Today View": {
      purpose: "Your role-scoped daily court board showing live games, upcoming arrivals, and quick walk-in actions—without clutter from owner-only settings.",
      where: navHint('Click "Today" in the left sidebar (/staff/v/<slug>).', 'Tap "Today" in the bottom navigation dock (/staff/v/<slug>).'),
      steps: [
        "Verify the left/bottom navigation shows only your authorized Front Desk tools (Today, Bookings, Open play, Matches, Tournaments, Profile).",
        "Monitor which courts are currently occupied and which reservations are arriving next.",
        `${tap} "New walk-in" when walk-in players arrive at the front desk.`,
      ],
      actions: ["Monitor live court occupancy", "Book walk-in customers quickly", "Verify arriving players"],
      tip: "Owner-only pages (Court Pricing, Staff Management, Venue Settings, Billing) are automatically protected by RBAC.",
    },
    "Front Desk Bookings & Walk-ins": {
      purpose: "Handle all daily counter reservations: search bookings, check players in, book walk-ins, and record on-site cash or digital payments.",
      where: navHint('Click "Bookings" in the left sidebar (/staff/v/<slug>/bookings).', 'Tap "Bookings" in the bottom navigation dock (/staff/v/<slug>/bookings).'),
      steps: [
        "Search by player name or booking reference code when guests arrive.",
        `${tap} the booking to confirm arrival (check-in) and record on-site payment if a balance is due.`,
        `${tap} "New walk-in" to assign an open court slot to walk-in players immediately.`,
      ],
      actions: ["Search arriving bookings by reference code", "Check players in and record on-site payments", "Create walk-in court bookings", "Cancel no-show reservations"],
      caution: "Front Desk staff cannot edit refunds/adjustments or change court pricing—escalate billing adjustments to your Venue Owner or Manager.",
    },
    "Open Play Check-in Desk": {
      purpose: "Run smooth drop-in sessions at the counter—approve requests, check players in, and track paid participants.",
      where: navHint('Click "Open play" in the left sidebar (/staff/v/<slug>/open-play).', 'Tap "Open play" in the bottom navigation dock (/staff/v/<slug>/open-play).'),
      steps: [
        "Open today's active Open Play session from the list.",
        "Approve pending player sign-ups and tap Check-in as players arrive at the desk.",
        "Record on-site entry fee payments so the session roster stays accurate.",
      ],
      actions: ["Approve drop-in players", "Check in arriving participants", "Track session fee payments"],
      tip: "Checking players in promptly keeps court rotation queues fair and moving.",
    },
    "Venue Match Scoring": {
      purpose: "Assist players by viewing active venue matchups and recording accurate singles or doubles game scores.",
      where: navHint('Click "Matches" in the left sidebar (/staff/v/<slug>/matches).', 'Tap "Matches" in the bottom navigation dock (/staff/v/<slug>/matches).'),
      steps: [
        "Locate the active court matchup from the Matches list.",
        `${tap} the match to enter or verify game scores.`,
        "Submit the finalized score so player records and tournament brackets update immediately.",
      ],
      actions: ["Inspect active venue matches", "Record and finalize game scores"],
      tip: "Double-check side-out / win-by-2 final scores with both teams before finalizing.",
    },
    "Venue Tournament Schedules": {
      purpose: "Monitor ongoing facility tournaments so Front Desk staff can direct players to the right courts and match times.",
      where: navHint('Click "Tournaments" in the left sidebar (/staff/v/<slug>/tournaments).', 'Tap "More" in the bottom navigation dock, then tap "Tournaments" (/staff/v/<slug>/tournaments).'),
      steps: [
        "Open any active tournament hosted at your venue.",
        "Check court assignments, division schedules, and upcoming bracket matchups to guide arriving players.",
      ],
      actions: ["View active tournament schedules", "Check court assignments for players"],
      tip: "Keep this screen handy on tournament days to answer player questions at the counter.",
    },
    "Staff Profile & Shift Sign-Out": {
      purpose: "Review your staff account details and securely sign out at the end of your shift.",
      where: navHint('Click "Profile" in the left sidebar (/staff/profile).', 'Tap "More" in the bottom navigation dock, then tap "Profile" (/staff/profile).'),
      steps: [
        "Confirm your name, email, and assigned venue role.",
        'At the end of your shift, tap "Sign out" and verify you are returned to the login/public page.',
      ],
      actions: ["Review staff account information", "Update password", "Sign out safely after every shift"],
      caution: "Always sign out before leaving a shared front-desk device so the next staff member signs in under their own audit identity.",
    },

    // ── ORGANIZER PORTAL ──────────────────────────────────────────────────
    "Organizer Dashboard": {
      purpose: "Your event hub summarizing your community clubs, upcoming open play sessions, active tournaments, and recent collections.",
      where: navHint('Click "Dashboard" in the left sidebar (/organizer).', 'Tap "Dashboard" in the bottom navigation dock (/organizer).'),
      steps: [
        "Review your top KPI tiles for clubs, upcoming sessions, and active tournaments.",
        "Use quick links to jump directly into hosting a new open play session or creating a tournament.",
      ],
      actions: ["Monitor club and event activity at a glance", "Launch new sessions or tournaments"],
      tip: "Check your Organizer Dashboard before event days to confirm participant counts and pending approvals.",
    },
    "Organizer Open Play Management": {
      purpose: "Manage all drop-in sessions you host across venues—inspect sign-ups, check in players, or publish a new session.",
      where: navHint('Click "Open Play" in the left sidebar (/organizer/open-play).', 'Tap "Open Play" in the bottom navigation dock (/organizer/open-play).'),
      steps: [
        "Review your upcoming and past open play sessions.",
        `${tap} an existing session to manage participants, waitlists, and check-ins.`,
        `${tap} "Host session" / "New session" to publish a brand-new drop-in event.`,
      ],
      actions: ["View all hosted open play sessions", "Manage participant rosters and check-ins", "Start the Host New Session flow"],
      tip: "Publish sessions at least 48 hours ahead so players in your club receive plenty of notice.",
    },
    "Host New Open Play Session": {
      purpose: "Configure and publish a new drop-in pickleball session with venue, court times, skill range, player cap, and entry fee.",
      where: `${tap} "Host session" / "New session" inside Organizer Open Play.`,
      steps: [
        "Select your community club and choose the host venue and court(s).",
        "Set the session date, start/end time, skill level range, and maximum player capacity.",
        "Enter the per-player entry fee and accepted payment instructions, then publish the session.",
      ],
      actions: ["Pick club, venue, and court schedule", "Set player capacity and skill brackets", "Configure entry fee and publish live"],
      tip: "Enable waitlists on popular evening sessions so latecomers automatically fill cancellations.",
    },
    "Organizer Tournaments": {
      purpose: "Create, configure, and run pickleball tournaments—divisions, registrations, bracket generation, and match scoring.",
      where: navHint('Click "Tournaments" in the left sidebar (/organizer/tournaments).', 'Tap "Tournaments" in the bottom navigation dock (/organizer/tournaments).'),
      steps: [
        "Review your draft, open-registration, live, and completed tournaments.",
        `${tap} a tournament to manage divisions, approve team registrations, generate brackets, and enter match results.`,
        `${tap} "New tournament" to create a new competition.`,
      ],
      actions: ["Manage tournament lifecycle from draft to completion", "Approve teams and verify registration receipts", "Generate brackets and record results"],
      tip: "Verify all registration payment proofs before locking the draw and generating brackets.",
    },
    "Create Tournament Form": {
      purpose: "Set up a new pickleball tournament with title, schedule, venue, registration window, and competitive divisions.",
      where: `${tap} "New tournament" inside Organizer Tournaments.`,
      steps: [
        "Enter the tournament title, description, host venue, and event dates.",
        "Configure registration open/close dates and entry fee payment instructions.",
        "Save the tournament, then add divisions (e.g., Men's Doubles 3.5, Mixed Doubles Open) before publishing.",
      ],
      actions: ["Define tournament metadata and schedule", "Configure divisions and registration rules", "Save as draft or publish to players"],
      tip: "Save as a draft first so you can review every division and fee before opening public registration.",
    },
    "Community Clubs & Roster": {
      purpose: "Oversee your pickleball communities, approve new member requests, configure membership plans, or launch a new club.",
      where: navHint('Click "Clubs" in the left sidebar (/organizer/clubs).', 'Tap "Clubs" in the bottom navigation dock (/organizer/clubs).'),
      steps: [
        "Review each community club you manage along with member counts.",
        `${tap} a club to approve pending member requests, manage roles, or update membership plans.`,
        `${tap} "New club" if you are starting an additional pickleball community.`,
      ],
      actions: ["Manage club profiles and rosters", "Approve or remove club members", "Create and manage membership tiers"],
      tip: "Keeping your club roster up to date ensures members see your private and club-priority open play sessions.",
    },
    "Organizer Payments & Collections": {
      purpose: "Track entry fee collections across your open play sessions, tournaments, and club memberships.",
      where: navHint('Click "Payments" in the left sidebar (/organizer/payments).', 'Tap "Payments" in the bottom navigation dock (/organizer/payments).'),
      steps: [
        "Review collected totals and pending payment confirmations across your events.",
        "Verify uploaded player payment receipts and mark confirmed payments cleanly.",
      ],
      actions: ["Track event fee revenue", "Verify player payment proofs", "Reconcile session and tournament collections"],
      tip: "Configure your organizer e-wallet/bank receiving details so players know exactly where to send entry fees.",
    },
    "Organizer Profile & Sign Out": {
      purpose: "Maintain your organizer account profile and sign out securely.",
      where: navHint('Click "Profile" in the left sidebar (/organizer/profile).', 'Tap the Profile icon in the top-right header (/organizer/profile).'),
      steps: [
        "Review and update your organizer display name, contact details, or password.",
        `${tap} "Sign out" when finishing your session on a shared device.`,
      ],
      actions: ["Update organizer profile settings", "Sign out securely"],
      tip: "Keep your contact email verified so you receive instant notifications for tournament registrations.",
    },

    // ── SUPER ADMIN PORTAL ────────────────────────────────────────────────
    "Admin Platform Dashboard": {
      purpose: "Platform-wide executive overview showing active venues, registered players, pending organizer applications, and subscription revenue.",
      where: navHint('Click "Dashboard" in the left sidebar (/admin/).', 'Tap "Dashboard" in the bottom navigation dock (/admin/).'),
      steps: [
        "Inspect top-level platform KPIs (venues, users, bookings, and subscription health).",
        "Watch for alert badges (such as pending Organizer applications or unverified Subscription payments) that need admin review.",
      ],
      actions: ["Monitor platform health and growth metrics", "Spot pending approval queues immediately"],
      tip: "Start every admin review session here to prioritize pending organizer applications and invoice proofs.",
    },
    "Platform Venues Oversight": {
      purpose: "Monitor every registered pickleball facility (tenant) on CourtFlex, inspect plan statuses, and open individual tenant controls.",
      where: navHint('Click "Venues" in the left sidebar (/admin/venues).', 'Tap "Venues" in the bottom navigation dock (/admin/venues).'),
      steps: [
        "Search or filter venues by name, location, or subscription status.",
        `${tap} any venue row to inspect its tenant detail page, courts, staff, and billing state.`,
      ],
      actions: ["Search all platform venues", "Check active vs. trial/suspended tenant states", "Open detailed venue tenant management"],
      tip: "Use this view to verify newly onboarded facilities before featuring them in platform announcements.",
    },
    "Venue Tenant Detail": {
      purpose: "Inspect a single facility's courts, owner/staff roster, subscription status, and administrative controls.",
      where: `${tap} any venue inside Admin Venues (/admin/venues/<id>).`,
      steps: [
        "Review the tenant's business profile, active subscription tier, and court count.",
        "Inspect assigned owners/staff and recent operational metrics in read-only mode before making any administrative changes.",
      ],
      actions: ["Inspect tenant configuration and plan", "Audit facility status and compliance"],
      caution: "Coordinate with the venue owner before suspending or modifying an active production tenant.",
    },
    "Community Clubs Administration": {
      purpose: "Oversee all player community clubs across CourtFlex, including member counts and public visibility.",
      where: navHint('Click "Clubs" in the left sidebar (/admin/clubs).', 'Tap "More" in the bottom navigation dock, then tap "Clubs" (/admin/clubs).'),
      steps: [
        "Browse or search community clubs across the platform.",
        "Inspect club owners, member totals, and active open play schedules.",
      ],
      actions: ["Audit community clubs", "Review club membership counts and activity"],
      tip: "Use this view alongside Organizers to verify active community leadership.",
    },
    "Platform User Management": {
      purpose: "Search and review every Player, Owner, Staff, and Organizer account on CourtFlex.",
      where: navHint('Click "Users" in the left sidebar (/admin/users).', 'Tap "Users" in the bottom navigation dock (/admin/users).'),
      steps: [
        "Search accounts by name or email address, or filter by account status.",
        `${tap} a user row to inspect roles, verification status, and account history.`,
      ],
      actions: ["Search platform users", "Inspect role assignments and verification status", "Suspend/reactivate accounts or trigger password resets when authorized"],
      caution: "Always record a clear reason when suspending an account—every action is logged in the Security Audit Log.",
    },
    "Organizer Application Approvals": {
      purpose: "Review incoming applications from community leaders requesting Organizer access to host sessions and tournaments.",
      where: navHint('Click "Organizers" in the left sidebar (/admin/organizers).', 'Tap "More" in the bottom navigation dock, then tap "Organizers" (/admin/organizers).'),
      steps: [
        "Filter by Pending applications to see waiting requests.",
        "Inspect each applicant's profile, community background, and submitted details.",
        "Approve qualified organizers (which immediately unlocks their /organizer portal) or decline with feedback.",
      ],
      actions: ["Review pending organizer applications", "Approve or reject organizer requests"],
      tip: "The sidebar badge shows how many organizer applications are currently waiting for review.",
    },
    "Platform Billing & Plans": {
      purpose: "Manage CourtFlex subscription tiers, pricing intervals, and feature entitlements for facilities, organizers, and players.",
      where: navHint('Click "Billing" in the left sidebar (/admin/billing).', 'Tap "More" in the bottom navigation dock, then tap "Billing" (/admin/billing).'),
      steps: [
        "Review all active subscription plans, pricing, and entitlement limits.",
        "Inspect active subscriber counts and billing health across the platform.",
      ],
      actions: ["Manage subscription tiers and pricing", "Review platform billing metrics"],
      caution: "Review active subscriber impact carefully before altering limits on an existing plan.",
    },
    "Subscription Invoice Verification": {
      purpose: "Inspect payment proofs submitted by venues or organizers for manual/e-wallet subscription invoices.",
      where: navHint('Click "Subscription payments" in the left sidebar (/admin/billing?tab=payments).', 'Tap "More" in the bottom navigation dock, then tap "Subscription payments".'),
      steps: [
        "Open the pending invoice proofs queue.",
        "Compare the uploaded receipt image and reference number against your receiving channel records.",
        "Approve verified payments to activate or renew the tenant's subscription immediately.",
      ],
      actions: ["Inspect uploaded payment receipts", "Approve or reject pending subscription invoices"],
      tip: "Verify the exact transfer amount and reference ID in your bank/e-wallet app before marking an invoice paid.",
    },
    "Platform Payment Channels": {
      purpose: "Configure the platform's official receiving channels (GCash, Maya, Bank accounts, QRPH) shown to subscribing venues.",
      where: navHint('Click "Payment channels" in the left sidebar (/admin/payment-channels).', 'Tap "More" in the bottom navigation dock, then tap "Payment channels".'),
      steps: [
        "Review active e-wallet, bank, and QRPH receiving methods.",
        "Verify account names, numbers, and QR codes displayed on subscription checkout screens.",
      ],
      actions: ["Inspect active platform receiving channels", "Enable, disable, or update channel details"],
      caution: "Double-check account numbers and QR images before saving—venues send subscription payments directly to these channels.",
    },
    "Competition Governance": {
      purpose: "Oversee platform-wide tournaments, match activity, and ELO leaderboard integrity.",
      where: navHint('Click "Competition" in the left sidebar (/admin/competition).', 'Tap "More" in the bottom navigation dock, then tap "Competition".'),
      steps: [
        "Review active platform tournaments and recent match disputes or rating adjustments.",
        "Audit leaderboard integrity across regional scopes.",
      ],
      actions: ["Monitor tournaments and matches platform-wide", "Oversee ELO rating integrity"],
      tip: "Use this section to resolve disputed tournament scores or rating anomalies.",
    },
    "Advertisements Management": {
      purpose: "Manage promotional banners, sponsor placements, and active campaign schedules displayed to players.",
      where: navHint('Click "Advertisements" in the left sidebar (/admin/advertisements).', 'Tap "More" in the bottom navigation dock, then tap "Advertisements".'),
      steps: [
        "Inspect currently active, scheduled, and expired promotional banners.",
        "Check banner artwork, call-to-action links, sort order, and start/end dates.",
      ],
      actions: ["Create or schedule promotional banners", "Toggle active status and sort order"],
      tip: "Preview banner links and dates before activating a campaign so players never hit expired promotions.",
    },
    "System Announcements": {
      purpose: "Publish platform-wide notices (maintenance windows, new feature releases, policy updates) visible across portals.",
      where: navHint('Click "Announcements" in the left sidebar (/admin/announcements).', 'Tap "More" in the bottom navigation dock, then tap "Announcements".'),
      steps: [
        "Review currently active announcements and their target audiences.",
        "Compose a clear title, message, and schedule window whenever you need to notify users.",
      ],
      actions: ["Broadcast maintenance or feature notices", "Schedule and expire system banners"],
      tip: "Post maintenance announcements at least 24 hours in advance so venues can plan around downtime.",
    },
    "Database Backups & Schedules": {
      purpose: "Inspect automated daily, weekly, and monthly database backup schedules and review backup history.",
      where: navHint('Click "Backups" in the left sidebar (/admin/backups).', 'Tap "More" in the bottom navigation dock, then tap "Backups".'),
      steps: [
        "Verify that recent scheduled backups completed with a healthy status.",
        "Check backup retention schedules (daily/weekly/monthly) and storage health.",
      ],
      actions: ["Monitor automated backup jobs", "Inspect backup history and audit logs"],
      caution: "Never trigger a Database Restore on production without an active maintenance window and a fresh pre-restore snapshot.",
    },
    "Security Audit Log": {
      purpose: "Review the immutable chronological trail of administrative actions for security and compliance.",
      where: navHint('Click "Audit log" in the left sidebar (/admin/audit).', 'Tap "More" in the bottom navigation dock, then tap "Audit log".'),
      steps: [
        "Browse recent administrative events showing actor, action type, target resource, and timestamp.",
        "Filter by event type or actor when investigating configuration changes.",
      ],
      actions: ["Audit administrative actions", "Verify security compliance and change history"],
      tip: "Review the Audit Log regularly to confirm all sensitive changes were authorized.",
    },
    "Platform & SMTP Settings": {
      purpose: "Configure system-wide preferences, official platform details, email verification policies, and SMTP mail delivery.",
      where: navHint('Click "Settings" in the left sidebar (/admin/settings).', 'Tap "More" in the bottom navigation dock, then tap "Settings".'),
      steps: [
        "Inspect platform identity fields, email verification toggles, and SMTP host/port settings.",
        "Test email delivery after any SMTP update to ensure verification codes and booking receipts arrive reliably.",
      ],
      actions: ["Manage platform identity and policies", "Configure SMTP email delivery"],
      caution: "Incorrect SMTP settings will interrupt email verification codes and booking notifications—always test after editing.",
    },
  };

  return (
    guides[feature] || {
      purpose: `Access and manage ${feature} on CourtFlex.`,
      where: `Navigate to ${route}.`,
      steps: [
        `Open ${route} from your portal navigation menu.`,
        "Review the primary workspace summary and available actions.",
        "Complete your task and confirm the updated status message.",
      ],
      actions: ["Inspect live screen data", "Perform role-authorized actions"],
      tip: "Use the navigation menu to switch smoothly between sections.",
    }
  );
}
