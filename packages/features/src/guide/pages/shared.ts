import { films } from "../films";
import type { GuideStep } from "../types";

/** One step, in the order people read it. */
export const step = (
  on: string | string[],
  title: string,
  body: string,
  more: Omit<GuideStep, "on" | "title" | "body"> = {},
): GuideStep => ({ on: typeof on === "string" ? [on] : on, title, body, ...more });

/** Pages and panels that look the same in more than one app. */
export const feed = [
  step(
    "@title",
    "Community feed",
    "News, events and offers from CourtFlex, newest first. Pinned posts stay at the top.",
  ),
  step(
    "Post by*",
    "A post",
    "Read it here, or tap its button to open what it's about, such as a tournament.",
  ),
  step(
    ["Like*", "Choose a reaction"],
    "React",
    "Tap to like the post. The arrow beside it has the other reactions. Tap again to take yours back.",
  ),
  step("Comments, *", "Comment", "Read what others said and add your own."),
  step("Share, shared*", "Share", "Send the link to someone, or post it in another app."),
  step(
    "Sign in to react and comment",
    "Join in",
    "Anyone can read. Sign in with a free account to react and comment.",
    { only: ["guest"] },
  ),
];

export const feedPost = [
  step("@title", "One post", "The whole post, with its photos and everyone's comments."),
  step(["Like*", "Choose a reaction"], "React", "Tap to like it, or use the arrow for the other reactions."),
  step("Share, shared*", "Share", "Send the link to someone, or post it in another app."),
  step(
    "Add a comment",
    "Your comment",
    "Write it here, then press Comment. Everyone who can see the post can read it.",
  ),
  step(
    "Comments (*",
    "Everyone's comments",
    "Reply to one, or report one that breaks the rules. You can delete your own.",
  ),
];

export const feedback = [
  step("@title", "Feedback", "Tell the CourtFlex team what works and what doesn't. Only they can read it."),
  step("What is it about?", "What is it about?", "The kind of message, so it reaches the right person."),
  step("Subject", "Subject", "A few words that sum it up.", {
    example: "The booking page is slow on my phone.",
  }),
  step(
    "Details",
    "Details",
    "What happened, or what you'd like. Say which page you were on. Never write a password or card number here.",
  ),
  step("How would you rate CourtFlex?*", "Stars", "How happy you are with CourtFlex. You can skip this."),
  step("Add a screenshot", "Screenshot", "A picture of the problem helps a lot. You can skip this too."),
  step("Send feedback", "Send", "Sends it to the team. You need the internet for this."),
  step(
    "Your feedback",
    "What you sent",
    "Your earlier messages and where they are now: new, under review, in progress or resolved.",
  ),
];

export const notifications = [
  step("@title", "Notifications", "Choose what CourtFlex tells you about, and where."),
  step(
    ["Bookings in the app", "Bookings by email"],
    "In the app or by email",
    "Each row is one subject. The first switch shows it under the bell. The second sends an email too.",
    { example: "Keep Matches in the app on, and turn off Matches by email for a quieter inbox." },
  ),
  step("Save", "Save", "Nothing changes until you press this."),
];

export const umpire = [
  step(
    "@title",
    "Your courts",
    "Courts where a host made you the umpire. You keep a court until the event ends or the host changes it.",
  ),
  step(
    "No court right now",
    "Nothing yet",
    "When a host gives you a court, it shows here and you get a notification. There's nothing to set up.",
  ),
  step("Current match", "Current match", "The match on your court now. Open it to keep the score."),
  step("Up next", "Up next", "The matches that follow on your court."),
  step(["Finished", "Past courts"], "Finished", "Matches and courts you're done with."),
];

export const newMatch = [
  step(
    "@title",
    "Set up a match",
    "Say who plays and how, and the live scorer is ready. Everything has a usual choice already.",
  ),
  step("Court", "Court", "The court it's played on. It shows as in use while the match is on.", {
    only: ["owner", "staff"],
  }),
  step("Match type", "Doubles or singles", "Doubles has two players on each side. Singles has one."),
  step(
    "Category",
    "Casual or competitive",
    "Casual is for fun and never changes a rating. Competitive counts for ratings once the result is confirmed.",
  ),
  step("Playing at a venue?", "Venue", "Optional. It helps players find the game later.", {
    only: ["player", "organizer"],
  }),
  step(
    ["Side A players", "Side B players"],
    "The two sides",
    "Who plays with whom. The cross takes a player off a side.",
  ),
  step(
    "Find a player",
    "Find a player",
    "Type at least 2 letters of a name, then add the player to Side A or Side B.",
  ),
  step("Points to win", "Points to win", "The score that wins a game. You must win by 2."),
  step("Games", "Games", "One game, or best of 3: the first side to win 2 games wins the match."),
  step(
    "Scoring",
    "Scoring",
    "Side-out means only the serving side can score. Rally means every rally gives a point.",
    { example: "Most friendly pickleball games use side-out." },
  ),
  step("Serves first", "Serves first", "The side that starts. The scorer follows the serve from there."),
  step(
    "Who keeps score?",
    "Who keeps score?",
    "The one person whose phone counts. Everyone else can watch it live.",
  ),
  step("Create match", "Create match", "Opens the live scorer. Anyone with the link can follow along."),
];

export const match = [
  step(
    "@title",
    "The match",
    "Who plays, where, and how it's scored. The page changes by itself while they play.",
  ),
  step("Start match", "Start", "Press this when both sides are ready. The clock starts."),
  step(
    "Score",
    "Score",
    "If you keep the score, tap the side that won the rally. The points and the serve follow by themselves.",
    { example: "Tapped the wrong side? Press Undo." },
  ),
  step("Undo*", "Undo", "Takes back the last rally."),
  step("Point history", "Point history", "Every rally in order, with who won it."),
  step("Submit result", "Submit", "Check the final score, then send it. The other side is asked to confirm."),
  step(
    ["Confirm result", "Dispute"],
    "Confirm or dispute",
    "Confirm when the score is right. Dispute it when it isn't, and say why. With no answer it becomes official after 48 hours.",
  ),
  step("Share to watch", "Share", "A link anyone can open to follow the score live."),
  step("Void match", "Void", "For a match made by mistake. It stays on record, but counts for nobody."),
];

export const eventReport = [
  step("@title", "Final report", "How the event ended. Nothing here changes any more."),
  step("Winners", "Winners", "The champions and runners-up."),
  step("Summary", "Summary", "Players, matches, rounds and courts at a glance."),
  step("Final standings", "Final standings", "Everyone in order, with wins, losses and points."),
  step("Court use", "Court use", "How many matches each court had."),
  step("Every match", "Every match", "All the results, one by one."),
  step("Share", "Share", "Send this report to the players."),
];

/** A tournament's own page. People see more of it when they run it. */
export const tournament = [
  step("@title", "The tournament", "Its dates, place, entry fee and how far along it is."),
  step("Share", "Share", "A link to this tournament for players and friends."),
  step(
    ["Start tournament*"],
    "Start",
    "Closes the entries and makes the draw, seeded by rating. After that the format can't be changed.",
  ),
  step(["Edit"], "Edit", "Change the name, dates, spots or fee. Most of it is fixed once the draw is made."),
  step(
    ["Cancel", "Delete"],
    "Cancel or delete",
    "Cancel tells everyone and keeps the finished matches. Delete removes a tournament that hasn't started.",
  ),
  step(
    "Share and live page",
    "Share and live page",
    "Links and a QR code, and a big screen that shows the matches live.",
  ),
  step(
    "offline",
    "Prepare for offline use",
    "Saves this tournament on your device, so you can keep scoring when the internet drops. Do this while you're online.",
  ),
  step(
    "Your entry",
    "Your entry",
    "Your place in the draw, what you still have to pay, and Withdraw if you can't play.",
  ),
  step("Your tournament stats", "Your results", "Your rank, wins, losses and points in this tournament."),
  step(
    "Entry fees",
    "Entry fees",
    "Who paid and who hasn't. Check the money first, then confirm or record it. Players pay you directly.",
  ),
  step(
    "Umpires",
    "Umpires",
    "Give each court a person who scores every match on it. They get a notification.",
  ),
  step("Court rules", "Court rules", "Which matches each court takes, for example one court for the finals."),
  step("Divisions", "Divisions", "Each division has its own players, draw and champion."),
  step("Draw tab", "Draw", "The pools and the bracket. Tap a match to see its details or score it."),
  step("Matches tab", "Matches", "Every match in a list, with its court and result."),
  step("Leaderboard tab", "Leaderboard", "Everyone's wins, losses and points so far."),
  step("Entries tab", "Entries", "The players and teams who entered."),
  step("Final standings", "Final standings", "The champion, the runner-up and everyone after them."),
  step(
    "Format & rules",
    "Format and rules",
    "How the draw works, the points and the courts. Read this before you enter.",
  ),
  step(
    "Registration",
    "Register",
    "Enter here while entries are open. For doubles you choose your partner. You see how to pay the fee after that.",
    {
      as: {
        owner: "When entries close and how many spots are taken.",
        staff: "When entries close and how many spots are taken.",
        organizer: "When entries close and how many spots are taken.",
      },
    },
  ),
  step("Discussion", "Discussion", "Players and the organizer write to each other here."),
];

const wizardNext = step(
  "Next",
  "Next",
  "Opens the next step. You can come back, and nothing is public until you publish.",
  { wait: "Press Next in the form to go on." },
);

/** All eight steps of a new tournament. The guide shows the ones on screen. */
export const tournamentWizard = [
  step("form steps", "Eight short steps", "Tap a step you've already seen to go back to it."),
  // Event
  step("Run by", "Run by", "Your own name, your venue or your club. Players see this as the organizer."),
  step("Name", "Name", "What players look for. Say what kind of event it is.", {
    example: "Riverside Doubles Cup",
  }),
  step("About it (optional)", "About", "Prizes, parking, what to bring. You can skip this."),
  step(
    "Who can find and enter it",
    "Who can find it",
    "Everyone can see a public one. The other choices keep it to people with the link, or to people you invite.",
  ),
  // Schedule and venue
  step(
    "Your court bookings",
    "Your court bookings",
    "Already booked the courts? Choose the booking and the venue, time and court are filled in.",
  ),
  step("Venue", "Venue", "Where it's played. Some venues have to approve it before players can enter."),
  step(["Starts", "Ends"], "Starts and ends", "The whole time you need the courts, with the final."),
  step(
    ["Entries close", "Registration closes"],
    "Entries close",
    "The last moment players can enter. Leave yourself time to check the payments.",
  ),
  // Courts
  step(
    "Courts (*",
    "Courts",
    "Tick every court you play on. More courts means more matches at the same time.",
  ),
  // Players and divisions
  step(
    "Entries",
    "One draw or divisions",
    "One draw puts everyone together. Divisions split them by level, rating or category, and each gets its own champion.",
  ),
  step("Played as", "Doubles or singles", "Doubles teams enter together. In singles everyone plays alone."),
  step(["Teams", "Players"], "How many", "The most entries you take, from 4 to 32."),
  step("Division name", "Division name", "What players choose when they enter.", {
    example: "Mixed doubles, intermediate",
  }),
  step("Category", "Category", "Who can enter this division, for example men, women or mixed."),
  step("Skill levels", "Skill levels", "The levels that fit. Choose none to take everyone."),
  step("Add division", "Add a division", "As many as you need. Each has its own spots, fee and draw."),
  // Format
  step(
    "Format",
    "Format",
    "Single elimination: lose once and you're out. Double elimination: you get a second chance. Round robin: everyone meets everyone. Pools first gives more games, then a knockout.",
    { example: "Pools, then knockout is a good choice for a one-day event with 8 to 16 teams." },
  ),
  step("Pools", "Pools", "How many groups. The top two of each pool go to the knockout."),
  step(
    "Grand final reset",
    "Grand final reset",
    "On: a team that hasn't lost yet must be beaten twice in the final.",
  ),
  step(
    "Which matches each court takes",
    "Matches for each court",
    "Optional. Keep a court for beginners, or for the finals.",
  ),
  // Scoring
  step("Games to", "Games to", "The score that wins a game."),
  step("Games", "Games", "One game is quick. Best of 3 takes longer and is fairer."),
  step(
    "Scoring",
    "Scoring",
    "Side-out: only the serving side scores. Rally: every rally gives a point, so matches end sooner.",
  ),
  step(
    "Score cap",
    "Score cap",
    "The first to this score wins, even without a 2-point lead. It stops very long games.",
  ),
  step("Time limit (minutes)", "Time limit", "The most minutes for one match. Leave it empty for none."),
  // Payments
  step(
    "Entry fee per*",
    "Entry fee",
    "What each entry costs. Write 0 for free. Players pay you directly and you confirm each payment. CourtFlex never holds the money.",
  ),
  // Review
  step("Player preview", "What players see", "It changes while you fill in the form."),
  step(
    "Publish",
    "Publish",
    "Check everything first. Then players can enter, or the venue is asked to approve it. You can change most of it until the draw is made.",
  ),
  wizardNext,
];

export const tournamentList = (runs: string) => [
  step("@title", "Tournaments", runs),
  step(
    ["Run a tournament", "New tournament"],
    "Make one",
    "Eight short steps. Open it and the guide goes with you.",
  ),
  step(
    ["search", "Search hosted tournaments", "Search tournaments"],
    "Find one",
    "Type part of its name or place.",
  ),
  step(["All tab"], "All", "Every tournament, whatever its stage."),
  step(["Entries open tab", "Taking entries tab"], "Entries open", "Players can still enter these."),
  step(["Live tab", "Being played tab"], "Being played", "On court now. The scores change live."),
  step(["Past tab", "Finished tab"], "Finished", "The champions, results and final report."),
];

export const changePassword = [
  step("@title", "Change your password", "You stay signed in on this device."),
  step("Current password", "Current password", "The one you use now, to show it's really you."),
  step(
    ["New password", "Confirm new password"],
    "New password",
    "At least 8 characters. Longer is stronger. Don't use one from another site.",
  ),
  step("Update password", "Save it", "Use the new password the next time you sign in."),
];

export const paymentMethod = [
  step("What players see", "What players see", "The name of this choice when they pay.", {
    example: "GCash, front desk",
  }),
  step("Type", "Type", "Cash, an e-wallet such as GCash or Maya, QRPh, or a bank account."),
  step(
    ["Account name", "Account number"],
    "Account",
    "Exactly as in your e-wallet or bank. Players send the money here.",
  ),
  step(["Instructions", "Instructions (optional)"], "Instructions", "Anything the payer should know.", {
    example: "Put your booking code in the message.",
  }),
  step(
    ["QR code (optional)"],
    "QR code",
    "Upload your QR so players can scan and pay. Take it from your own app.",
  ),
  step(
    ["Offer this at checkout", "Offer this to players"],
    "Offer it",
    "Turn it off to hide it for a while without deleting it.",
  ),
];

export const shareSheet = {
  title: "Share and live page",
  steps: [
    step(
      "@title",
      "Share and live page",
      "Copy a link, show the QR code, or open the big screen for a TV or projector.",
    ),
  ],
};

/** Panels of tournaments and clubs, which more than one app opens. */
export const eventSheets = [
  {
    title: "Edit tournament",
    video: films.tournament,
    steps: [
      step("@title", "Edit the tournament", "Most of it is fixed once the draw is made."),
      step(["Name", "About it (optional)"], "Name and about", "What players see first."),
      step(["Starts", "Registration closes"], "Dates", "When it starts, and the last moment to enter."),
      step(
        ["Teams", "Players"],
        "Spots",
        "The most entries, up to 32. It can't be lower than the ones you have.",
      ),
      step("Entry fee (₱)", "Entry fee", "For new entries. Write 0 for free."),
      step("Save changes", "Save", "Nothing changes until you press this."),
    ],
  },
  {
    title: "Entry fee",
    steps: [
      step(
        "@title",
        "Record a fee",
        "For money you already have. CourtFlex keeps the record, not the money.",
      ),
      step("Amount collected", "Amount", "What they gave you."),
      step("Review*", "Check it", "You see it once more. Then it's marked as paid."),
    ],
  },
  {
    title: "Refund entry fee",
    steps: [
      step("@title", "Refund", "First give the money back yourself. This only writes it down."),
      step("Amount", "Amount", "All of it, or a part."),
      step("Reason", "Reason", "Kept in the payment history."),
      step("Record refund", "Record refund", "Saves it in the payment history."),
    ],
  },
  {
    title: "Divisions",
    video: films.tournament,
    steps: [
      step(
        "@title",
        "Divisions",
        "Each has its own players, draw and champion. You can change them until the draw is made.",
      ),
      step("Division name", "Name", "What players choose when they enter."),
      step(["Played as", "Category"], "Who plays", "Doubles or singles, and who can enter."),
      step("Skill levels", "Skill levels", "The levels that fit. Choose none to take everyone."),
      step("Entry fee per*", "Fee", "Each division can have its own."),
      step("Add division", "Add one", "As many as you need."),
      step("Save divisions", "Save", "Players can enter the new ones right away."),
    ],
  },
  {
    title: "Court rules",
    steps: [
      step(
        "@title",
        "Court rules",
        "Which matches each court takes. A court without a rule takes any match.",
      ),
      step("Save court rules", "Save", "New matches follow these rules."),
    ],
  },
  {
    title: "Session fee",
    steps: [
      step("@title", "Session fee", "Record what this player paid you."),
      step("Amount collected", "Amount", "What they gave you. The full fee is filled in already."),
      step("Review*", "Check it", "You see it once more. Then it's marked as paid."),
    ],
  },
  {
    title: "Add players",
    steps: [step("@title", "Add players", "Search by name and tap a player to give them a spot.")],
  },
  {
    title: "Add a guest",
    steps: [
      step("@title", "Add a guest", "For someone without a CourtFlex account."),
      step("Guest's name", "Name", "What you call out when it's their turn."),
      step(
        "Skill level (optional)",
        "Level",
        "Helps to make fair matches. Leave it on Not sure if you don't know.",
      ),
      step("Add guest", "Add", "They take one spot, like any player."),
    ],
  },
  {
    title: "Duplicate this session",
    steps: [
      step(
        "@title",
        "Duplicate",
        "Copies the venue, courts, groups, rules, fees and co-hosts. Players, payments and results stay with this one.",
      ),
      step("When", "When", "One date, or a repeat every week or every 2 weeks."),
      step(
        ["How often", "How many"],
        "Repeat",
        "Each date is a session of its own, with its own players and payments.",
      ),
      step(
        "Check courts",
        "Check courts",
        "Looks if the courts are free on every date before anything is made.",
      ),
    ],
  },
  shareSheet,
];

const planPanel = [
  step(
    "@title",
    "Membership plan",
    "What people can join as. Members you have keep the terms they joined with.",
  ),
  step("Name", "Name", "What players see on the plan card.", { example: "Monthly regular" }),
  step("What members get", "What members get", "One line that sums it up."),
  step(
    ["Price", "Lasts"],
    "Price and length",
    "Write 0 for a free plan. The member has to renew when it ends.",
  ),
  step(
    "Discount on session fees (%)",
    "Discount",
    "Taken off the fee of your club's sessions for these members.",
  ),
  step(
    ["What's included", "Add a perk"],
    "What's included",
    "A short list for the card. Untick a perk to show that this plan doesn't have it.",
  ),
  step("Mark as recommended", "Recommended", "Highlights this plan. Only one can have it."),
  step(
    "Offer to new members",
    "Offer it",
    "No keeps it for the members who have it, and hides it from new ones.",
  ),
  step("Save plan", "Save", "The plan is on the join form right away."),
];

export const clubSheets = [
  { title: "Add plan", video: films.plans, steps: planPanel },
  { title: /^Edit (?!post|tournament|")/, video: films.plans, steps: planPanel },
];

/** The four tabs of a club's workspace. */
export const manageClub = [
  step("@title", "Run your club", "Members, plans, payments and what players see."),
  step(["Members tab"], "Members", "Everyone in the club, and the people who want to join."),
  step(["Plans tab"], "Plans", "What people can join as, what it costs and what they get."),
  step(["Payments tab"], "Payments", "The dues and fees your club received."),
  step(["Details tab"], "Details", "The club's name, photos, rules and how people join."),
  step("Search members", "Find a member", "Type part of a name."),
  step(
    ["Requests tab"],
    "Requests",
    "People waiting for your yes. Open one to read their form, check the payment, then approve.",
  ),
  step(
    ["Active tab", "Expired tab", "Suspended tab"],
    "By status",
    "Active can use the club. Expired has to renew. Suspended was stopped by you.",
  ),
];
