import { films } from "../films";
import type { GuideSet } from "../types";
import { changePassword, step } from "./shared";

const reason = step("Reason", "Reason", "At least 10 characters. It stays in the audit log.");

const directory = (what: string, open: string) => [
  step("@title", what, open),
  step(`Search ${what.toLowerCase()}`, "Search", "Type part of a name or place."),
  step(
    ["Status", "Subscription", "Created"],
    "Filters",
    "Only the ones you want. Waiting ones need your decision.",
  ),
];

const decision = [
  step("At a glance", "At a glance", "The owner, how to reach them, and where it is."),
  step(
    "Decision",
    "Decision",
    "Approve, decline or suspend. You see what it does before you confirm, and they read your reason.",
  ),
  step("History", "History", "Who decided what, and why."),
];

const planPanel = [
  step("@title", "A plan", "What venues can choose from."),
  step(["Name", "Monthly price (₱)"], "Name and price", "A new price counts from each venue's next invoice."),
  step(
    ["Courts", "Staff"],
    "Limits",
    "Leave it empty for no limit. They count right away for venues on this plan.",
  ),
  step("Included", "Included", "The features venues get."),
  step("Offered to venues", "Offered", "Off: no new venue can pick it. The ones who have it keep it."),
  step(["Create plan", "Save plan"], "Save", "Owners see it on their Plan & billing page."),
];

const invoicePanel = [
  step("@title", "An invoice", "What this venue has to pay, and what they sent."),
  step(["Paid by", "Reference number"], "The payment", "Find this reference in your own account first."),
  step(
    ["Record payment", "Record*"],
    "Record it",
    "Only when you have the money. The plan starts right after.",
  ),
  step("Void this invoice", "Void", "For a bill sent by mistake. It stays on record."),
];

const announcementPanel = [
  step("@title", "Announcement", "A banner at the top of the app. People can close it."),
  step("Title", "Title", "Short and clear, up to 80 characters."),
  step("Message", "Message", "What people need to know, and what to do.", {
    example: "We're updating CourtFlex tonight from 1 to 2 AM. You can't book in that hour.",
  }),
  step("Who sees it", "Who sees it", "Players, owners and their staff, or everyone."),
  step("Kind", "Kind", "Warning stands out more. Keep it for real problems."),
  step(["Starts", "Ends"], "When", "Empty means it starts now, and stays until you end it. In Manila time."),
];

const advertisementPanel = [
  step(
    "@title",
    "Advertisement",
    "Posted as CourtFlex Official in the feed and on the home page. Your own name isn't shown.",
  ),
  step("Headline", "Headline", "Up to 80 characters."),
  step("Post message", "Post message", "The full text in the feed. People can react and comment."),
  step(
    "Banner subtitle (optional)",
    "Banner line",
    "One short line on the home page. Empty: the start of your message.",
  ),
  step("Tag / mention sponsors", "Sponsors", "They're named in the post, and told when it goes live."),
  step("Photo", "Photo", "Upload one, or start from a sample. A wide photo fits best."),
  step(
    ["Sponsor / Advertiser label", "Button label", "Button link"],
    "Name and button",
    "Who it's from, and where the button goes.",
  ),
  step("When to publish", "When", "Now, or on a day you choose. In Manila time."),
  step("Ends", "Ends", "Optional. It leaves the feed then."),
  step("Carousel slot", "Place", "The lowest number shows first."),
];

const postPanel = [
  step("@title", "Post", "Posted as CourtFlex, not under your own name."),
  step("Type", "Type", "News, an event or something else. It shows as a label."),
  step("Who can see it", "Who can see it", "Everyone, or only people who signed in."),
  step(["Title", "Post"], "Words", "The title is optional."),
  step("Photos", "Photos", "JPG, PNG or WebP, 5 MB each."),
  step(["Button label", "Button link"], "Button", "Where people go next, for example a tournament page."),
  step(["Pin to the top*", "Priority"], "Pin", "Pinned posts come first, the highest number on top."),
  step("Sponsored*", "Sponsored", "Always turn this on for a paid or partner post."),
  step("When", "When", "Publish now, choose a time, or save it as a draft."),
];

const channelPanel = [
  step("@title", "Payment channel", "Where owners send the money for their plan."),
  step("Channel", "Channel", "GCash, Maya, a bank account or cash."),
  step("Name owners see", "Name", "What it's called on their billing page."),
  step(["Account name", "Account number"], "Account", "Check these twice. Owners send money here."),
  step("Instructions (optional)", "Instructions", "For example, when to send the receipt."),
  step("QR code (optional)", "QR code", "So owners can scan and pay."),
  step("Show this channel to owners*", "Show it", "Turn it off to hide it for a while."),
];

export const admin: GuideSet = {
  pages: [
    {
      path: "/",
      steps: [
        step("@title", "Dashboard", "How CourtFlex is doing, and what waits for you."),
        step(
          "Company revenue*",
          "Money this month",
          "What venues paid CourtFlex, and what's still open. Court bookings belong to the venues.",
        ),
        step("Review queue", "Review queue", "New venues and clubs that wait for your yes or no."),
        step(
          "Operating scale",
          "Operating scale",
          "Paying venues, players, and bookings for the next 7 days.",
        ),
        step("Venue subscriptions", "Subscriptions", "How many venues are paying, on trial or past due."),
        step("Revenue trajectory", "Six months", "Subscriptions beside the venues' own bookings."),
        step("Needs review", "Needs review", "The oldest first. Open one to decide."),
        step("Trials ending", "Trials ending", "Venues whose trial runs out this week."),
        step("Recent activity", "Recent activity", "The last decisions of all admins."),
        step("Admin", "The menu", "Every part of the control room. On a phone, More has the rest."),
      ],
    },
    {
      path: "/venues",
      steps: directory("Venues", "Every venue on CourtFlex. Open one for its owner, courts and history."),
    },
    {
      path: "/venues/:id",
      steps: [
        step("@title", "One venue", "Check who runs it before you decide."),
        step("Courts (*", "Courts", "What players can book there, and the price."),
        ...decision,
      ],
    },
    {
      path: "/clubs",
      steps: directory("Clubs", "Every club on CourtFlex. Open one for its creator, home venue and history."),
    },
    {
      path: "/clubs/:id",
      steps: [
        step("@title", "One club", "Check who runs it before you decide."),
        step("About", "About", "What the club says about itself."),
        ...decision,
        step("Manage this club", "Manage it", "Opens the club's own management page."),
        step(
          "Delete club",
          "Delete",
          "Removes the club with its sessions and tournaments. This can't be undone. Suspend it when you're not sure.",
        ),
      ],
    },
    {
      path: "/users",
      video: films.users,
      steps: [
        step("@title", "Users", "Everyone with an account."),
        step("Show", "Kind of account", "Players, owners with their staff, organizers, or everyone."),
        step(["Search players", "Search *"], "Search", "Type a name, email or phone number."),
        step(
          ["Account", "Sort by", "Place"],
          "Filters",
          "Only suspended ones, only one city, or the newest first.",
        ),
        step("New user", "New user", "Makes an account for someone. They can sign in right away."),
      ],
    },
    {
      path: "/users/:id",
      video: films.users,
      steps: [
        step("@title", "One account", "Who they are and what they did on CourtFlex."),
        step("At a glance", "At a glance", "Contact, place, and since when."),
        step(["Venues (*", "Clubs (*"], "Venues and clubs", "Where they work or play."),
        step("Account activity", "Activity", "The last time they signed in, and more."),
        step("Profile", "Profile", "Fix a name, email, number or role. Changes go in the audit log."),
        step("Account", "Account", "Send a link for a new password, or suspend the account."),
        step(
          "Delete account",
          "Delete",
          "They can't sign in again. This can't be undone. Suspend them when you're not sure.",
        ),
        step("History", "History", "What admins did with this account."),
      ],
    },
    {
      path: "/organizer-requests",
      steps: [
        step(
          "@title",
          "Organizer requests",
          "People who want to run clubs, sessions and tournaments. They can't sign in until you approve them.",
        ),
        step("Show", "Which ones", "Waiting ones need your decision."),
        step("Search", "Search", "Type a name or email."),
        step("Review application", "Review", "Read it, then approve it or decline it with a reason."),
      ],
    },
    {
      path: "/billing",
      video: films.users,
      steps: [
        step("@title", "Billing", "What venues pay CourtFlex."),
        step("Check owner payments", "Payments to check", "Owners who say they paid."),
        step("Subscriptions tab", "Subscriptions", "Each venue's plan and trial. Open one to change it."),
        step("Invoices tab", "Invoices", "Every bill. Open one to record a payment or void it."),
        step("Plans tab", "Plans", "What venues can choose, with prices and limits."),
        step(["Search subscriptions", "Status"], "Find one", "By venue or by status, for example past due."),
      ],
    },
    {
      path: "/subscription-payments",
      steps: [
        step(
          "@title",
          "Subscription payments",
          "Owners pay you directly. Confirm it here and their plan starts.",
        ),
        step("Where owners pay", "Where owners pay", "The accounts they see. Make sure they're right."),
        step(
          "Owner payments to check",
          "Check these first",
          "Find the reference in your own account, then record it.",
        ),
        step("Other unpaid invoices*", "Unpaid", "Nothing sent yet. Record it here if they pay in person."),
        step("Search subscription payments", "Search", "By venue, invoice number or reference."),
      ],
    },
    {
      path: "/payment-channels",
      steps: [
        step(
          "@title",
          "Payment channels",
          "Where owners send the money for their plan. Without one, they can't pay.",
        ),
        step(["Add channel", "Add a channel"], "Add one", "GCash and Maya are what most owners expect."),
        step("Edit", "Edit", "Change the account, the QR code, or hide it."),
      ],
    },
    {
      path: "/competition",
      steps: [
        step("@title", "Competition", "Keeps results and ratings fair."),
        step("Disputes tab", "Disputes", "Matches where the players don't agree on the score."),
        step("Show", "Waiting or settled", "Open a match, hear both sides, then keep the result or void it."),
        step(
          "Ratings tab",
          "Ratings",
          "Every player's rating. Correct one only when something was recorded wrong.",
        ),
        step(
          "Rating rules tab",
          "Rating rules",
          "Where new players start and how fast ratings move. Old results never change.",
        ),
      ],
    },
    {
      path: "/audit-log",
      steps: [
        step("@title", "Audit log", "Everything people did, newest first. Nobody can change or remove it."),
        step("Search the audit log", "Search", "By person, venue or what happened."),
        step("Show", "Filter", "Only sign-ins, only billing, and so on."),
      ],
    },
    {
      path: "/announcements",
      video: films.adverts,
      steps: [
        step("@title", "Announcements", "Banners at the top of the app."),
        step("New announcement", "New", "Write one, choose who sees it, and when."),
        step("Show", "Which ones", "Showing now, planned for later, or ended."),
        step(["Edit", "End now"], "Change or end", "People see it the next time their app loads."),
      ],
    },
    {
      path: "/feedback",
      steps: [
        step("@title", "Feedback", "What people tell you about CourtFlex."),
        step(["Totals", "By category"], "At a glance", "Tap a number to see only those."),
        step("Search feedback", "Search", "Any word from the message."),
        step(
          ["Status", "Category", "Priority", "Sent by"],
          "Filters",
          "Use more than one to narrow the list.",
        ),
        step("Assigned", "Who handles it", "Choose To me for your own list."),
      ],
    },
    {
      path: "/feedback/:id",
      steps: [
        step("@title", "One message", "What they wrote, with their screenshots."),
        step("Notes", "Notes", "Only admins see these. The sender never does."),
        step(
          "Handling",
          "Handling",
          "Set the status, how urgent it is and who takes it. The sender sees only the status.",
        ),
        step("Archive", "Archive", "Takes it off the list. You can still find it."),
        step("History", "History", "What was changed, and by whom."),
      ],
    },
    {
      path: "/settings",
      steps: [
        step(
          "@title",
          "Platform settings",
          "Rules for all of CourtFlex. Be careful: they count for everyone.",
        ),
        step(
          "Free trial length",
          "Free trial",
          "For venues from now on. Trials that already run keep their dates.",
        ),
        step("Owner sign-up", "Owner sign-up", "Paused: no new venue can sign up."),
        step(
          "Clubs one player can join",
          "Clubs per player",
          "A lower number removes nobody. It only stops new requests.",
        ),
        step("Payment window", "Time to pay", "How long a court is held while a player sends the receipt."),
        step("Support contact", "Support contact", "What people see when they need help."),
        step("Save changes", "Save", "Every change goes in the audit log."),
      ],
    },
    {
      path: "/community-feed",
      steps: [
        step("@title", "Community feed", "Write as CourtFlex, and keep the comments friendly."),
        step("New post", "New post", "Now, later, or as a draft."),
        step(
          "Show",
          "Four lists",
          "Posts, reports from users, people you restricted, and what was done before.",
        ),
        step(["Words or author", "Status"], "Find a post", "Type a word or a name, then press Search."),
        step(
          ["Hide post", "Restrict *"],
          "Moderate",
          "Hide a post so only its author sees it. Restrict someone to stop them from posting.",
        ),
        step("Archive", "Archive", "Takes your own post out of the feed. You can bring it back."),
      ],
    },
    {
      path: "/advertisements",
      video: films.adverts,
      steps: [
        step("@title", "Advertisements", "Paid or partner posts in the feed and on the home page."),
        step("New advertisement", "New", "Write it, add a photo, and choose when it runs."),
        step(["Search advertisements", "Show"], "Find one", "By name, or only the ones that run now."),
        step(
          ["Edit", "Pause *"],
          "Change or pause",
          "A paused one disappears for players until you start it again.",
        ),
        step("Delete", "Delete", "Removes it for good. Pause it when you're not sure."),
      ],
    },
    {
      path: "/sync-health",
      steps: [
        step("@title", "Offline sync", "Work people did without internet, and if it arrived."),
        step(
          "Why changes are waiting",
          "Why they wait",
          "Two people changed the same thing, or the rules changed meanwhile.",
        ),
        step("Devices holding unsent work", "Devices", "Ask these people to open the app with internet."),
        step(
          "Changes to review",
          "Your decision",
          "Compare both, then keep what's saved or use theirs. Nothing is lost until you choose.",
        ),
      ],
    },
    {
      path: "/profile",
      steps: [
        step("@title", "Your account", "You can reach everything on CourtFlex, so keep this safe."),
        step("Personal details", "Your details", "Your name shows in the audit log."),
        step("Platform access", "Platform access", "What this account can do."),
        step("Sign-in", "Sign-in", "Change your password here."),
        step(
          "Turn on",
          "Two-step sign-in",
          "Asks for a code from your phone too. We recommend this for every admin.",
        ),
        step("Sign out", "Sign out", "Always do this on a shared computer."),
      ],
    },
    {
      path: "/database-backups",
      steps: [
        step(
          "@title",
          "Database backups",
          "Copies of everything on CourtFlex. Take one before a big change.",
        ),
        step("Back up now", "Back up now", "Takes a minute or two. You can keep working."),
        step(
          "Backups tab",
          "Backups",
          "Every copy, the newest first. Download one and keep it somewhere else too.",
        ),
        step("Restore tab", "Restore", "Every time a copy was put back."),
        step("Schedules tab", "Schedules", "Copies that are made by themselves, and how many are kept."),
      ],
    },
    {
      path: "/error-logs",
      steps: [
        step(
          "@title",
          "Error logs",
          "Things that went wrong in the app or on the server. For the technical team.",
        ),
        step("Search", "Search", "A word, or the error ID someone gave you."),
        step(
          ["Source", "Level"],
          "Filters",
          "Backend is the server and Frontend is the app. Critical ones come first.",
        ),
        step("View", "View", "The full details, to send to a developer."),
        step("Clear errors", "Clear", "Removes all of them for good. Only when they're solved."),
      ],
    },
  ],
  sheets: [
    {
      title: "Subscription",
      video: films.users,
      steps: [
        step("@title", "A venue's subscription", "Its plan, its trial and who owns it."),
        step("Change plan", "Change plan", "Moves the venue to another plan."),
        step(["Extend trial", "End trial now"], "Trial", "Give more days, or end it now. Say why."),
      ],
    },
    { title: "Invoice", steps: invoicePanel },
    { title: "Plan", video: films.users, steps: planPanel },
    { title: "Add a payment channel", steps: channelPanel },
    { title: "Edit payment channel", steps: channelPanel },
    { title: "Announcement", video: films.adverts, steps: announcementPanel },
    { title: "Advertisement", video: films.adverts, steps: advertisementPanel },
    { title: "New post", steps: postPanel },
    { title: "Edit post", steps: postPanel },
    {
      title: "Add a person to CourtFlex",
      video: films.users,
      steps: [
        step("@title", "New user", "They can sign in as soon as you create it."),
        step(
          "Role",
          "Role",
          "What they do on CourtFlex. An admin can reach everything, so choose that one with care.",
        ),
        step("Venue", "Venue", "Where they work. Only for staff and owners."),
        step(["Full name", "Email"], "Who", "They sign in with this email."),
        step(
          "Temporary password",
          "Password",
          "At least 8 characters, with a letter and a number. Give it to them in a safe way.",
        ),
        step("Create account", "Create", "The account goes in the audit log with your name."),
      ],
    },
    {
      title: "Edit user",
      video: films.users,
      steps: [
        step("@title", "Edit this account", "Every change goes in the audit log."),
        step(["Full name", "Email", "Mobile"], "Details", "A new email is also their new sign-in."),
        step("Role", "Role", "What they can do. Some accounts can't be changed here."),
        step("Save changes", "Save", "It counts right away."),
      ],
    },
    {
      title: "Organizer application",
      steps: [
        step("@title", "Application", "Read what they run and find them online before you decide."),
        step("Approve organizer", "Approve", "Their account opens right away, and they get an email."),
        step(
          ["Decline with a reason", "Why not?"],
          "Decline",
          "The account stays closed. They read your reason, so be clear and kind.",
        ),
      ],
    },
    {
      title: "Correct rating",
      steps: [
        step(
          "@title",
          "Correct a rating",
          "Only when something was recorded wrong, not because someone plays better.",
        ),
        step("Rating to correct", "Which one", "Doubles or singles."),
        step("New *", "New rating", "What it was before the mistake."),
        reason,
        step("Save correction", "Save", "The player sees it in their rating history."),
      ],
    },
    {
      title: "Back up the database now",
      steps: [
        step(
          "@title",
          "Take a backup",
          "A full copy of everything. Nothing changes for the people who use CourtFlex.",
        ),
        step("Why now?", "Why now?", "Optional. It helps to find the right one later.", {
          example: "Before the December update",
        }),
        step("Queue backup", "Start", "The page shows it when it's done."),
      ],
    },
    {
      title: "Restore",
      steps: [
        step(
          "@title",
          "Restore a backup",
          "Puts this old copy back. Everything written after it is lost. Take a new backup first.",
        ),
        step("Type RESTORE to confirm", "Confirm", "Type the word, so it can't happen by accident."),
      ],
    },
    {
      title: "Clear the error log",
      steps: [
        step("@title", "Clear all errors", "Removes them for good. Copy what a developer still needs first."),
        step("Type CLEAR to confirm", "Confirm", "Type the word, so it can't happen by accident."),
      ],
    },
    {
      title: /^Turn (on|off) two-step sign-in$/,
      steps: [
        step("@title", "Two-step sign-in", "With this on, a password alone isn't enough to get in."),
        step("Current password", "Your password", "To show it's really you."),
        step(
          "6-digit code",
          "Code",
          "From the authenticator app on your phone. It changes every 30 seconds.",
        ),
      ],
    },
    { title: "Change password", steps: changePassword },
  ],
};
