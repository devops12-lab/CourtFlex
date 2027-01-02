import { formFilm } from "./forms.mjs";

const f = formFilm("form-courts", {
  title: "Courts and prices",
  about: "Add a court, then set its photos, opening hours and rates.",
});
const { ui, chapter, beat, field, button, choice, text, tab, toast } = f;
const COURTS = "/owner/v/riverside/courts";

chapter("Add a court");
await f.as("owner@example.test", "Signed in as the venue owner", COURTS);
await beat(
  "The courts page",
  "These are the courts players can book. Press Add court for a new one. Your plan says how many you can have.",
  async () => {
    await ui.click(button("Add court"), 600, field("Name"));
  },
);
await beat(
  "Name and code",
  "Name is what players see. The code is a short label for your calendar.",
  async () => {
    await ui.type(field("Name"), "Court 5");
    await ui.type(field("Code"), "C5");
  },
);
await beat(
  "Kind of court",
  "Say if it's outdoor or indoor, and what the floor is made of. Players filter on this.",
  async () => {
    await ui.click(choice("Indoor or covered"), 300);
    await ui.look(field("Surface"));
  },
);
await beat(
  "Price and status",
  "The base rate is the normal price for one hour. Only an active court can be booked.",
  async () => {
    await ui.type(field("Base rate per hour"), "450");
    await ui.look(field("Status"));
  },
);
await beat(
  "Save the court",
  "Press Add court. It starts with the same opening hours as your other courts.",
  async () => {
    await ui.click(button("Add court"), 1200, text("Court 5"));
    await ui.look(text("Court 5"));
  },
);

chapter("Change a court");
await beat("Open a court", "Open a court to change it. Each tab has its own Save button.", async () => {
  await ui.click(text("Court 5"), 1000, tab(/Details/));
  await ui.look(tab(/Details/), tab(/Photos/), tab(/Opening hours/), tab(/Rates/));
});
await beat(
  "Opening hours",
  "Under Opening hours, choose when it can be booked on each day. Set Monday first, then copy it to every day.",
  async () => {
    await ui.click(tab(/Opening hours/), 600, button("Copy Monday to every day"));
    await ui.click(button("Copy Monday to every day"), 400);
    await ui.click(button(/^Save.*hours/), 900);
  },
);
await beat(
  "Rates for busy hours",
  "Under Rates, add another price for busy hours. Choose the days, the hours and the price.",
  async () => {
    await ui.click(tab(/Rates/), 600, button(/^Add/));
    await ui.click(button(/^Add/), 500, field("Rate 1 per hour"));
    await ui.look(field("Rate 1 days"), field("Rate 1 from"));
    await ui.type(field("Rate 1 per hour"), "700");
  },
);
await beat(
  "Save the rates",
  "Save the rates. New bookings use them. Bookings you already have keep their price.",
  async () => {
    await ui.click(button("Save rates"), 900, toast(/New bookings use them/));
  },
);

await f.save();
