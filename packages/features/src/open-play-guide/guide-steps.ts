import { type GuideStep, stepsFor } from "../guide/types";

/** Open Play is for these. Admins and visitors have other guides. */
export type OpenPlayRole = "owner" | "staff" | "organizer" | "player";
export type GuidePage = "list" | "form" | "run" | "session";

const list: GuideStep[] = [
  {
    on: ["search"],
    title: "Find a session",
    body: "Search by session, host, venue or city. Filters narrow it down by day, price, level, distance and free spots.",
    as: {
      owner: "Search your sessions by name, organizer, court or level.",
      staff: "Search the venue's sessions by name, organizer, court or level.",
      organizer: "Search the sessions you host by name, venue or court.",
    },
  },
  {
    on: ["Upcoming tab", "Joined tab", "Hosting tab", "Past tab"],
    title: "Your lists",
    body: "Upcoming is everything you can join. Joined has your own sessions, Hosting has the ones you run, and Past has the finished ones.",
    only: ["player"],
  },
  {
    on: ["Upcoming and live tab"],
    title: "Upcoming and live",
    body: "Every session on your courts that is coming up or being played, yours and other hosts'.",
    only: ["owner", "staff"],
  },
  {
    on: ["Needs approval tab", "Waiting tab"],
    title: "Sessions waiting for a yes",
    body: "Sessions made by your staff, or hosted by players, clubs and organizers on your courts. Open one, then choose Approve session or Turn down. Players can't join before that.",
    as: {
      staff:
        "The owner approves sessions made by staff. The owner or a manager approves the ones hosted by players, clubs and organizers. Players can't join before that.",
    },
    only: ["owner", "staff"],
  },
  {
    on: ["Past tab"],
    title: "Past",
    body: "Finished sessions with their final standings and report.",
    only: ["owner", "staff"],
  },
  {
    on: ["session filters"],
    title: "Your sessions by status",
    body: "Open means players can join. Live is being played now. Closed ones are finished, cancelled or turned down.",
    only: ["organizer"],
  },
  {
    on: ["session list"],
    first: true,
    title: "Open a session",
    body: "Each card shows the time, place, level, fee and how many spots are left. Tap one to see everything and register.",
    as: {
      owner: "Tap a card to run that session: players, check-in, courts, scores and the bracket.",
      staff: "Tap a card to run that session: players, check-in, courts and scores.",
      organizer: "Open the console to run a session: players, check-in, courts, scores and the bracket.",
    },
  },
  {
    on: ["New session"],
    title: "Make a session",
    body: "It takes four short steps: When, Where, Play and Details. Open it and the guide goes with you.",
    as: {
      staff:
        "It takes four short steps. Players can join once the owner approves it. Open it and the guide goes with you.",
      player:
        "Host a casual game yourself in four short steps. The venue approves it first. Open it and the guide goes with you.",
    },
  },
];

const form: GuideStep[] = [
  {
    on: ["form steps"],
    title: "Four steps",
    body: "When, Where, Play and Details. Everything is filled in already, so change only what you like. Tap a step you've seen to go back to it.",
  },

  // ── When ──
  {
    on: ["Day"],
    title: "Day",
    body: "A quick way to choose today, tomorrow or this Saturday.",
  },
  {
    on: ["Or pick a date"],
    title: "Or pick a date",
    body: "Any other day. The buttons above and this date always match.",
  },
  {
    on: ["Starts", "Ends"],
    title: "Starts and Ends",
    body: "How long the courts are used. Only courts that are free for this whole time are offered next.",
    example: "6:00 PM to 8:00 PM is enough for about 6 to 8 short games on each court.",
  },
  {
    on: ["Repeat", "How many dates"],
    title: "Repeat",
    body: "Make the same session every week or every 2 weeks. This date counts as the first one.",
    example: "Every week with 4 dates makes four sessions, one for each week.",
    off: "A saved session can't repeat. Use Duplicate on its page to add more dates.",
  },

  // ── Where ──
  {
    on: ["Where is it?"],
    title: "Where is it?",
    body: "A CourtFlex venue shows its free courts. Somewhere else is for any gym or court that isn't on CourtFlex.",
  },
  {
    on: ["Your court bookings"],
    title: "Your court bookings",
    body: "Courts you already booked. Choosing one also sets the day and time.",
  },
  {
    on: ["courts"],
    title: "Pick the courts",
    body: "Search for a venue, then tap one or more of its free courts. The venue approves the session before players can join, unless you booked the courts already.",
    as: {
      owner:
        "Tap every court this session uses. They're held for you as soon as you publish. Choose two or more to split them by level later.",
      staff:
        "Tap every court this session uses. They're held once the owner approves. Choose two or more to split them by level later.",
      player:
        "Search for a venue, then tap a free court. The venue approves your game before players can join.",
    },
    example: "About 6 players for each court keeps the waiting short.",
  },
  {
    on: ["Venue name", "Complete address"],
    title: "Name and address",
    body: "What the place is called and where it is. Players see both on the session's page.",
    example: "Greenfield Gym, 12 Mango Street.",
  },
  {
    on: ["Barangay (optional)", "City or municipality", "Province (optional)"],
    title: "Barangay, city and province",
    body: "The city is needed, because players search by it. The other two help them find the street.",
  },
  {
    on: ["Map link (optional)", "Latitude (optional)", "Longitude (optional)"],
    title: "Map",
    body: "Paste a Google Maps link so players can open directions. Latitude and longitude are only for an exact pin. You can leave them empty.",
  },
  {
    on: ["Directions for players (optional)"],
    title: "Directions",
    body: "Anything a map doesn't say.",
    example: "Use the side gate. Park behind the gym.",
  },
  {
    on: ["Courts"],
    title: "Name the courts",
    body: "Add each court you'll use, with the name players know. CourtFlex doesn't reserve this place, so book it yourself.",
  },

  // ── Play ──
  {
    on: ["How do you want to play?"],
    title: "How do you want to play?",
    body: "Mix partners gives everyone a new partner every game. Fixed partners keeps pairs together. With Winners stay, the winners keep the court. Singles is one against one.",
    example: "Not sure? Mix partners works for almost any group.",
    off: "This can't change now, because matches have been made.",
  },
  {
    on: ["Who plays next?"],
    title: "Who plays next?",
    body: "How the next players are chosen. Everyone plays everyone mixes the group. Longest wait calls whoever has waited longest. The others follow the line, the level or the last result.",
    off: "The way you play decides this one. Choose Mix partners to change it.",
  },
  {
    on: ["Points to win", "Win by"],
    title: "Points",
    body: "The score that wins a game, and how far ahead the winner has to be.",
    example: "11, win by 2: a game at 10-10 goes on until someone leads by 2.",
    off: "Points can't change once the bracket has started.",
  },
  {
    on: ["Split the courts by level"],
    title: "Split the courts by level",
    body: "Gives each level its own courts, matches, standings and bracket, so beginners never meet advanced players.",
    off: "Choose two or more courts in Where to use this.",
  },
  {
    on: ["Levels on each court"],
    title: "Levels on each court",
    body: "Tap the levels that play on each court. Courts with the same levels share one group. Players go to the right court when they register.",
    example: "Court 1: Beginner and Novice. Court 2: Intermediate and Advanced.",
  },
  {
    on: ["Finish with a bracket?"],
    title: "Finish with a bracket?",
    body: "A bracket is a knockout at the end: lose and you're out, win and you play for the title. Choose how many go through, or No bracket for a social session.",
  },
  {
    on: ["How do players get into the bracket?"],
    title: "Getting into the bracket",
    body: "By stats: everyone plays regular games first, and the best results go through. Straight to playoffs: no regular games, the bracket starts with the session.",
    off: "Choose a bracket above to use this.",
  },
  {
    on: ["Games for each player first"],
    title: "Games first",
    body: "How many regular games each player gets before the bracket.",
    example: "2 or 3 games gives fair results in a two-hour session.",
    off: "This is for a bracket that players reach by stats.",
  },
  {
    on: ["Who makes the bracket teams?"],
    title: "Bracket teams",
    body: "Automatic pairs the best player with the lowest, so teams are even, and the bracket starts by itself. Or pick the teams: the first 2 players you tap are Team 1, the next 2 are Team 2.",
    off: "Singles and fixed partners have no teams to make. For other games, choose a bracket first.",
  },
  {
    on: ["How it works"],
    title: "Read it back",
    body: "Your choices in plain words. Players see the same lines on the session's page.",
  },

  // ── Details: About ──
  {
    on: ["Hosting as"],
    title: "Hosting as",
    body: "The club or name players see as the host.",
  },
  {
    on: ["Session name"],
    title: "Session name",
    body: "What players see in the list. A name is made for you, and you can change it.",
    example: "Friday night mixer.",
  },
  {
    on: ["About (optional)", "Rules (optional)"],
    title: "About and Rules",
    body: "About says who it's for and what to bring. Rules are your house rules. Both show on the session's page.",
    example: "Beginners welcome. Balls are provided. Non-marking shoes only.",
  },
  {
    on: ["Photo (optional)"],
    title: "Photo",
    body: "A wide picture for the top of the session's page. PNG, JPG or WebP, up to 5 MB.",
  },
  {
    on: ["Co-hosts"],
    title: "Co-hosts",
    body: "People who help you run it. They can check players in, run the courts and record scores. They can't edit or cancel the session, or handle payments.",
  },

  // ── Details: Players ──
  {
    on: ["Spots", "Fewest players (optional)"],
    title: "Spots and fewest players",
    body: "Spots is the most players who can join. After that they join the waitlist. Fewest players is only shown to them: nothing is cancelled by itself.",
    example: "2 courts and 12 spots.",
  },
  {
    on: ["Skill level", "Sign-ups close"],
    title: "Skill level and sign-ups",
    body: "Skill level tells players who it's for. Sign-ups close is the last moment to register or join the waitlist.",
  },
  {
    on: ["Only players at this level"],
    title: "Only players at this level",
    body: "Turn it on to stop players of another level from joining. Off, the level is only a guide.",
    off: "Choose a skill level, or split the courts by level, to use this.",
  },
  {
    on: ["Who gets a spot"],
    title: "Who gets a spot",
    body: "First come, first served gives a spot at once. With You approve, each player sends a request and you say yes or no.",
  },
  {
    on: ["When a spot opens up"],
    title: "When a spot opens up",
    body: "What happens to the waitlist when someone cancels. Move the next player in: they get the spot at once. Offer it first: they have to accept in time. You choose: nothing happens until you pick someone.",
  },
  {
    on: ["Hold an offered spot for"],
    title: "Hold an offered spot",
    body: "How long the next player has to accept. After that, it goes to the one behind them.",
    off: "This is only for spots that are offered first.",
  },
  {
    on: ["Guests each player can bring"],
    title: "Guests",
    body: "Players can add friends who have no account. Each guest takes one spot.",
  },
  {
    on: ["Who can find and join it"],
    title: "Who can find it",
    body: "Everyone: it's listed. Only with the link: you share it yourself. Only people you invite: nobody else can open it.",
  },
  {
    on: ["Members only"],
    title: "Members only",
    body: "Only active members of your club can join.",
  },

  // ── Details: Fee ──
  {
    on: ["Fee per player", "Guests pay", "Members pay"],
    title: "Fee",
    body: "What each player pays. 0 is free. Players pay the host directly, and CourtFlex never holds the money.",
    as: { player: "What each player pays. 0 is free. You collect it in cash when you play." },
    example: "150 for two hours, balls included.",
  },
  {
    on: ["Time to pay"],
    title: "Time to pay",
    body: "Give unpaid players a limit. When it passes, their spot goes to the next player, also if they planned to pay cash. No limit keeps the spot until you collect.",
    off: "This is only for sessions with a fee.",
  },
  {
    on: ["Refund policy (optional)"],
    title: "Refund policy",
    body: "What happens to the fee when a player cancels, or when you call it off. You give the refund yourself.",
  },

  // ── Details: Rankings and the end ──
  {
    on: ["Counts toward rankings", "Send results to DUPR"],
    title: "Rankings",
    body: "On, the results move players' ratings. Leave it off for social play. It can't change after the first result.",
  },
  {
    on: ["Check it over section"],
    title: "Check it over",
    body: "Everything in one place before it goes out. Tap a step at the top to change something.",
  },
  {
    on: ["Next"],
    title: "Ready for the next step?",
    body: "When this step looks right, go to the next one. The guide comes with you.",
    wait: "Press Next in the form to go on.",
  },
  {
    on: ["Publish"],
    title: "Publish",
    body: "Players can join right away. At a CourtFlex venue the button says Send for approval instead: the venue answers first, and you're told.",
    as: {
      owner: "Players can join right away, and the courts are held for you.",
      staff: "Your session goes to the owner first. Players can join once it's approved, and you're told.",
      player: "Your game goes to the venue first. Players can join once it's approved, and you're told.",
    },
  },
  {
    on: ["Save draft"],
    title: "Save draft",
    body: "Not sure yet? Keep it as a draft. Only you see it, and you can publish it later.",
    as: { owner: "Not sure yet? Keep it as a draft. Players don't see it, and you can publish it later." },
  },
  {
    on: ["Save changes"],
    title: "Save changes",
    body: "Works from any step. Only what you changed is saved, and players see it at once.",
    off: "It lights up once you change something.",
  },
];

const run: GuideStep[] = [
  {
    on: ["next step"],
    title: "What to do now",
    body: "This card always shows your next step: open check-in, check players in, start, then the bracket.",
  },
  {
    on: ["session actions"],
    title: "Session buttons",
    body: "Share the session and its live page, edit it, copy it to other dates, or cancel it. Cancelling tells everyone who registered.",
    as: {
      staff:
        "Share the session and its live page. The host, a manager or the owner can also edit, copy or cancel it.",
    },
  },
  {
    on: ["offline"],
    title: "Playing without internet",
    body: "Prepare this device before you leave a good connection. Check-ins, matches and scores are then kept here and sent when you're back online.",
  },
  {
    on: ["Players tab"],
    title: "Players",
    body: "Everyone who registered, asked, waits or cancelled. Open this tab to see its tools next.",
  },
  {
    on: ["player tools"],
    title: "Add people and see payments",
    body: "Add player is for someone with an account. Add guest is for a walk-in without one. Payments lists who paid, for people who may take money. Check in all appears once check-in is open.",
  },
  {
    on: ["Requests tab", "Confirmed tab", "Waitlist tab"],
    title: "Requests, confirmed and waitlist",
    body: "Requests wait for your yes. Confirmed players have a spot. The waitlist shows who is next, and Give spot moves someone in.",
  },
  {
    on: ["player list"],
    first: true,
    title: "Each player",
    body: "Check in marks that they're here and puts them in line to play. Take records a cash fee. More has their details, no-show and remove.",
  },
  {
    on: ["Pairs tab"],
    title: "Pairs",
    body: "For fixed partners. Tap two players to make them a pair. Matches start for pairs only, so pair everyone first.",
  },
  {
    on: ["Groups tab"],
    title: "Groups",
    body: "The levels and their courts. Move a player who signed up at the wrong level.",
  },
  {
    on: ["Schedule tab"],
    title: "Schedule",
    body: "Every round planned in advance, with who plays where.",
  },
  {
    on: ["Courts and queue tab"],
    title: "Courts and queue",
    body: "The heart of the day. Open this tab to see its tools next.",
  },
  {
    on: ["start session"],
    title: "Start the session",
    body: "Start when enough players are here: 4 for doubles, 2 for singles. Only checked-in players are put in matches, and people who come later can still be checked in.",
    as: {
      staff:
        "The host, a manager or the owner starts it, with 4 players here for doubles or 2 for singles. Only checked-in players are put in matches, so check people in first.",
    },
  },
  {
    on: ["session clock"],
    title: "Pause and end",
    body: "Pause stops new matches from being called. End finishes the session: the standings become final and the report is ready. You see what's still open before you confirm.",
  },
  {
    on: ["automation"],
    title: "How much runs by itself",
    body: "Full-Auto calls the next players as soon as a court is free. Semi-Auto suggests matches and you approve them. Manual leaves every match to you.",
    example: "Start with Full-Auto. Pause Auto gives you a break without ending anything.",
  },
  {
    on: ["queue and leaderboard"],
    title: "Queue and leaderboard",
    body: "Queue shows who waits and for how long. Leaderboard shows today's standings.",
  },
  {
    on: ["courts grid"],
    title: "The courts",
    body: "Each card is one court. Players are called by themselves. Press Start Match when they're ready, then record the score. Assign gives the court a scorer, who scores on their own phone. You record that result here.",
  },
  {
    on: ["up next"],
    title: "Up next",
    body: "Matches waiting for a court. Add match picks the players yourself: the first 2 you tap are Team A, the next 2 are Team B.",
  },
  {
    on: ["Bracket tab"],
    title: "Bracket",
    body: "Automatic brackets start by themselves after everyone's games. If you pick the teams, tap 2 players for Team 1, 2 for Team 2, and so on. Winners move on when you record a score.",
  },
  {
    on: ["Setup tab"],
    title: "Setup",
    body: "Extras this session doesn't use yet: levels, a schedule or a bracket.",
  },
  {
    on: ["Discussion tab", "Details tab"],
    title: "Discussion and Details",
    body: "Discussion is where you and the players write to each other. Details has everything about the session, just as it was set up.",
  },
  {
    on: ["Report tab"],
    title: "Report",
    body: "The winners, final standings and every match, ready after the session ends.",
  },
];

const session: GuideStep[] = [
  {
    on: ["session facts"],
    title: "The session at a glance",
    body: "The day, time, spots left, fee and place. The label at the top says if it's open, live or finished.",
  },
  {
    on: ["your match"],
    title: "Your match",
    body: "While you play, this shows your court or your place in line. It changes by itself, so keep this page open.",
  },
  {
    on: ["your spot"],
    title: "Register",
    body: "One tap gets you a spot. If the host approves players, your request goes to them first and you're told their answer. When it's full, you can join the waitlist and see your number.",
  },
  {
    on: ["your spot"],
    title: "Pay and cancel",
    body: "The fee and how to pay are here. For cash, pay the host when you arrive. If you can't come, cancel here before the free time ends, so someone else can play.",
  },
  {
    on: ["your spot"],
    title: "On the day",
    body: "Tell the host when you arrive. They check you in, and that puts you in line for your first game.",
  },
  {
    on: ["standings"],
    title: "Your results",
    body: "Your wins, losses and rank for this session, and everyone else's.",
  },
  {
    on: ["bracket"],
    title: "Bracket",
    body: "Who plays whom in the knockout, and who won.",
  },
  {
    on: ["about"],
    title: "How it works",
    body: "The way you play, the points, the levels and the host's rules. Read this before you join.",
  },
  {
    on: ["who's coming"],
    title: "Who's coming",
    body: "The players who registered so far.",
  },
  {
    on: ["host tools"],
    title: "Your host tools",
    body: "You run this session. Check players in, open the courts, or change the details from here.",
  },
];

const pages: Record<GuidePage, GuideStep[]> = { list, form, run, session };

/** The steps for one page, in order, in the words of one role. */
export const guideSteps = (page: GuidePage, role: OpenPlayRole): GuideStep[] => stepsFor(pages[page], role);

/** The film for each role. Owners and staff share one. */
export const guideVideos: Record<OpenPlayRole, { file: string; title: string; about: string }> = {
  player: {
    file: "open-play-players",
    title: "Open Play for players",
    about: "Find a session, register, pay in cash, play your matches and see your results.",
  },
  owner: {
    file: "open-play-owners-and-staff",
    title: "Open Play for owners and staff",
    about: "Make a session, take sign-ups, run the courts and finish with a bracket.",
  },
  staff: {
    file: "open-play-owners-and-staff",
    title: "Open Play for owners and staff",
    about: "Make a session, take sign-ups, run the courts and finish with a bracket.",
  },
  organizer: {
    file: "open-play-organizers",
    title: "Open Play for organizers",
    about: "Host at a venue or your own place, run the day and share the results.",
  },
};
