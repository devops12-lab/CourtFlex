import { formFilm } from "./forms.mjs";

const f = formFilm("form-staff", {
  title: "Staff accounts",
  about: "Give your manager, front desk and umpires their own sign-in, and change it later.",
});
const { ui, chapter, beat, field, button, choice, toast } = f;
// Shown as dots on screen the whole time.
const password = `Demo${Math.random().toString(36).slice(2, 8)}42`;

chapter("Create an account");
await f.as("owner@example.test", "Signed in as the venue owner", "/owner/v/riverside/staff");
await beat(
  "The staff page",
  "This page lists everyone who works at your venue. Press Create staff to add someone.",
  async () => {
    await ui.look(button("Create staff"));
    await ui.click(button("Create staff"), 600, field("Full name"));
  },
);
await beat(
  "What they do",
  "First choose what they do. A manager looks after the day, with bookings, payments and open play.",
  async () => {
    await ui.click(choice("Manager"), 300);
  },
);
await beat(
  "Front desk or umpire",
  "Front desk books walk-ins and takes payments. An umpire, or scorer, only keeps the score of matches.",
  async () => {
    await ui.look(choice("Front desk"));
    await ui.click(choice("Umpire / Scorer"), 300);
  },
);
await beat(
  "Name and email",
  "Then type their name and their email. They sign in with this email, so check the spelling.",
  async () => {
    await ui.type(field("Full name"), "Paolo Reyes");
    await ui.type(field("Email"), "paolo@example.test");
  },
);
await beat(
  "Password",
  "Set a first password. It needs at least 8 characters, with a letter and a number.",
  async () => {
    await ui.type(field("Password"), password);
  },
);
await beat(
  "Create it",
  "Press Create. No invite is needed. Give them the email and password yourself, and they can sign in right away.",
  async () => {
    await ui.click(button(/^Create .* account$/), 900, button(/^Manage Paolo/));
    await ui.look(button(/^Manage Paolo/));
  },
);

chapter("Change an account");
await beat("Open someone", "To change something later, open the person in the list.", async () => {
  await ui.click(button(/^Manage Paolo/), 700, button("Save role"));
});
await beat("Change the role", "Choose another role and press Save role. It counts right away.", async () => {
  await ui.click(choice("Front desk"), 300);
  await ui.click(button("Save role"), 900);
});
await f.open("/owner/v/riverside/staff");
await beat(
  "Forgot the password?",
  "If they forget their password, set a new one under Sign-in details. You can change the email here too.",
  async () => {
    await ui.click(button(/^Manage Paolo/), 700, field("New password"));
    await ui.type(field("New password"), `${password}7`);
  },
);
await beat(
  "Save it",
  "Saving signs them out everywhere, so give them the new details. If the person also plays on CourtFlex, they change their own password instead.",
  async () => {
    await ui.click(button("Save sign-in details"), 900, toast(/new details/));
  },
);
await f.open("/owner/v/riverside/staff");
await beat(
  "Someone leaves",
  "When someone stops working for you, press Remove from venue. They can't open your venue any more, and what they recorded stays.",
  async () => {
    await ui.click(button(/^Manage Paolo/), 700, button("Remove from venue"));
    await ui.look(button("Remove from venue"));
  },
);

await f.save();
