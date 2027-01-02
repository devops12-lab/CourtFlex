import { films } from "../films";
import type { GuideSet } from "../types";
import {
  clubSheets,
  eventSheets,
  feed,
  feedPost,
  feedback,
  manageClub,
  match,
  notifications,
  paymentMethod,
  step,
  tournament,
  tournamentList,
  tournamentWizard,
} from "./shared";

const dashboard = [
  step("@title", "Your dashboard", "The clubs, sessions and tournaments you run."),
  step(["Host session", "Start club"], "Start something", "Make an open play session, or a new club."),
  step("Your numbers", "At a glance", "How many clubs, sessions and tournaments you have."),
  step(
    "Receipts to confirm",
    "Receipts to confirm",
    "Players who say they paid. Check your account, then confirm. They aren't in until you do.",
  ),
  step("Clubs you run", "Your clubs", "Open one for its members, plans and payments."),
  step("More to run", "More", "Sessions, tournaments and your payment methods."),
  step("Organizer", "The menu", "Every part of your workspace. On a phone, More has the rest."),
];

const startClub = [
  step("@title", "Start a club", "About five minutes. CourtFlex checks it before it's listed."),
  step("Club name", "Name", "What players search for."),
  step("One line about the club", "One line", "On your card in the directory.", {
    example: "Friendly doubles every weeknight in Taguig",
  }),
  step(["Upload logo", "Upload cover image"], "Photos", "A logo and a wide photo. You can add them later."),
  step("About the club", "About", "Who it's for and how you play."),
  step(["City or municipality", "Province"], "Where", "So players nearby can find you."),
  step("Usual venue (optional)", "Usual venue", "Where you mostly play. You can still host at others."),
  step(["Contact phone (optional)", "Contact email (optional)"], "Contact", "How players reach you."),
  step("How people join", "How people join", "Let anyone in at once, or say yes to each person."),
  step(
    "Players can cancel a session up to",
    "Cancelling",
    "How late a player can still cancel. After that they have to message you.",
  ),
  step("Club rules (optional)", "Rules", "What you expect from members."),
  step(
    "Membership agreement",
    "Agreement",
    "New members read and sign this. Change the text to fit your club.",
  ),
  step(
    "How members pay for paid plans",
    "Payments",
    "In person, or your own GCash or Maya. The money goes to you.",
  ),
  step("Your club card", "Your card", "What players see. It changes while you type."),
  step(["Next step"], "Go on", "Checks this step and opens the next one.", {
    wait: "Press Next step in the form to go on.",
  }),
  step("Send for review", "Send", "You're told when it's approved. Then you can host sessions."),
];

const payments = [
  step("@title", "Where your fees go", "Players pay you directly. CourtFlex only keeps the record."),
  step(
    "Payment methods",
    "Payment methods",
    "Your GCash, Maya or bank account. Without one, your events take cash only.",
  ),
  step("Add", "Add one", "Fill in the account, and upload your QR if you have it."),
  step(
    "Received from your events",
    "What came in",
    "Fees of the events under your own name. Events of a club are in that club's payments.",
  ),
  step(["Today", "7 days", "30 days"], "Period", "The days you want to see."),
  step("Revenue", "Total", "What came in for that time, after refunds."),
  step("Payments", "Every payment", "Who paid, for what and how. Search or sort the list."),
];

export const organizer: GuideSet = {
  pages: [
    { path: "/organizer", steps: dashboard },
    {
      path: "/organizer/tournaments",
      steps: tournamentList("The tournaments you run. Open one for its entries, draw and scores."),
    },
    { path: "/organizer/tournaments/new", video: films.tournament, steps: tournamentWizard },
    { path: "/organizer/tournaments/:slug", steps: tournament },
    { path: "/organizer/matches/:match", steps: match },
    { path: "/organizer/open-play/:session/matches/:match", steps: match },
    {
      path: "/organizer/clubs",
      steps: [
        step("@title", "Clubs you run", "Only clubs you own or manage."),
        step("Clubs you run", "Open a club", "For its members, plans, payments and details."),
        step("Start a club", "Start a club", "A short form. CourtFlex checks it before it's listed."),
      ],
    },
    { path: "/organizer/clubs/new", video: films.club, steps: startClub },
    { path: "/organizer/clubs/:type/:slug/manage", video: films.club, steps: manageClub },
    { path: "/organizer/feed", steps: feed },
    { path: "/organizer/feed/:post", steps: feedPost },
    { path: "/organizer/payments", steps: payments },
    { path: "/organizer/feedback", steps: feedback },
    { path: "/organizer/notifications", steps: notifications },
    {
      path: "/organizer/profile",
      steps: [
        step("@title", "Your account", "Your name, photo and contact number."),
        step("Add photo", "Photo", "Players see it beside your sessions."),
        step(
          ["Full name", "Phone number", "Gender"],
          "Your details",
          "Your name shows as the host of your events.",
        ),
        step("Save details", "Save", "Nothing changes until you press this."),
        step("Your work", "Your work", "Shortcuts to everything you run."),
        step("Sign out", "Sign out", "Do this on a phone or computer that isn't yours."),
      ],
    },
  ],
  sheets: [...eventSheets, ...clubSheets],
};

/** The form for a payment method opens on the page, not in a panel. */
organizer.pages.find(({ path }) => path === "/organizer/payments")!.steps.push(...paymentMethod);
