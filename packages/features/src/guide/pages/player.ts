import { films } from "../films";
import type { GuideSet } from "../types";
import {
  eventReport,
  eventSheets,
  feed,
  feedPost,
  feedback,
  match,
  newMatch,
  notifications,
  step,
  tournament,
  tournamentList,
  umpire,
} from "./shared";

const home = [
  step("@title", "Your home", "What's next for you, and quick ways to a court or a game."),
  step(
    ["Find a court", "Join open play"],
    "Start here",
    "Find a court to book it for yourself. Join open play to be put in games with others.",
  ),
  step(
    ["Your next game", "Your court is waiting"],
    "What's next",
    "Your next booking or session. Tap it for the code you show at the front desk.",
  ),
  step(
    "Momentum",
    "Your ratings",
    "Your rating and last results. It fills in after your first competitive match.",
  ),
  step(
    "Quick actions",
    "Shortcuts",
    "The four things people do most: book, join, keep a score and see bookings.",
  ),
  step("Open play coming up", "Open play", "Games near you that still have a spot. Tap one to register."),
  step("Courts around*", "Courts near you", "Places in your city, with their price per hour."),
  step("Your clubs", "Your clubs", "Open a club for its sessions and members."),
  step("Your match", "Your last match", "Live or just finished. Tap it for the score."),
  step("Main", "The menu", "Every part of CourtFlex. On a phone, More has the rest."),
];

const courts = [
  step("@title", "Find a court", "Search any place, compare prices and book. You don't need an account."),
  step("Search by city, barangay or venue", "Search", "Type a city, a barangay or the name of a venue.", {
    example: "Cebu City",
  }),
  step("Available today", "Available today", "Only courts with a free time left today."),
  step("Nearby", "Nearby", "Uses your location to show the closest ones first. Your browser asks you first."),
  step(
    ["Indoor / Outdoor", "Price", "Filters"],
    "Filters",
    "Indoor or outdoor, the most you want to pay, the surface, and things you need such as lights or parking.",
  ),
  step("Sort*", "Sort", "Put the soonest free time or the lowest price first."),
  step(["Grid", "List", "Map"], "How you see them", "Cards, a short list, or all of them on a map."),
  step("View availability", "Open a venue", "Shows its free hours, so you can book."),
];

const bookVenue = [
  step(
    "@title",
    "Book a court",
    "Pick a day, tap a time, then choose how you pay. The price is always on screen.",
  ),
  step("Date", "Day", "Tap the day you want to play. There are more to the side."),
  step(
    "Pick your court time",
    "Pick your time",
    "Tap a free hour on the court you like. Tap the next hour too to play longer.",
  ),
  step("Key", "What the colors mean", "Free, chosen by you, taken, or a different price at that hour."),
  step("Refresh", "Refresh", "Looks again for free times."),
  step(
    ["Your court", "Booking summary"],
    "Your choice",
    "The court, time and total. Check it before you go on.",
  ),
  step("Continue", "Go on", "Opens the payment step. The court isn't yours yet.", {
    wait: "Pick a time and press Continue to go on.",
  }),
  step(
    ["How you'll pay", "Payment options"],
    "How you'll pay",
    "Pay at the court is confirmed at once. With GCash or Maya, the court is held while you send the money and upload the receipt.",
  ),
  step("Note for the venue (optional)", "Note", "Anything the front desk should know.", {
    example: "We need to rent 2 paddles.",
  }),
  step(
    "Your details",
    "Your details",
    "Only when you book without an account. The venue finds your booking with these, and we email you the code.",
  ),
  step(
    "Review and confirm",
    "Check and confirm",
    "CourtFlex checks the time and price once more, then the court is booked.",
  ),
];

const court = [
  step("@title", "One court", "Its photos, price, hours and the venue it belongs to."),
  step("Date", "Day", "The day you want to play."),
  step("Length", "How long", "1, 1.5 or 2 hours. Only times that are free for that long are shown."),
  step("Start times on*", "Start time", "Tap a time to choose it. The price is beside it."),
  step("Rates per hour", "Prices", "Some hours or days cost more or less."),
  step("When the lights are on", "Opening hours", "When you can play here."),
  step(
    "Book this court",
    "Book",
    "Opens the booking with this court chosen. You see the total before you confirm.",
  ),
];

const bookings = [
  step("@title", "My bookings", "Every court you reserved."),
  step(["Upcoming tab"], "Upcoming", "Tap one for its code. You show that at the front desk."),
  step(["Past tab"], "Past", "Where you played before. Handy to book the same place again."),
  step(["Cancelled tab"], "Cancelled", "Bookings that you or the venue cancelled."),
  step("My payments", "My payments", "What you paid and to whom."),
  step("Book a court", "Book a court", "Find a place and pick a time."),
];

const booking = [
  step("@title", "Your booking", "The court, the day and the time."),
  step("Court pass*", "Your court pass", "Show this code when you arrive. The staff scan it or type it in."),
  step(
    ["Complete your payment", "Payment"],
    "Pay first",
    "Send the exact amount, then upload the screenshot. Do both before the time runs out, or the court is released.",
  ),
  step(
    "Upload the receipt",
    "Receipt",
    "A clear screenshot that shows the amount and the reference number. The venue checks it.",
  ),
  step("Payment details", "Payment", "The price, what you paid and what's left to pay."),
  step(["Call venue", "Court page"], "The venue", "Call them, or see where it is."),
  step("Cancellation", "Cancel", "Until when you can cancel here. After that, call the venue."),
];

const matches = [
  step("@title", "Your matches", "Every game you play, played or keep the score for."),
  step("Log a match", "Log a match", "Start a new match and keep the score on your phone."),
  step(
    "Needs your confirmation",
    "Needs you",
    "Check these scores. Confirm them if they're right, or dispute them. After 48 hours they become official.",
  ),
  step("Show matches from one place", "Where it was", "Only open play, tournament or club games."),
  step("Search matches", "Search", "Type a player's name or a place."),
  step("Live now", "Live now", "Matches being played. Tap one to follow or score it."),
  step("Recent", "Recent", "Finished matches with their scores."),
  step("See my stats", "My stats", "Your rating, record and form."),
];

const stats = [
  step("@title", "Player stats", "How this player is doing."),
  step("Rankings", "Rankings", "The place in the barangay, city, province and country."),
  step(
    "Ratings",
    "Ratings",
    "One for singles and one for doubles. Only confirmed competitive matches change them.",
  ),
  step("Record", "Record", "Wins, losses and the last results."),
  step(
    ["Doubles rating over time", "Singles rating over time"],
    "Over time",
    "How the rating moved after each match.",
  ),
  step("Recent matches", "Recent matches", "Tap one to see the score."),
];

const rankings = [
  step("@title", "Rankings", "Who leads in each place. There's one list for doubles and one for singles."),
  step("Where", "Place", "Type a barangay, city or province to see its own list.", {
    example: "Quezon City",
  }),
  step(["Doubles", "Singles"], "Doubles or singles", "Each has its own rating."),
  step("Top three leaderboard positions", "Top three", "Tap a player to see their stats."),
  step("Your position", "Your place", "Where you are in this list."),
  step(
    "Full standings",
    "Everyone else",
    "Rating, record and how they moved this week. Provisional means they haven't played enough rated matches yet.",
  ),
];

const clubs = [
  step("@title", "Clubs", "Groups that play together. Members often pay less."),
  step("Search clubs", "Search", "Type a club's name."),
  step("City*", "City", "Only clubs in one city."),
  step("Find a club near you", "Open a club", "Tap a card to see its sessions, rules and how to join."),
  step("Start a club", "Start your own", "For organizers. CourtFlex checks each new club first."),
];

const club = [
  step("@title", "This place", "What it's about, and everything you can do here."),
  step(["Join", "Join club"], "Join", "Fill in a short form. Some clubs approve each member first."),
  step("Book a court", "Book a court", "See the free hours and pick one."),
  step(["Sessions tab"], "Sessions", "Open play here. Tap one to register."),
  step("When", "When", "Choose between what's coming and what's over."),
  step(["Members tab"], "Members", "Who plays here."),
  step(["About tab"], "About", "Rules, address, contact and prices."),
  step(["Statistics tab"], "Statistics", "How much is played here, and who plays most."),
  step("Leave club", "Leave", "You can ask to join again later."),
];

const joinClub = [
  step("@title", "Join this club", "A few short steps. Only the club's admins see your answers."),
  step(["Full name", "Email", "Mobile number"], "About you", "Use the name you'll sign with at the end."),
  step(["Date of birth", "Gender"], "More about you", "The club keeps this private."),
  step(
    "Emergency contact",
    "Emergency contact",
    "Who the club calls if you get hurt. Other players never see it.",
  ),
  step(["Your level", "Rating"], "Your level", "Pick what feels closest. It helps to give you fair games."),
  step("How you play", "How you play", "Your hand, and when you usually play."),
  step("Membership plan", "Plan", "What it costs, how long it lasts and what you get."),
  step(
    "How you'll pay",
    "Pay",
    "You pay the club, not CourtFlex. Your membership starts when an admin confirms it.",
  ),
  step("Agreement and signature", "Agreement", "Read it to the end, then tick the box."),
  step("How you'd like to sign", "Sign", "Draw your name or type it, exactly as in the first step."),
  step(["Next step"], "Go on", "Checks this step and opens the next one.", {
    wait: "Press Next step in the form to go on.",
  }),
];

const membership = [
  step("@title", "Your membership", "Where your application or membership is now."),
  step(["Membership progress", "You're in."], "Progress", "Application, payment, then you're in."),
  step(
    "Membership payment",
    "Payment",
    "Send the exact amount, then upload the receipt. The club checks it, usually within a day.",
  ),
  step(["Find a session", "Club page"], "Next", "Join a session, or see what's new in the club."),
];

const me = [
  step("@title", "Your account", "Your profile, sessions and clubs in one place."),
  step("Your profile", "Your card", "What others see: your name, photo and level."),
  step("Edit profile", "Edit profile", "Change your name, photo, level, home place and who can see you."),
  step("Notifications", "Notifications", "Choose what we tell you about, in the app or by email."),
  step("Player shortcuts", "Shortcuts", "Tournaments, rankings, your stats and your matches."),
  step("Coming up", "Coming up", "Sessions you registered for."),
  step("My clubs", "My clubs", "The clubs you belong to, and until when."),
  step("Sign out", "Sign out", "Do this on a phone or computer that isn't yours."),
];

const profile = [
  step("@title", "Your player card", "How you show up in matches, sessions and rankings."),
  step("How you show up", "Photo and name", "A clear photo helps people find you on court."),
  step("Name other players see", "Name", "On match lists and rankings."),
  step("Avatar frame", "Frame", "The ring around your photo. Just for looks."),
  step("How you play", "How you play", "Hosts use this to put you in fair games."),
  step("Level", "Level", "Be honest here: it decides who you play with."),
  step(
    ["You play", "Preferred times"],
    "Format and times",
    "Singles, doubles or both, and when you're usually free.",
  ),
  step("Who can see your card", "Who can see you", "Everyone, only your clubs, or only you."),
  step("Save profile", "Save", "Your card changes right away."),
  step(
    "Home location",
    "Home place",
    "Your barangay decides in which rankings you count. It has its own Save button.",
  ),
];

const payments = [
  step(
    "@title",
    "My payments",
    "Everything you paid through CourtFlex, newest first: courts, sessions, tournaments and club dues.",
  ),
  step("My bookings", "My bookings", "Open a booking to pay what's left or to see its code."),
];

const findBooking = [
  step("@title", "Find your booking", "For bookings made without an account. It works for the others too."),
  step("Booking code", "Booking code", "It is in the email you got, and starts with BK.", {
    example: "BK-7K2M9QXA",
  }),
  step("Email address", "Email", "The same one you used for the booking."),
  step("Find booking", "Open it", "Shows your code, the payment, and how to cancel."),
];

const join = [
  step(
    "@title",
    "How do you use CourtFlex?",
    "Pick the one that fits. Players and organizers can be the same person.",
  ),
  step("I'm here to play", "Players", "Free. Book courts, join games and see your rating."),
  step("I manage a court", "Venue owners", "Put your courts online, take bookings and run your front desk."),
  step(
    "I run the games",
    "Organizers",
    "Run a club, sessions and tournaments. We check each application first.",
  ),
  step("Book as a guest", "Only once?", "Book a court without an account."),
];

const joinOwner = [
  step("@title", "List your venue", "Three short steps: your account, your venue and your courts."),
  step(["Your full name", "Email"], "You", "You sign in with this email. We send a code there to check it."),
  step("Send code", "Confirm your email", "Press this, then type the 6 digits from the email."),
  step(["Password", "Confirm password"], "Password", "At least 8 characters, with a letter and a number."),
  step("Venue name", "Venue name", "As players know it."),
  step("Map: tap your venue*", "On the map", "Tap the exact spot. The address below follows it."),
  step("Street, building or landmark", "Address", "What helps people find the door."),
  step("Number of courts", "Courts", "How many you have now. You can add more later."),
  step(["Venue mobile number", "Venue email (optional)"], "Contact", "Players call this number."),
  step("Courts are", "Indoor or outdoor", "The same for all of them. Change it for each court later."),
  step(["Opens", "Closes"], "Hours", "When players can book. You can set each day later."),
  step("Rate per hour", "Price", "What one hour costs. You can add other prices for busy hours later."),
  step(["Next step"], "Go on", "Checks this step and opens the next one.", {
    wait: "Press Next step in the form to go on.",
  }),
  step("Create venue", "Create your venue", "Your venue goes online and your free trial starts."),
];

const joinOrganizer = [
  step("@title", "Become an organizer", "One form. An Admin reads it before your account opens."),
  step(["Full name", "Mobile number"], "You", "Your real name, and a number we can reach you on."),
  step(["Email", "Send code"], "Email", "You sign in with this. We send a code there to check it."),
  step(["Password", "Confirm password"], "Password", "At least 8 characters, with a letter and a number."),
  step(
    "I agree to the CourtFlex organizer terms*",
    "The terms",
    "Honest listings, fair play, and the rules of the venues.",
  ),
  step("Send my application", "Send it", "You can sign in as soon as it's approved."),
  step("What we check", "What we check", "What the Admin looks at."),
];

const onboarding = [
  step("@title", "Your player profile", "Three quick steps, then you can play."),
  step("Name other players see", "Name", "On match lists and rankings."),
  step("Your level", "Level", "Pick what feels closest. You can change it any time."),
  step(
    ["City or municipality", "Home location", "Barangay"],
    "Home",
    "Used for courts near you and your local rankings. Others see your city only.",
  ),
  step(
    ["You play", "Usually free (optional)"],
    "How you play",
    "Singles, doubles or both, and when you're free.",
  ),
  step("Who can see your profile and games", "Who can see you", "Everyone, only your clubs, or only you."),
  step("Next", "Go on", "Opens the next step.", { wait: "Press Next in the form to go on." }),
  step("Start playing", "Done", "Saves it and opens your home."),
];

const register = [
  step("@title", "Create your account", "Free for players. It takes about a minute."),
  step("Register as Player with Google", "Use Google", "Faster: there's no password to remember."),
  step("Full name", "Full name", "The name venues see on your bookings."),
  step("Email address", "Email", "For signing in and your booking codes. We send a code there to check it."),
  step("Gender*", "Gender", "Chooses your first picture. You can change that later."),
  step(
    ["Password", "Confirm password"],
    "Password",
    "At least 8 characters, with a letter and a number. Type the same one twice.",
  ),
  step(
    "Verification code",
    "Code",
    "The 6 digits from the email. Look in your spam folder too. It works for 15 minutes.",
  ),
  step(["Continue", "Verify my email"], "Go on", "Checks this step and opens the next one.", {
    wait: "Fill it in and press the button to go on.",
  }),
  step("Create my account", "Finish", "Then sign in with your email and password."),
];

const login = [
  step(
    "@title",
    "Sign in",
    "One page for everyone: players, organizers, owners, staff and admins. You go to your own area.",
  ),
  step("Email address", "Email", "The one you signed up with."),
  step("Password", "Password", "The eye shows what you typed."),
  step("Forgot password?", "Forgot it?", "We email you a link to choose a new one."),
  step("Continue with Google", "Google", "Use this if you signed up with Google."),
  step("Join CourtFlex*", "New here?", "Make a free account, list your venue, or apply as an organizer."),
];

const gate = [
  step("@title", "Your picture", "The default player picture you start with."),
  step(["Male*", "Female*"], "Choose one", "You can change your picture later in your profile."),
  step("Save and continue", "Go on", "Takes you back to where you were going."),
];

const board = [
  step(
    "@title",
    "Live board",
    "This session as it happens. It changes by itself, so leave it open on a TV or phone.",
  ),
  step("Courts", "Courts", "Who plays where, with the score."),
  step("Up next", "Up next", "Get ready when you see your name here."),
  step("In line", "In line", "Who's waiting, in order."),
  step("Standings", "Standings", "Wins, losses and points so far."),
];

export const player: GuideSet = {
  pages: [
    { path: "/home", steps: home },
    { path: "/login", steps: login },
    { path: "/register", steps: register },
    {
      path: "/forgot-password",
      steps: [
        step("@title", "Forgot your password?", "We send you a link to choose a new one."),
        step("Email", "Email", "The one you sign in with."),
        step(
          "Send reset link",
          "Send it",
          "Then open the email and press the link. Look in your spam folder too.",
        ),
      ],
    },
    {
      path: "/reset-password",
      steps: [
        step("@title", "Choose a new password", "You came here from the link in your email."),
        step(
          ["New password", "New password again"],
          "New password",
          "At least 8 characters, with a letter and a number. Type the same one twice.",
        ),
        step("Save password", "Save", "Then sign in with it."),
      ],
    },
    {
      path: "/verify",
      steps: [
        step("@title", "Check your email", "This shows that the email is really yours."),
        step("Code", "Code", "The 6 digits from the email. Look in your spam folder too."),
        step("Send a new code", "Nothing came?", "Sends another one. Only the newest code works."),
      ],
    },
    { path: "/onboarding", steps: onboarding },
    { path: "/welcome/gender", steps: gate },
    { path: "/courts", steps: courts },
    { path: "/courts/:court", video: films.book, steps: court },
    { path: "/venues/:slug/book", video: films.book, steps: bookVenue },
    { path: "/venues/:slug", steps: club },
    { path: "/find-booking", steps: findBooking },
    { path: "/join", steps: join },
    { path: "/join/owner", steps: joinOwner },
    { path: "/join/organizer", steps: joinOrganizer },
    { path: "/matches", steps: matches },
    { path: "/matches/new", video: films.match, steps: newMatch },
    { path: "/matches/:match", steps: match },
    { path: "/open-play/:session/matches/:match", steps: match },
    {
      path: "/open-play/:slug/matches",
      steps: [
        step("Active & upcoming matches*", "Matches", "Who plays now and who's next, with the scores."),
        step("Waiting queue*", "Waiting", "The players in line, in order."),
        step("Session standings", "Standings", "Wins, losses and points so far."),
        step(
          ["Refresh", "Share"],
          "Refresh and share",
          "Look for changes now, or send this page to a friend.",
        ),
      ],
    },
    { path: "/live/:slug", steps: board },
    { path: "/sessions/:session/report", steps: eventReport },
    { path: "/tournaments/:slug/report", steps: eventReport },
    {
      path: "/tournaments/:slug/bracket",
      steps: [
        step("@title", "The bracket", "Who plays whom, up to the final."),
        step(["Zoom out", "Zoom in"], "Zoom", "Make it smaller or larger. Drag to move around."),
        step("M1*", "A match", "The two sides, the court and the score. Tap it for more."),
        step(
          ["Refresh", "Share"],
          "Refresh and share",
          "Look for changes now, or send this page to a friend.",
        ),
      ],
    },
    {
      path: "/tournaments",
      steps: tournamentList(
        "Run by venues, clubs and organizers. Results count for your rating. Tap one to see it and enter.",
      ),
    },
    { path: "/tournaments/:slug", steps: tournament },
    { path: "/rankings", steps: rankings },
    { path: "/players/:player", steps: stats },
    { path: "/feed", steps: feed },
    { path: "/feed/:post", steps: feedPost },
    { path: "/feedback", steps: feedback },
    { path: "/umpire", steps: umpire },
    { path: "/bookings", steps: bookings },
    { path: "/bookings/:booking", steps: booking },
    { path: "/clubs", steps: clubs },
    { path: "/clubs/community/:slug/join", video: films.join, steps: joinClub },
    { path: "/clubs/community/:slug/membership", steps: membership },
    { path: "/clubs/:type/:slug", steps: club },
    { path: "/me", steps: me },
    { path: "/me/profile", steps: profile },
    { path: "/me/payments", steps: payments },
    { path: "/me/notifications", steps: notifications },
  ],
  sheets: [...eventSheets],
};
