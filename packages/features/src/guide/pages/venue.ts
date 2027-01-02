import { films } from "../films";
import type { GuideSet } from "../types";
import {
  changePassword,
  eventSheets,
  feed,
  feedPost,
  feedback,
  match,
  newMatch,
  notifications,
  paymentMethod,
  step,
  tournament,
  tournamentList,
  tournamentWizard,
  umpire,
} from "./shared";

/** The owner and staff portals. Most steps for owners only point at things staff don't see. */
const today = [
  step("@title", "Today", "What's happening at your venue right now. Keep this open at the desk."),
  step(
    "New walk-in",
    "New walk-in",
    "Someone at the counter who wants to play. Pick the court and time, then take the payment.",
  ),
  step("Open calendar", "Calendar", "Every court and hour of the day."),
  step(
    "offline",
    "Prepare for offline use",
    "Saves today on this device, so you can keep working when the internet drops. Do it while you're online.",
  ),
  step(
    "Courts right now",
    "Courts right now",
    "Who's on court this minute. A free court has a button to book it.",
  ),
  step(
    "Receipts to check",
    "Receipts to check",
    "Players who paid by e-wallet. Compare the receipt with your account, then approve it or turn it down.",
  ),
  step("Court board", "Court board", "The whole day on one line per court. The line shows the time now."),
  step("Up next", "Up next", "The next games. Take a payment from here when they arrive."),
  step("Open play today", "Open play today", "Sessions that use your courts today."),
  step("Collected today", "Collected today", "What the desk took so far."),
  step("Venue", "The menu", "Every part of your venue. On a phone, More has the rest."),
];

const bookings = [
  step("@title", "Bookings", "The calendar of all your courts."),
  step("Search booking code*", "Find a booking", "Type the player's booking code.", {
    example: "BK-7K2M9QXA",
  }),
  step("Scan QR code", "Scan the code", "Use the camera to read the code on the player's phone."),
  step(["Previous day", "Go to date", "Next day"], "Day", "Go one day back or on, or pick a date."),
  step(
    "Court board",
    "The board",
    "Each row is a time and each column a court. Tap an empty place for a walk-in, or a booking to open it.",
  ),
  step(
    "Legend",
    "What the colors mean",
    "If a booking is paid, partly paid or unpaid, and when a court is closed.",
  ),
  step("New walk-in", "New walk-in", "Book for someone at the counter."),
];

const matches = [
  step("@title", "Matches", "Games scored on your courts. Open play games are scored in their own session."),
  step("New match on a court", "New match", "Set the players and rules, then keep the score live."),
  step("Search venue matches", "Search", "Type a player's name or a court."),
  step("Filter matches by status", "Filter", "Awaiting means the players still have to confirm the score."),
];

const payments = [
  step(
    "@title",
    "Payments",
    "Money recorded at your venue, after refunds. Fees of outside organizers go to them, so they aren't here.",
  ),
  step(["Today", "7 days", "30 days"], "Period", "The days you want to see."),
  step("Revenue", "Total", "What came in, by type and by payment method."),
  step(["Show*", "Sort*"], "Filter and sort", "Only court bookings or open play, or the largest first."),
  step("Payments", "Every payment", "Who paid, for what, how, and who recorded it."),
];

const courts = [
  step("@title", "Courts", "What players can book."),
  step("Add court", "Add a court", "Your plan says how many you can have."),
  step("Open *", "Open a court", "Change its details, photos, opening hours and prices."),
  step("Closures", "Closures", "Times when a court can't be booked."),
  step("Add closure", "Close a court", "For a holiday, a repair or bad weather."),
];

const court = [
  step("@title", "Court settings", "Everything about this court. Each tab has its own Save button."),
  step("Details tab", "Details", "Name, type, surface and the normal price."),
  step("Name", "Name", "What players and staff call it.", { example: "Court 1" }),
  step("Code", "Code", "A short label for the calendar.", { example: "C1" }),
  step("Indoor or outdoor", "Indoor or outdoor", "Players filter on this."),
  step("Surface", "Surface", "What the floor is made of."),
  step("Base rate per hour", "Normal price", "Used when no other rate fits."),
  step("Status", "Status", "Only an active court can be booked."),
  step(["Photos*"], "Photos", "Good photos bring more bookings. The first one is the cover."),
  step(
    "Opening hours tab",
    "Opening hours",
    "When it can be booked, for each day of the week. Set Monday, then copy it to every day.",
  ),
  step(
    "Rates tab",
    "Rates",
    "Other prices for busy hours or some days. Bookings you have keep their price.",
    {
      example: "Every day from 5 PM to 10 PM, ₱700 per hour.",
    },
  ),
];

const staff = [
  step("@title", "Staff", "Everyone who works here. Each person signs in with their own account."),
  step("Create staff", "Create staff", "Makes an account they can use right away."),
  step("Manage *", "Manage someone", "Change their role or remove them from this venue."),
  step("What each role can do", "The roles", "What a manager, the front desk and a scorer can do."),
];

const settings = [
  step("@title", "Settings", "What players see about your venue, and the rules for bookings."),
  step("Venue profile", "Venue profile", "Your name, photos, contact and address, as shown in search."),
  step("One line about the venue", "One line", "On your card in the directory.", {
    example: "Four covered courts beside the city park",
  }),
  step("Take walk-in bookings*", "Walk-ins", "The front desk can book people who show up."),
  step(
    "Take bookings in the app*",
    "Bookings online",
    "Off: people still see your venue, but can't book it online.",
  ),
  step("Let people book without an account*", "Guests", "They confirm with a code we send to their email."),
  step(
    "Accept part payments*",
    "Part payments",
    "Staff can record less than the full amount, for example a deposit.",
  ),
  step(
    "Booking length step",
    "Booking length",
    "With 30 minutes, people can book 1 or 1.5 hours. With 1 hour, only whole hours.",
  ),
  step("Players can book up to", "How far ahead", "How many days before they can book."),
  step("Players can cancel a booking in the app up to", "Cancelling", "After this, they have to call you."),
  step("Cancellation policy", "Your cancellation policy", "Say what happens to the money after that time."),
  step("Payment notes", "Payment notes", "On every confirmation, for example where the desk is."),
  step("Venue rules", "Venue rules", "On your venue page."),
  step(
    "Players can host open play*",
    "Players can host",
    "They make a session and use your courts. Your prices and hours still count.",
  ),
  step(
    "Approve sessions before they're public*",
    "Approve first",
    "Their sessions wait for your yes before others can join.",
  ),
  step("Save settings", "Save", "Players see the changes right away."),
  step(
    "Payment methods",
    "Payment methods",
    "Your GCash, Maya or bank account. Without one, players can't pay in the app.",
  ),
  step("Add payment method", "Add one", "Fill in the account, and upload your QR if you have it."),
  ...paymentMethod,
];

const subscription = [
  step("@title", "Plan & billing", "What this venue pays CourtFlex. Each venue has its own plan."),
  step(
    "What this plan includes",
    "What you have",
    "How many courts and staff, and the features of your plan.",
  ),
  step(
    "Choose a plan",
    "Choose a plan",
    "Compare them and pick one. It starts when CourtFlex confirms your payment.",
  ),
  step("Renew plan", "Renew", "Adds another month or year."),
  step("Invoices", "Invoices", "Your bills. Press Pay on an open one."),
];

const profile = [
  step("@title", "Your account", "Your own details, not the venue's."),
  step("Add photo", "Photo", "So your team knows who's who."),
  step(
    ["Full name", "Phone number", "Gender"],
    "Your details",
    "Your name shows on the bookings and payments you record.",
  ),
  step("Save changes", "Save", "Nothing changes until you press this."),
  step("Your access", "Your access", "What you can do at this venue."),
  step("Sign-in", "Sign-in", "Change your password here."),
  step("Where you work", "Your venues", "Go to another venue you work at."),
  step("Sign out", "Sign out", "Always do this on a shared computer."),
];

export const venue: GuideSet = {
  pages: [
    {
      path: "/venues",
      steps: [
        step(
          "@title",
          "Choose a venue",
          "Each has its own courts, staff and plan. You can change at any time from the top bar.",
        ),
        step("Sign out", "Sign out", "Always do this on a shared computer."),
      ],
    },
    { path: "/v/:clubSlug", steps: today },
    { path: "/v/:clubSlug/umpire", steps: umpire },
    { path: "/v/:clubSlug/feed", steps: feed },
    { path: "/v/:clubSlug/feed/:postId", steps: feedPost },
    { path: "/v/:clubSlug/bookings", video: films.walkIn, steps: bookings },
    { path: "/v/:clubSlug/bookings/:bookingId", steps: bookings },
    { path: "/v/:clubSlug/matches", steps: matches },
    { path: "/v/:clubSlug/matches/new", video: films.match, steps: newMatch },
    { path: "/v/:clubSlug/matches/:matchId", steps: match },
    { path: "/v/:clubSlug/open-play/:sessionId/matches/:matchId", steps: match },
    {
      path: "/v/:clubSlug/tournaments",
      steps: tournamentList("Tournaments at your venue. Open one for its entries, draw and scores."),
    },
    { path: "/v/:clubSlug/tournaments/new", video: films.tournament, steps: tournamentWizard },
    { path: "/v/:clubSlug/tournaments/:slug", steps: tournament },
    { path: "/v/:clubSlug/payments", video: films.payments, steps: payments },
    { path: "/v/:clubSlug/courts", video: films.courts, steps: courts },
    { path: "/v/:clubSlug/courts/:courtId", video: films.courts, steps: court },
    { path: "/v/:clubSlug/staff", video: films.staff, steps: staff },
    { path: "/v/:clubSlug/profile", steps: profile },
    { path: "/v/:clubSlug/feedback", steps: feedback },
    { path: "/v/:clubSlug/notifications", steps: notifications },
    { path: "/v/:clubSlug/settings", video: films.settings, steps: settings },
    { path: "/v/:clubSlug/subscription", steps: subscription },
  ],
  sheets: [
    {
      title: "New walk-in",
      video: films.walkIn,
      steps: [
        step(
          "@title",
          "New walk-in",
          "Book for someone at the counter. You take the payment after this, from the booking.",
        ),
        step(
          ["Date", "Length", "Court"],
          "Day, length and court",
          "Pick how long they play first. Then only times that fit are free.",
        ),
        step("Start time", "Start time", "Tap a free time."),
        step(
          "Booking for",
          "Who is it for?",
          "CourtFlex player when they have an account, so it shows in their bookings. Guest for anyone else.",
        ),
        step("Find player", "Find the player", "Type a name or phone number, then tap the right person."),
        step(
          ["Guest name", "Phone (optional)"],
          "Guest",
          "A name to call out, and a number in case something changes.",
        ),
        step("Notes (optional)", "Notes", "Only your team sees this.", { example: "Rents 2 paddles." }),
        step("Book*", "Book it", "The court is theirs. Open the booking to record the payment."),
      ],
    },
    {
      title: "Scan booking code",
      steps: [
        step(
          "@title",
          "Scan a code",
          "Point the camera at the code on the player's phone. The booking opens by itself. Allow the camera if your browser asks.",
        ),
      ],
    },
    {
      title: "Booking details",
      video: films.payments,
      steps: [
        step("@title", "One booking", "Who it's for, the court and the time."),
        step("Payment", "Payment", "The price, what you collected and what's still open."),
        step("Record payment", "Record a payment", "Write down money you received."),
        step(
          "Refund or correct",
          "Refund or correct",
          "For money you gave back, or a payment that was written down wrong.",
          { only: ["owner", "staff"] },
        ),
        step(["Phone", "Email"], "Contact", "Call or email the player."),
        step("Cancel booking", "Cancel", "Frees the court for someone else. You have to say why."),
        step("History", "History", "Who did what, and when."),
      ],
    },
    {
      title: "Record payment",
      video: films.payments,
      steps: [
        step(
          "@title",
          "Record a payment",
          "Make sure you have the money first. CourtFlex keeps the record, not the money.",
        ),
        step("Amount collected", "Amount", "What they gave you now."),
        step("How did they pay?", "How they paid", "Cash, or the e-wallet or card they used."),
        step(
          "Reference number (optional)",
          "Reference number",
          "From their receipt. It makes the end of the day easier.",
        ),
        step("Review payment", "Check it", "You see it once more before it's saved."),
      ],
    },
    {
      title: "Refund or correct",
      video: films.payments,
      steps: [
        step(
          "@title",
          "Refund or correct",
          "The first payment stays in the history, and this is added to it.",
        ),
        step(
          "What happened",
          "What happened",
          "Money returned: you gave it back. Recorded wrong: the money never came in like that.",
        ),
        step("Amount", "Amount", "All of it, or a part."),
        step("Reason", "Reason", "Kept in the payment history."),
        step("Review", "Check it", "You see it once more before it's saved."),
      ],
    },
    {
      title: "Cancel booking",
      steps: [
        step("@title", "Cancel this booking", "The court is free for others right after this."),
        step("Reason", "Reason", "Saved in the booking history."),
      ],
    },
    {
      title: "Add court",
      video: films.courts,
      steps: [
        step("@title", "Add a court", "It starts with the same opening hours as your other courts."),
        step("Name", "Name", "What players and staff call it.", { example: "Court 3" }),
        step("Code", "Code", "A short label for the calendar.", { example: "C3" }),
        step(["Indoor or outdoor", "Surface"], "Type", "Players filter on this."),
        step(
          "Base rate per hour",
          "Price per hour",
          "Used when no other rate fits. You can add rates for busy hours after saving.",
        ),
        step("Status", "Status", "Only an active court can be booked."),
      ],
    },
    {
      title: "Add closure",
      video: films.closures,
      steps: [
        step(
          "@title",
          "Close a court",
          "Nobody can book it in this time. First move or cancel the bookings you already have then.",
        ),
        step("Court", "Court", "The court to close. For more courts, add a closure for each."),
        step(["Date", "From", "Until"], "When", "The day and the hours."),
        step("Reason", "Reason", "Your team sees it on the calendar.", { example: "Repainting the lines" }),
      ],
    },
    {
      title: "Create staff",
      video: films.staff,
      steps: [
        step(
          "@title",
          "Create staff",
          "An account for someone who works at your venue. No invite is needed.",
        ),
        step(
          "Role",
          "What they do",
          "Manager, front desk or umpire / scorer. Each choice says what it allows. You can change it later.",
        ),
        step(["Full name", "Email"], "Who", "They sign in with this email."),
        step(
          "Password",
          "Password",
          "At least 8 characters, with a letter and a number. Give it to them yourself, and ask them to change it.",
        ),
        step("Create*", "Create", "They can sign in right away."),
      ],
    },
    {
      title: "Staff member",
      video: films.staff,
      steps: [
        step("@title", "One of your staff", "What they can do here."),
        step("Role", "Role", "Each choice says what it allows."),
        step("Save role", "Save", "It counts right away."),
        step(
          "Sign-in details",
          "Sign-in details",
          "Set a new email or password, for example when they forget it. Saving signs them out everywhere.",
        ),
        step("Remove from venue", "Remove", "They can't open this venue any more. What they recorded stays."),
      ],
    },
    { title: "Change password", steps: changePassword },
    {
      title: "Pay for a plan",
      steps: [
        step(
          "@title",
          "Pay for your plan",
          "You send the money yourself, then tell us the reference number.",
        ),
        step("Billing term", "How long", "A month or a year."),
        step(
          "How will you pay?",
          "How you pay",
          "Choose one, then send the exact amount to the account you see.",
        ),
        step("Reference number", "Reference number", "It's on your receipt. We use it to find your payment."),
      ],
    },
    ...eventSheets,
  ],
};
