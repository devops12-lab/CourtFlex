import { formFilm } from "./forms.mjs";

const f = formFilm("form-walk-in", {
  title: "Walk-in booking",
  about: "Book a court for someone at the counter.",
});
const { ui, chapter, beat, field, button, choice, text } = f;

chapter("Book for someone at the desk");
await f.as("desk@example.test", "Signed in as front desk", "/staff/v/riverside/bookings");
await beat(
  "New walk-in",
  "Someone is at the counter and wants to play. Press New walk-in on Bookings or Today.",
  async () => {
    await ui.click(button("New walk-in"), 600, field("Date"));
  },
);
await beat(
  "Day and length",
  "Choose the day, then how long they play. After that you only see times that fit.",
  async () => {
    await ui.look(field("Date"), field("Length"));
  },
);
await beat("Which court", "Choose the court. The price per hour is beside each one.", async () => {
  await ui.click(field("Court"), 400);
  await ui.click(choice("Court 2"), 700);
});
await beat("Start time", "Tap a free time. Times in grey are taken or already over.", async () => {
  await ui.click(choice(/^8:00 PM/), 500);
});
await beat(
  "A CourtFlex player",
  "If they have an account, search by name or phone number and choose them. The booking then shows in their app.",
  async () => {
    await ui.click(choice("CourtFlex player"), 300);
    await ui.type(field("Find player"), "Ben");
    await ui.quiet(700);
    await ui.click(choice("Ben Reyes"), 400);
  },
);
await beat(
  "Or a guest",
  "No account? Choose Guest and type a name. A phone number helps if something changes.",
  async () => {
    await ui.click(choice("Guest"), 400, field("Guest name"));
    await ui.type(field("Guest name"), "Tomas Cruz");
    await ui.type(field("Phone (optional)"), "0917 000 0044");
  },
);
await beat(
  "Notes and booking",
  "Add a note for your team if you like. Then press Create booking, and the court is theirs.",
  async () => {
    await ui.type(field("Notes (optional)"), "Renting 2 paddles");
    await ui.click(button("Create booking"), 1400);
  },
);
await beat(
  "Take the payment",
  "Take the payment from the booking, now or when they arrive. The video about payments shows how.",
  async () => {
    await ui.quiet(500);
    await ui.look(text("Tomas Cruz"));
  },
);

await f.save();
