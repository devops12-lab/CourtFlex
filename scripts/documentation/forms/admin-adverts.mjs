import { formFilm } from "./forms.mjs";

const f = formFilm("form-admin-adverts", {
  title: "Adverts and announcements",
  about: "Publish an advert in the feed, and a banner for everyone.",
});
const { ui, chapter, beat, field, button, text } = f;

chapter("Advertisements");
await f.as("admin@example.test", "Signed in as an admin", "/admin/advertisements");
await beat(
  "New advertisement",
  "Adverts show in the community feed and on the home page. Press New advertisement.",
  async () => {
    await ui.click(button("New advertisement"), 700, field("Headline"));
  },
);
await beat(
  "Headline and message",
  "Write a short headline, then the full message people read in the feed.",
  async () => {
    await ui.type(field("Headline"), "Night play under the lights");
    await ui.type(field("Post message"), "Riverside Courts is open until 11 PM, Monday to Thursday.");
  },
);
await beat("Photo", "Upload a photo, or start from one of the samples. A wide photo fits best.", async () => {
  await ui.click(button(/sample|Night|Court|Paddle/i), 500);
});
await beat("Name and button", "Say who it's from, and where the button goes.", async () => {
  await ui.type(field("Sponsor / Advertiser label"), "Riverside Courts");
  await ui.type(field("Button link"), "/venues/riverside");
});
await beat(
  "When it runs",
  "Publish it now or choose a day. Set an end if it should stop by itself.",
  async () => {
    await ui.look(text("When to publish"), field("Ends"));
  },
);
await beat(
  "Publish",
  "Publish it. It's posted as CourtFlex Official, so your own name isn't shown.",
  async () => {
    await ui.click(button(/^(Publish|Create|Post|Save)/), 1500, text("Night play under the lights"));
  },
);
await beat("Change it later", "Edit changes it. Pause hides it until you start it again.", async () => {
  await ui.look(button(/^Edit/), button(/^Pause/));
});

chapter("Announcements");
await f.open("/admin/announcements");
await beat(
  "New announcement",
  "An announcement is a banner at the top of the app. Press New announcement.",
  async () => {
    await ui.click(button("New announcement"), 600, field("Title"));
  },
);
await beat(
  "What to say",
  "Write a short title and the message. Say what happens, and what people need to do.",
  async () => {
    await ui.type(field("Title"), "CourtFlex update tonight");
    await ui.type(field("Message"), "You can't book from 1 to 2 AM while we update.");
  },
);
await beat(
  "Who and when",
  "Choose who sees it and when it starts and ends. Leave both empty to start now, until you end it.",
  async () => {
    await ui.look(text("Who sees it"), text("Kind"), field("Starts"));
  },
);
await beat("Publish it", "Publish it. You can edit it or end it at any time.", async () => {
  await ui.click(button(/^Post announcement/), 1200, text("CourtFlex update tonight"));
  await ui.look(button("Edit"), button("End now"));
});

await f.save();
