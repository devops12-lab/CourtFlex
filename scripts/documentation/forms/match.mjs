import { formFilm } from "./forms.mjs";

const f = formFilm("form-match", {
  title: "New match",
  about: "Set up a match in a minute and keep the score live.",
});
const { ui, chapter, beat, field, button, part, page } = f;
const choose = (group, name) => part(group).getByText(name, { exact: true }).first();
const add = async (side, name) => {
  const box = page()
    .getByRole("main")
    .locator(`#portal-find-player-${side === "Side A" ? 0 : 1}`);
  await ui.type(box, name.split(" ")[0]);
  await ui.quiet(500);
  await ui.click(page().getByRole("button", { name: `Add ${name} to ${side}` }), 300);
};

/** Rallies nobody has to watch: who wins each one, 0 for the first side. */
const play = async (sides) => {
  for (const side of sides) {
    const tapped = await page()
      .getByRole("button", { name: /^Rally to/ })
      .nth(Number(side))
      .click({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (!tapped) break;
  }
  await page().waitForTimeout(800);
};

chapter("Set up the match");
await f.as("owner@example.test", "Signed in as the venue owner", "/owner/v/riverside/matches/new");
await beat(
  "The game",
  "Open Matches and press New match. First choose doubles or singles, and casual or competitive.",
  async () => {
    await ui.click(choose("Match type", "Singles"), 300);
    await ui.look(choose("Category", "Casual"));
  },
);
await beat(
  "Casual or competitive",
  "Casual is for fun. Competitive counts for ratings, once the result is confirmed.",
  async () => {
    await ui.look(choose("Category", "Competitive"));
  },
);
await beat(
  "Which court",
  "Staff choose the court it's played on. Without a court, you have to be one of the players yourself.",
  async () => {
    await ui.pick(field("Court"), { label: "Court 1" });
  },
);
await beat(
  "Who's playing",
  "Type at least two letters of a name and add the player. They need a CourtFlex account.",
  async () => {
    await add("Side A", "Ben Reyes");
    await add("Side B", "Carla Gomez");
  },
);
await beat(
  "How it's won",
  "Choose the points and the number of games. Side-out means only the serving side can score. With rally, every rally gives a point.",
  async () => {
    await ui.look(choose("Games", "Best of 3"));
    await ui.click(choose("Scoring", "Rally"), 300);
  },
);
await beat(
  "Serve and score",
  "Say who serves first, and who keeps the score. Only that person's screen counts. Everyone else can watch.",
  async () => {
    await ui.look(field("Who keeps score?"));
  },
);
await beat("Create it", "Check the summary and press Create match. The live scorer opens.", async () => {
  await ui.click(button("Create match"), 1800, button("Start match"));
});

chapter("Keep the score");
await beat("Start", "Press Start match when both sides are ready.", async () => {
  await ui.click(button("Start match"), 1200);
});
await beat(
  "Score a rally",
  "Tap the side that won the rally. The points and the serve follow by themselves. Wrong side? Press Undo.",
  async () => {
    await ui.click(button(/^Rally to/), 500);
    await ui.click(button(/^Rally to/), 500);
    await ui.click(button(/^Undo/), 500);
  },
);
await play("0010110100101000000000000");
await beat("Finish", "When a side has won, check the score and press Submit result.", async () => {
  await ui.click(button("Submit result"), 600, button("Submit result"));
  await ui.click(button("Submit result"), 1500);
});

await f.save();
