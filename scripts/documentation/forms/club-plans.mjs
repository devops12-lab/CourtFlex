import { formFilm } from "./forms.mjs";

const f = formFilm("form-club-plans", {
  title: "Membership plans",
  about: "What people can join your club as, what it costs and what they get.",
});
const { ui, chapter, beat, field, button, tab, text } = f;

chapter("Add a plan");
await f.as(
  "ana@example.test",
  "Signed in as an organizer",
  "/organizer/clubs/community/riverside-regulars/manage",
);
await beat("The Plans tab", "Open your club and go to Plans. Press Add plan for a new one.", async () => {
  await ui.click(tab(/Plans/), 600, button("Add plan"));
  await ui.click(button("Add plan"), 600, field("Name"));
});
await beat(
  "Name and summary",
  "Give it a name players understand, and one line that says what members get.",
  async () => {
    await ui.type(field("Name"), "Yearly member");
    await ui.type(field("What members get"), "A whole year of sessions, for less.");
  },
);
await beat(
  "Price and length",
  "Set the price, or zero for a free plan. Then choose how long it lasts. Members renew when it ends.",
  async () => {
    await ui.type(field("Price"), "5000");
    await ui.pick(field("Lasts"), "365");
  },
);
await beat(
  "Discount",
  "Members can pay less for your sessions. The discount is taken off the fee when they sign up.",
  async () => {
    await ui.type(field("Discount on session fees (%)"), "20");
  },
);
await beat(
  "What's included",
  "List what's included. It shows as a short list on the plan's card.",
  async () => {
    await ui.click(button("Add a perk"), 400);
    await ui.type(f.page().getByPlaceholder("Half price on sessions").last(), "A club shirt");
  },
);
await beat("Save the plan", "Press Save plan. New members can choose it right away.", async () => {
  await ui.click(button("Save plan"), 900, text("Yearly member"));
  await ui.look(text("Yearly member"));
});

chapter("Change a plan");
await beat(
  "Edit a plan",
  "Press Edit on a plan to change it. Members you already have keep the terms they joined with.",
  async () => {
    await ui.click(button(/^Edit/), 600, field("Price"));
    await ui.type(field("Price"), "550");
  },
);
await beat(
  "Stop offering it",
  "To stop a plan, set Offer to new members to No. Members who have it keep it.",
  async () => {
    await ui.look(text("Offer to new members"));
    await ui.click(button("Save plan"), 900);
  },
);

await f.save();
