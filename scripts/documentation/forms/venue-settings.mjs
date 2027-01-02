import { formFilm } from "./forms.mjs";

const f = formFilm("form-venue-settings", {
  title: "Venue settings",
  about: "Your venue profile, your booking rules and the ways people can pay.",
});
const { ui, chapter, beat, field, button, text } = f;

chapter("Profile and booking rules");
await f.as("owner@example.test", "Signed in as the venue owner", "/owner/v/riverside/settings");
await beat(
  "Venue profile",
  "At the top is what players see about your venue: the name, one line about it, photos, contact and address.",
  async () => {
    await ui.look(field("Venue name"));
    await ui.type(field("One line about the venue"), "Four covered courts beside the river");
  },
);
await beat(
  "Who can book",
  "Under Bookings, turn on the ways people can book: at the counter, in the app, or without an account.",
  async () => {
    await ui.look(
      text("Take walk-in bookings"),
      text("Take bookings in the app"),
      text("Let people book without an account"),
    );
  },
);
await beat(
  "How far ahead",
  "Say how many days ahead people can book, and until when they can cancel in the app.",
  async () => {
    await ui.look(field("Players can book up to"), field("Players can cancel a booking in the app up to"));
  },
);
await beat(
  "Your policy",
  "Write your cancellation policy and payment notes. Players read them before they book.",
  async () => {
    await ui.type(field("Cancellation policy"), "Cancel a day before for a full refund.");
    await ui.look(field("Payment notes"));
  },
);
await beat("Save", "Press Save settings. Players see the changes right away.", async () => {
  await ui.click(button("Save settings"), 1000);
});

chapter("Payment methods");
await beat(
  "Add a payment method",
  "Further down are your payment methods. Players need at least one e-wallet or bank account to pay in the app.",
  async () => {
    await ui.click(button("Add payment method"), 500, field("What players see"));
  },
);
await beat(
  "Your account",
  "Give it a name players understand and choose the type. Then fill in the account exactly as in your e-wallet.",
  async () => {
    await ui.type(field("What players see"), "Maya, front desk");
    await ui.pick(field("Type"), { label: "Maya" });
    await ui.type(field("Account name"), "Riverside Courts");
    await ui.type(field("Account number"), "0917 000 0002");
  },
);
await beat(
  "QR code and instructions",
  "Tell them what to write in the message, and upload your QR code if you have one.",
  async () => {
    await ui.type(field("Instructions"), "Put your booking code in the message.");
    await ui.look(text(/Offer this at checkout/));
  },
);
await beat(
  "Save the method",
  "Save it, and players can choose it right away. The money goes to you, not to CourtFlex.",
  async () => {
    await ui.click(button("Add method"), 1000, text(/^Maya, front desk/));
  },
);
await beat(
  "Change it later",
  "Press Edit to change it. Untick Offer this at checkout to hide it for a while.",
  async () => {
    await ui.click(button("Edit"), 500, field("What players see"));
    await ui.look(text(/Offer this at checkout/));
  },
);

await f.save();
