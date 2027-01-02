import { formFilm } from "./forms.mjs";

const f = formFilm("form-club", {
  title: "Start and update a club",
  about: "Send in a new club in four steps, and keep its page up to date.",
});
const { ui, chapter, beat, field, button, tab, text } = f;
const next = (until) => ui.click(button("Next step"), 600, until);

chapter("Start a club");
await f.as("ana@example.test", "Signed in as an organizer", "/organizer/clubs/new");
await beat(
  "Step 1: The club",
  "Open Clubs and press Start a club. Type its name, and one line that says what it's like.",
  async () => {
    await ui.type(field("Club name"), "Pasig Night Owls");
    await ui.type(field("One line about the club"), "Late doubles for people who work days");
  },
);
await beat(
  "Photos and about",
  "Add a logo and a wide photo now or later. Then tell people when you play and who's welcome.",
  async () => {
    await ui.look(text("Logo"));
    await ui.type(field("About the club"), "We play from eight in the evening. New players are welcome.");
  },
);
await beat(
  "Step 2: Where you play",
  "Add your city and province, so players nearby can find you. A phone or email helps them reach you.",
  async () => {
    await next(field("City or municipality"));
    await ui.type(field("City or municipality"), "Pasig");
    await ui.type(field("Province"), "Metro Manila");
    await ui.look(field("Contact phone (optional)"));
  },
);
await beat(
  "Step 3: House rules",
  "Let anyone join at once, or approve each person first. Say how late a player can cancel, and add your club rules.",
  async () => {
    await next(text("How people join"));
    await ui.look(text("How people join"), field("Players can cancel a session up to"));
    await ui.type(field("Club rules (optional)"), "Be on time, and share the courts.");
  },
);
await beat(
  "Step 4: Joining and payments",
  "New members sign the agreement, so change it to fit your club. Then choose how they pay. The money goes to you.",
  async () => {
    await next(field("Membership agreement"));
    await ui.look(field("Membership agreement"), text("In person"));
  },
);
await beat(
  "Send it in",
  "Press Send for review. CourtFlex checks every new club, and you're told when it's approved.",
  async () => {
    await ui.click(button("Send for review"), 1500);
  },
);

chapter("Update your club");
await f.open("/organizer/clubs/community/riverside-regulars/manage");
await beat("Open Details", "To change something later, open the club and go to Details.", async () => {
  await ui.click(tab(/Details/), 700, field("One line about the club"));
});
await beat(
  "Save the changes",
  "It's the same form on one page. Change what you need, then press Save details.",
  async () => {
    await ui.type(field("One line about the club"), "Friendly doubles, four nights a week");
    await ui.click(button("Save details"), 1000);
  },
);

await f.save();
