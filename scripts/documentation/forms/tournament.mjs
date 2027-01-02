import { day, formFilm } from "./forms.mjs";

const f = formFilm("form-tournament", {
  title: "Create a tournament",
  about: "Eight short steps, and how to change it afterwards.",
});
const { ui, chapter, beat, field, button, link, choice, text, part } = f;
const next = (until) => ui.click(button("Next"), 700, until);
const at = (hour, days = 14) => new Date(+day(days, hour) + 8 * 3_600_000).toISOString().slice(0, 16);

chapter("Create it");
await f.as("owner@example.test", "Signed in as the venue owner", "/owner/v/riverside/tournaments/new");
await beat(
  "Step 1: Event",
  "Open Tournaments and start a new one. Give it a name, and say who can find it.",
  async () => {
    await ui.type(field("Name"), "Riverside Doubles Cup");
    await ui.look(text("Who can find and enter it"));
  },
);
await beat(
  "Step 2: When",
  "Set when it starts and ends, with time for the final. Then set when registration closes.",
  async () => {
    await next(field("Starts"));
    await ui.look(field("Starts"));
    await ui.set(field("Starts"), at(8));
    await ui.set(field("Ends"), at(18));
    await ui.set(field("Registration closes"), at(20, 12));
    await ui.look(field("Ends"), field("Registration closes"));
  },
);
await beat(
  "Step 3: Courts",
  "Tick the courts you play on. More courts means more matches at the same time.",
  async () => {
    await next(choice("Court 1"));
    await ui.click(choice("Court 1"), 250);
    await ui.click(choice("Court 2"), 250);
  },
);
await beat(
  "Step 4: Players",
  "One draw puts everyone together. Several divisions split them by level or category. Then choose doubles or singles, and how many teams.",
  async () => {
    await next(field("Teams"));
    await ui.look(choice("Several divisions"));
    await ui.type(field("Teams"), "8");
  },
);
await beat(
  "Step 5: Format",
  "Choose how the draw works. Single elimination is the shortest. Pools first gives everyone more games.",
  async () => {
    await next(text("Which matches each court takes"));
    await ui.look(text("Single elimination"));
  },
);
await beat("Step 6: Scoring", "Set the points, the number of games and the kind of scoring.", async () => {
  await next(part("Scoring"));
  await ui.look(part("Scoring"));
});
await beat(
  "Step 7: Payments",
  "Set the entry fee, or zero for free. Players pay you directly, and you confirm each payment.",
  async () => {
    await next(field("Entry fee per team"));
    await ui.type(field("Entry fee per team"), "400");
  },
);
await beat(
  "Step 8: Review",
  "Check everything. Edit takes you back to a step. Then press Open registration.",
  async () => {
    await next(button("Open registration"));
    await ui.look(text("Schedule and venue"));
    await ui.click(button("Open registration"), 1800, text("Riverside Doubles Cup"));
  },
);

chapter("Change it later");
await beat(
  "Edit",
  "Open the tournament and press Edit to change the name, dates, spots or fee.",
  async () => {
    await ui.click(link(/Riverside Doubles Cup/), 900, button("Edit"));
    await ui.click(button("Edit"), 700, field("Name"));
    await ui.type(field("Teams"), "16");
  },
);
await beat(
  "Save the changes",
  "Press Save changes. Most of it is fixed once the draw is made, so check it before you start.",
  async () => {
    await ui.click(button("Save changes"), 1000);
  },
);

await f.save();
