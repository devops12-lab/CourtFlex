import { as, day, formFilm } from "./forms.mjs";

const f = formFilm("form-payments", {
  title: "Payments and refunds",
  about: "Record what you collected, and put it right when something changes.",
});
const { ui, chapter, beat, field, button, choice, text } = f;

const desk = as("owner");
const booking = await desk.post("/clubs/1/bookings/walk-in", {
  court_id: "1",
  starts_at: day(1, 18).toISOString(),
  ends_at: day(1, 19).toISOString(),
  guest_name: "Tomas Cruz",
  guest_phone: "0917 000 0044",
});

chapter("Record a payment");
await f.as("manager@example.test", "Signed in as a manager", `/staff/v/riverside/bookings/${booking.id}`);
await beat(
  "Open the booking",
  "Open the booking first. There you see the price, what was collected and what's still open.",
  async () => {
    await ui.look(text("Court fee"), text("Collected"));
  },
);
await beat(
  "How much",
  "Press Record payment when you have the money. The full amount is filled in. Type less only if your venue accepts part payments.",
  async () => {
    await ui.click(button("Record payment"), 600, field("Amount collected"));
    await ui.look(field("Amount collected"));
  },
);
await beat(
  "How they paid",
  "Choose how they paid. For an e-wallet, type the reference number from their receipt.",
  async () => {
    await ui.click(choice("GCash"), 400);
    await ui.type(field("Reference number (optional)"), "9012 345 678");
  },
);
await beat("Check it", "Press Review payment and check it once more. Then record it.", async () => {
  await ui.click(button("Review payment"), 500, button("Record payment"));
  await ui.click(button("Record payment"), 1400, button("Refund or correct"));
});

chapter("Refund or correct");
await beat(
  "Something changed",
  "Gave money back, or typed the wrong amount? A manager or the owner opens the booking and presses Refund or correct.",
  async () => {
    await ui.click(button("Refund or correct"), 600, field("Reason"));
  },
);
await beat(
  "What happened",
  "Money returned means you gave it back. Recorded wrong means the amount was never right.",
  async () => {
    await ui.look(choice("Recorded wrong"));
    await ui.click(choice("Money returned"), 300);
  },
);
await beat(
  "Amount and reason",
  "Type the amount and the reason. Both stay in the payment history.",
  async () => {
    await ui.type(field("Amount"), "100");
    await ui.type(field("Reason"), "Rained out, refunded in cash");
  },
);
await beat(
  "Record it",
  "Give the money back first. Then review and record the refund. The first payment stays in the history, with the refund under it.",
  async () => {
    await ui.click(button(/^Review/), 500, button("Record refund"));
    await ui.click(button("Record refund"), 1400, text(/Refunded/));
    await ui.look(text(/Refunded/));
  },
);

await f.save();
