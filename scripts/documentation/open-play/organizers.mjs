/** Open Play for organizers, on a computer. */
import { as, bracket, checkIn, playBracket, playOut, register, session, soon, takeFees } from "./cast.mjs";
import { film, person } from "./recorder.mjs";

const { on, chapter, beat, save } = film("open-play-organizers", {
  screen: "desktop",
  title: "Open Play for organizers",
  about: "Host at a venue or at your own place, run the day and crown a champion.",
  ending: "You're ready to host",
  ending_about: "Press How it works on any Open Play page to take the tour.",
});

const organizer = as("ana");
const ME = "/organizer/sessions";
const me = await organizer.get("/me");

// Today's session at a place of the organizer's own, with sign-ups already in.
const { venue_id: _venue, court_ids: _courts, ...plain } = session(soon(), []);
const cup = await organizer.post("/open-play", {
  ...plain,
  organizer_type: "personal",
  organizer_id: String(me.id),
  venue_mode: "external",
  external_venue: {
    name: "San Roque Covered Court",
    address: "12 Mabini Street",
    barangay: null,
    city: "Marikina",
    province: null,
    map_url: null,
    latitude: null,
    longitude: null,
    instructions: null,
  },
  external_courts: [{ name: "Court 1" }, { name: "Court 2" }],
  title: "Weekend cup",
  capacity: 8,
  fee: "100.00",
  member_fee: "100.00",
  max_qualifying_games: 1,
  playoff_config: bracket(4, { host: true }),
});
await register(cup.id, ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"]);

const ana = await person("ana@example.test");
let page = ana;
await on(ana, "Signed in as an organizer");
const part = (name) => page.locator(`[data-guide="${name}"]`).filter({ visible: true }).first();
const choice = (group, name) => part(group).getByText(name, { exact: true }).first();
const button = (name, more = {}) =>
  page
    .getByRole("button", { name, ...more })
    .filter({ visible: true })
    .first();
const tab = (name) => page.getByRole("tab", { name }).first();
const dialog = () => page.getByRole("dialog").last();
const court = (name) => page.getByRole("article", { name });
const type = (ui, name, text) => ui.type(part(name).locator("input, textarea").first(), text);

// ── 1 ──
chapter("Host at a CourtFlex venue");
await page.goto(ME);
await part("New session").waitFor();
await beat(
  "Your sessions",
  "This is your organizer page. It lists every session you host. The filters show what's open, live or closed.",
  async (ui) => {
    await ui.quiet(700);
    await ui.look(part("session list"), part("session filters"));
  },
);
await beat(
  "New session",
  "Press the button to host a new one. It takes four steps: when, where, play and details.",
  async (ui) => {
    await ui.click(part("New session"), 800, part("Day"));
    await ui.look(part("form steps"));
  },
);
await beat(
  "Step 1: When",
  "First, when. Choose a day or pick a date, then when it starts and ends. Repeat makes the same session every week or two.",
  async (ui) => {
    await ui.click(choice("Day", "Tomorrow"), 250);
    await ui.look(part("Or pick a date"), part("Starts"), part("Repeat"));
  },
);
await beat(
  "Step 2: Where",
  "Next, where. For a CourtFlex venue, search for it and tap the free courts you want.",
  async (ui) => {
    await ui.click(part("Next"), 600, part("Where is it?"));
    await ui.look(part("Where is it?"));
    await ui.click(part("courts").locator("label").filter({ hasText: "Court 1" }).first(), 300);
  },
);
await beat(
  "Step 3: Play",
  "Then, how you play. Mix partners, fixed partners, winners stay or singles. Below it, choose who plays next and the points to win.",
  async (ui) => {
    await ui.click(part("Next"), 500, part("How do you want to play?"));
    await ui.look(part("How do you want to play?"), part("Who plays next?"), part("Points to win"));
  },
);
await beat(
  "Step 4: Details",
  "Last, the details. Name it, set the spots and your fee, then check it over.",
  async (ui) => {
    await ui.click(part("Next"), 500, part("Session name"));
    await type(ui, "Session name", "Riverside social");
    await type(ui, "Fee per player", "100");
    await ui.look(part("Spots"), part("Check it over section"));
  },
);
await beat(
  "Ask the venue",
  "Send it for approval. The venue answers first, because you're asking for their courts. You agree on the court rent with them. CourtFlex doesn't charge you.",
  async (ui) => {
    await ui.click(part("Publish"), 1200, page.getByText(/Waiting for/).first());
    await ui.look(page.getByText(/Waiting for/).first());
  },
);
const owner = await person("owner@example.test");
page = owner;
await on(owner, "Signed in as the venue owner");
await page.goto("/owner/v/riverside/open-play");
await part("Needs approval tab").waitFor();
await beat(
  "What the venue sees",
  "The venue finds your session under Needs approval. They approve it or turn it down, and you're told right away.",
  async (ui) => {
    await ui.quiet(600);
    await ui.click(part("Needs approval tab"), 600, page.getByText("Riverside social"));
    await ui.click(
      page.getByRole("link", { name: /Riverside social/ }).first(),
      800,
      button("Approve session"),
    );
    await ui.click(button("Approve session"), 1000, page.getByText(/^Approved/));
  },
);

// ── 2 ──
chapter("Host at your own place");
page = ana;
await on(ana, "Signed in as an organizer");
await page.goto(`${ME}/new`);
await part("Day").waitFor();
await choice("Day", "Tomorrow").click();
await part("Next").click();
await part("Where is it?").waitFor();
await beat(
  "Somewhere else",
  "Playing at a gym or a village court that isn't on CourtFlex? Choose Somewhere else. It needs no approval in the app, but do ask the place first.",
  async (ui) => {
    await ui.click(part("Where is it?").getByText("Somewhere else"), 500, part("Venue name"));
  },
);
await beat(
  "Name and address",
  "Type the venue's name, the complete address and the city. Barangay and province are optional.",
  async (ui) => {
    await type(ui, "Venue name", "San Roque Covered Court");
    await type(ui, "Complete address", "12 Mabini Street");
    await type(ui, "City or municipality", "Marikina");
  },
);
await beat(
  "Help players find it",
  "A Google Maps link helps players find it. Latitude and longitude put the exact spot on the map. In the directions, say which gate to use and where to park.",
  async (ui) => {
    await ui.look(part("Map link (optional)"), part("Latitude (optional)"));
    await type(ui, "Directions for players (optional)", "Use the blue gate. Park beside the chapel.");
  },
);
await beat(
  "Your courts",
  "Then name each court you'll use. Add another when you have more than one.",
  async (ui) => {
    await ui.look(part("Courts"));
    const add = part("Courts").getByRole("button", { name: /Add/ });
    await ui.click(add, 400);
    const names = part("Courts").locator("input");
    for (let i = 0; i < (await names.count()); i++)
      if (!(await names.nth(i).inputValue())) await ui.type(names.nth(i), `Court ${i + 1}`);
  },
);
await beat(
  "Finish with a bracket",
  "In step three, you can finish with a bracket. Choose how many teams get in. By stats means the best results from the first games go through.",
  async (ui) => {
    await ui.click(part("Next"), 500, part("Finish with a bracket?"));
    await ui.click(choice("Finish with a bracket?", "Top 4 teams"), 300);
    await ui.look(part("How do players get into the bracket?"), part("Games for each player first"));
  },
);
await beat(
  "Pick the teams yourself",
  "CourtFlex can make the bracket teams for you. Or choose I pick the teams, and pair the players yourself.",
  async (ui) => {
    await ui.click(part("Who makes the bracket teams?").getByText("I pick the teams"), 300);
    await ui.look(part("How it works"));
  },
);
await beat(
  "Your players, your rules",
  "In the details, choose who gets a spot, what happens when one opens up, and who can find it. Add your house rules and refund policy too.",
  async (ui) => {
    await ui.click(part("Next"), 500, part("Session name"));
    await ui.look(
      part("Rules (optional)"),
      part("Who gets a spot"),
      part("When a spot opens up"),
      part("Who can find and join it"),
    );
  },
);
await beat("Publish", "Press Publish, and players can join right away.", async (ui) => {
  await type(ui, "Session name", "Village games");
  await ui.click(part("Publish"), 1200, part("session actions"));
});
await beat(
  "Share it",
  "Share gives you a link to send to your players, and a live page anyone can watch. To change something later, press Edit session.",
  async (ui) => {
    await ui.look(button(/^Share/), page.getByRole("link", { name: "Edit session" }).first());
  },
);

// ── 3 ──
chapter("Players, fees and check-in");
await page.goto(`${ME}/${cup.id}/run`);
await button("Open check-in").waitFor();
await beat(
  "On the day",
  "On the day, open your session. The card at the top shows your next step. First, open check-in.",
  async (ui) => {
    await ui.quiet(700);
    await ui.look(part("next step"));
    await ui.click(button("Open check-in"), 1000, button("Check in", { exact: true }));
  },
);
await beat(
  "Take a cash fee",
  "Players pay you directly. When one does, press Take, check the amount and record it. CourtFlex never holds the money.",
  async (ui) => {
    await ui.click(button(/^Take ₱100/), 600, button("Review payment"));
    const cash = dialog()
      .locator("label")
      .filter({ hasText: /^Cash$/ });
    if (await cash.count()) await ui.click(cash, 300);
    await ui.click(button("Review payment"), 500);
    await ui.click(dialog().getByRole("button", { name: "Record payment" }).last(), 1000);
  },
);
await beat(
  "Check players in",
  "Check in each player who's here, or everyone at once. Only players who are checked in get called to a court.",
  async (ui) => {
    await ui.click(button("Check in", { exact: true }), 1000);
    await ui.look(button(/^Check in all/));
  },
);
await takeFees(cup.id, "ana");
await checkIn(cup.id, "ana");
await page.reload();
await button("Start session").waitFor();

// ── 4 ──
chapter("Run the games");
await beat(
  "Start the session",
  "Start the session, and CourtFlex calls the first players to each court.",
  async (ui) => {
    await ui.click(button("Start session"), 1300, part("courts grid"));
    await ui.look(part("courts grid"));
  },
);
await beat(
  "How much runs by itself",
  "Full-Auto calls the next players for you. Semi-Auto suggests matches, and you say yes. Manual leaves it all to you.",
  async (ui) => {
    await ui.look(part("automation"));
  },
);
await beat(
  "Choose how to score",
  "You can give a court a scorer, who scores on their own phone. To type the scores yourself, press Assign and choose Manual Scoring.",
  async (ui) => {
    await ui.click(court("Court 1").getByRole("button", { name: "Assign" }), 500, button("Save assignment"));
    await ui.click(dialog().getByRole("button", { name: /^Manual Scoring/ }), 300);
    await ui.click(button("Save assignment"), 1000);
  },
);
await beat(
  "Play and record",
  "Start the match. When it's over, type both scores and record the result.",
  async (ui) => {
    await ui.click(
      court("Court 1").getByRole("button", { name: "Start Match" }),
      900,
      court("Court 1").getByRole("spinbutton"),
    );
    await ui.type(court("Court 1").getByRole("spinbutton").nth(0), "11");
    await ui.type(court("Court 1").getByRole("spinbutton").nth(1), "8");
    await ui.click(court("Court 1").getByRole("button", { name: "Record Result" }), 1300);
  },
);
await beat(
  "Watch the standings",
  "The Leaderboard shows every player's wins and points as you go.",
  async (ui) => {
    await ui.click(button(/^Leaderboard/), 900);
    await ui.watch(1500);
    await page.keyboard.press("Escape");
  },
);

// ── 5 ──
chapter("Pick the teams and play the bracket");
await playOut(cup.id, "ana", "Court 2", [11, 6]);
await page.reload();
await tab(/^Bracket/).waitFor();
await beat(
  "The bracket is next",
  "Everyone has played. The card at the top takes you to the Bracket tab.",
  async (ui) => {
    await ui.look(part("next step"));
    await ui.click(
      part("next step").getByRole("button", { name: "Pick the teams" }),
      900,
      page.getByLabel("Who goes through?"),
    );
  },
);
await beat(
  "Who goes through?",
  "Check who goes through and who makes the teams, then press Pick the teams.",
  async (ui) => {
    await ui.look(page.getByLabel("Who goes through?"), page.getByLabel("Who makes the teams?"));
    await ui.click(
      page.getByRole("region", { name: "Bracket" }).getByRole("button", { name: "Pick the teams" }),
      1300,
      page.getByRole("group", { name: "Players who got through" }),
    );
  },
);
await beat(
  "Two taps make a team",
  "Tap two players for Team 1, then the next two for Team 2, and so on. Tapped the wrong one? Tap again to take them out.",
  async (ui) => {
    const players = page.getByRole("group", { name: "Players who got through" }).getByRole("button");
    for (const i of [0, 3, 1, 2]) await ui.click(players.nth(i), 250);
    await ui.look(page.getByLabel("Team 1", { exact: true }), page.getByLabel("Team 2", { exact: true }));
    for (const i of [4, 7, 5, 6]) await ui.click(players.nth(i), 120);
  },
);
await beat(
  "Start the bracket",
  "Every team is ready, so start the bracket. The first matches go to your courts.",
  async (ui) => {
    await ui.click(button("Start the bracket"), 1500, page.getByText("Playoff Bracket"));
    await ui.look(page.getByText("Playoff Bracket").first());
  },
);
await playBracket(cup.id, "ana");
await beat(
  "The champions",
  "Record its scores the same way. The podium shows your champions.",
  async (ui) => {
    await page.reload();
    await ui.quiet(1300);
    if (!(await page.getByLabel("Championship Podium").isVisible())) await ui.click(tab(/^Bracket/), 900);
    await ui.look(page.getByLabel("Championship Podium"));
  },
);
await beat(
  "End and report",
  "Press End when you're done. The standings become final, and the report keeps the winners and every match.",
  async (ui) => {
    await ui.click(tab(/^Courts/), 500, button(/^End/));
    await ui.click(button(/^End/), 700, button("End session"));
    await ui.click(button("End session"), 1600, tab(/^Report/));
    await ui.click(tab(/^Report/), 1200);
    await ui.look(page.getByRole("heading", { name: "Final standings" }).last());
  },
);
await page.goto(ME);
await button("How it works").waitFor();
await beat(
  "Need a reminder?",
  "That's how you host Open Play. Whenever you're unsure, press How it works for a tour of the page.",
  async (ui) => {
    await ui.quiet(600);
    await ui.look(button("How it works"));
  },
);

await save();
