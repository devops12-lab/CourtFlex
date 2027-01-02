import { day, formFilm } from "./forms.mjs";

const f = formFilm("form-closures", {
  title: "Court closures",
  about: "Close a court for a repair, a holiday or bad weather.",
});
const { ui, chapter, beat, field, button, text } = f;

chapter("Close a court");
await f.as("owner@example.test", "Signed in as the venue owner", "/owner/v/riverside/courts");
await beat("Closures", "At the bottom of the courts page you find Closures. Press Add closure.", async () => {
  await ui.look(text("Closures"));
  await ui.click(button("Add closure"), 600, field("Reason"));
});
await beat("Which court", "Choose the court. To close more than one, add a closure for each.", async () => {
  await ui.pick(field("Court"), { label: "Court 2" });
});
await beat("When", "Set the day, and the hours it's closed.", async () => {
  await ui.set(field("Date"), day(3, 9).toISOString().slice(0, 10));
  await ui.pick(field("From"), { label: "8:00 AM" });
  await ui.pick(field("Until"), { label: "12:00 PM" });
});
await beat("Why", "Write the reason. Your staff see it on the calendar.", async () => {
  await ui.type(field("Reason"), "Repainting the lines");
});
await beat(
  "Save it",
  "Press Add closure. If someone already booked that time, move or cancel their booking first.",
  async () => {
    await ui.click(button("Add closure"), 900, button(/^Remove/));
    await ui.look(text("Repainting the lines"));
  },
);

chapter("Open it again");
await beat(
  "Remove a closure",
  "Finished early? Remove the closure, and players can book that time again. To change the hours, remove it and add a new one.",
  async () => {
    await ui.click(button(/^Remove/), 600);
    await ui.click(button(/^Remove/), 900);
  },
);

await f.save();
