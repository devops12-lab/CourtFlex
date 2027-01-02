import { formFilm } from "./forms.mjs";

const f = formFilm("form-join-a-club", {
  title: "Join a club",
  about: "The four steps of the join form, and what happens next.",
});
const { ui, chapter, beat, field, button, choice, text } = f;
const next = (until) => ui.click(button("Next step"), 700, until);

chapter("Fill in the form");
await f.as("p5@example.test", "Signed in as a player", "/clubs/community/riverside-regulars/join");
await beat(
  "Step 1: Your details",
  "Open the club's page and press Join club, or Apply to join. Check your name and fill in your mobile number, birthday and gender. Only the club's admins see this.",
  async () => {
    await ui.type(field("Full name"), "Felix Ong");
    await ui.type(field("Mobile number"), "09170000055");
    await ui.set(field("Date of birth"), "1992-04-18");
    await ui.pick(field("Gender"), { label: "Male" });
  },
);
await beat("Emergency contact", "Add someone the club can call if you get hurt.", async () => {
  await ui.type(field("Their name"), "Grace Ong");
  await ui.type(field("Their mobile number"), "09170000056");
});
await beat(
  "Step 2: How you play",
  "Pick the level that feels closest, so you get fair games. Then your hand, why you play, and when.",
  async () => {
    await next(text("Your level"));
    await ui.click(choice(/Intermediate/), 300);
    await ui.pick(field("Playing hand"), { index: 1 });
    await ui.pick(field("You mostly play for"), { index: 1 });
    await ui.click(choice(/evening/i), 300);
  },
);
await beat(
  "Step 3: Your plan",
  "Choose a plan. The card says what it costs, how long it lasts and what you get.",
  async () => {
    await next(text("Monthly regular"));
    await ui.click(choice("Monthly regular"), 400);
  },
);
await beat("How you'll pay", "Then choose how you pay. You pay the club, not CourtFlex.", async () => {
  await ui.click(choice("In person"), 400);
});
await beat(
  "Step 4: Agreement",
  "Read the agreement to the end and tick the box. Then sign with your full name, exactly as in step one.",
  async () => {
    await next(text("Agreement and signature"));
    await ui.click(f.page().locator("main label:has(input[type=checkbox])").first(), 300);
    await ui.click(choice("Type your name"), 400);
    await ui.type(field("Type your full name to sign"), "Felix Ong");
  },
);
await beat("Send it", "Send your application.", async () => {
  await ui.click(
    button(/^Send application/),
    1800,
    f.page().getByRole("heading", { name: "Monthly regular" }),
  );
});

chapter("What happens next");
await beat(
  "Your membership",
  "This page shows where you are. The club checks your form and your payment. Once both are done, you're in.",
  async () => {
    await ui.quiet(700);
    await ui.look(
      f.page().locator("main h1").first(),
      f.page().getByRole("heading", { name: "Monthly regular" }),
    );
  },
);

await f.save();
