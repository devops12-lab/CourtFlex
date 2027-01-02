import { formFilm } from "./forms.mjs";

const f = formFilm("form-book-a-court", {
  title: "Book a court",
  about: "Pick a time, choose how to pay, and show your code at the desk.",
});
const { ui, chapter, beat, field, button, choice, text, page } = f;

chapter("Pick your time");
await f.as("p4@example.test", "Signed in as a player", "/venues/riverside/book");
await beat(
  "Pick a day",
  "Find a venue and press Book a court. First tap the day you want to play.",
  async () => {
    const days = page().getByRole("radiogroup", { name: "Date" }).getByRole("radio");
    const date = await days.nth(2).getAttribute("aria-label");
    await ui.click(days.nth(2), 900, page().locator("main h3").filter({ hasText: date }));
  },
);
await beat(
  "Pick a time",
  "Tap a free hour on the court you like. Tap the next hour too if you want to play longer.",
  async () => {
    // Four courts to a row, so this is Court 1 from 8 AM.
    const free = page().locator("main button:visible:enabled").filter({ hasText: "₱" });
    await ui.click(free.nth(32), 500);
    await ui.click(free.nth(36), 500);
  },
);
await beat(
  "Check your choice",
  "Your court, time and total are always on screen. Press Continue when it's right.",
  async () => {
    await ui.look(text("Your court"));
    await ui.click(button(/^Continue/), 900, text("How you'll pay"));
  },
);

chapter("Pay and confirm");
await beat(
  "How you'll pay",
  "Pay at the court is confirmed at once. With an e-wallet, the court is held while you send the money and upload the receipt.",
  async () => {
    await ui.look(choice(/GCash/));
    await ui.click(choice(/at the (court|venue|desk)/i), 400);
  },
);
await beat("A note", "Add a note if the front desk should know something.", async () => {
  await ui.type(field("Note for the venue (optional)"), "We need to rent 2 paddles.");
});
await beat(
  "Review and confirm",
  "Check everything once more, then confirm. CourtFlex checks that the time is still free before it's booked.",
  async () => {
    await ui.click(button(/^(Review|Continue)/), 900, button("Confirm booking"));
    await ui.click(button("Confirm booking"), 2000, text(/BK-/));
  },
);
await beat(
  "Your code",
  "This is your booking code. Show it at the desk when you arrive. You also find it under My bookings.",
  async () => {
    await ui.look(text(/BK-/));
  },
);
await beat(
  "Change of plans",
  "Can't make it? Open the booking and cancel it there, before the time the venue set. To play at another time, cancel this one and book again.",
  async () => {
    await f.open("/bookings");
    await ui.click(f.link(/Court \d/), 1200);
    await ui.look(text(/^Cancel/));
  },
);

await f.save();
