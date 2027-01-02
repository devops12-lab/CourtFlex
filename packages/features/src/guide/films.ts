import type { GuideFilm } from "./types";

/** The films about filling in forms. scripts/documentation/forms makes them. */
export const films = {
  staff: {
    file: "form-staff",
    title: "Staff accounts",
    about: "Create a manager, a front desk or an umpire, and change their role or sign-in later.",
  },
  courts: {
    file: "form-courts",
    title: "Courts and prices",
    about: "Add a court, set its opening hours and its rates, and change it later.",
  },
  closures: {
    file: "form-closures",
    title: "Court closures",
    about: "Close a court for repairs or an event, and open it again.",
  },
  walkIn: {
    file: "form-walk-in",
    title: "Walk-in booking",
    about: "Book a court for someone at the counter.",
  },
  payments: {
    file: "form-payments",
    title: "Payments and refunds",
    about: "Record a payment, and write down a refund or a correction.",
  },
  settings: {
    file: "form-venue-settings",
    title: "Venue settings",
    about: "Your venue profile, booking rules and the ways people can pay.",
  },
  match: {
    file: "form-match",
    title: "New match",
    about: "Pick the players and the rules, then start keeping score.",
  },
  tournament: {
    file: "form-tournament",
    title: "Create a tournament",
    about: "The eight steps, and changing the tournament afterwards.",
  },
  club: {
    file: "form-club",
    title: "Start and update a club",
    about: "Send in a new club, then keep its page up to date.",
  },
  plans: {
    file: "form-club-plans",
    title: "Membership plans",
    about: "Make a plan for your members and change it later.",
  },
  book: {
    file: "form-book-a-court",
    title: "Book a court",
    about: "Pick a day and time, choose how to pay and confirm.",
  },
  join: {
    file: "form-join-a-club",
    title: "Join a club",
    about: "The four steps of the join form.",
  },
  users: {
    file: "form-admin-users-and-plans",
    title: "Users and plans",
    about: "Add a person, change an account, and make a subscription plan.",
  },
  adverts: {
    file: "form-admin-adverts",
    title: "Adverts and announcements",
    about: "Publish an advert and an announcement, and change them later.",
  },
} satisfies Record<string, GuideFilm>;
