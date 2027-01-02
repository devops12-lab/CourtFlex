/** Open Play for owners and staff, on a computer. */
import { as, bracket, checkIn, day, playBracket, register, session, soon, takeFees } from "./cast.mjs";
import { film, person } from "./recorder.mjs";

const { on, chapter, beat, save } = film("open-play-owners-and-staff", {
  screen: "desktop",
  title: "Open Play for owners and staff",
  about: "Make a session, take sign-ups, run the courts and finish with a bracket.",
  ending: "You're ready to run Open Play",
  ending_about: "Press How it works on any Open Play page to take the tour.",
});

const owner = as("owner");
const OWNER = "/owner/v/riverside/open-play";
const STAFF = "/staff/v/riverside/open-play";

// Today's session, with sign-ups already in.
const mixer = await owner.post(
  "/open-play",
  session(soon(), [3, 4], {
    title: "Sunset mixer",
    capacity: 8,
    fee: "150.00",
    member_fee: "150.00",
    max_qualifying_games: 1,
    playoff_config: bracket(4),
  }),
);
await register(mixer.id, ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9"]);
// A staff member's session, waiting for the owner.
const early = await as("desk").post(
  "/open-play",
  session(day(3, 7), [1], { title: "Early birds", description: "An easy start to the day." }),
);

const boss = await person("owner@example.test");
let page = boss;
await on(boss, "Signed in as the owner");
const part = (name) => page.locator(`[data-guide="${name}"]`).filter({ visible: true }).first();
const choice = (group, name) => part(group).getByText(name, { exact: true }).first();
const button = (name, more = {}) =>
  page
    .getByRole("button", { name, ...more })
    .filter({ visible: true })
    .first();
const tab = (name) => page.getByRole("tab", { name }).first();
const dialog = () => page.getByRole("dialog").last();

// ── 1 ──
chapter("Make a session: when and where");
await page.goto(OWNER);
await part("New session").waitFor();
await beat(
  "Open Play",
  "This is Open Play in your portal. It lists every session on your courts, yours and other hosts'.",
  async (ui) => {
    await ui.quiet(700);
    await ui.look(part("session list"));
  },
);
await beat(
  "New session",
  "Press New session. Making one takes four steps: when, where, play and details.",
  async (ui) => {
    await ui.click(part("New session"), 700, part("Day"));
    await ui.look(part("form steps"));
  },
);
await beat(
  "Day",
  "Step one is when. Choose today, tomorrow or this Saturday, or pick any other date.",
  async (ui) => {
    await ui.click(choice("Day", "Tomorrow"), 250);
    await ui.look(part("Day"), part("Or pick a date"));
  },
);
await beat(
  "Starts and ends",
  "Set when it starts and ends. Next, you only see courts that are free for that whole time.",
  async (ui) => {
    await ui.look(part("Starts"), part("Ends"));
  },
);
await beat(
  "Repeat",
  "Repeat makes the same session every week or every two weeks, for as many dates as you choose. This date counts as the first one.",
  async (ui) => {
    await ui.look(part("Repeat"));
  },
);
await beat(
  "Where",
  "Step two is where. Tap every court this session uses. Courts that are taken can't be chosen.",
  async (ui) => {
    await ui.click(part("Next"), 500, part("courts").locator("label"));
    await ui.click(part("courts").locator("label").filter({ hasText: "Court 1" }), 200);
    await ui.click(part("courts").locator("label").filter({ hasText: "Court 2" }), 200);
  },
);

// ── 2 ──
chapter("Make a session: how you play");
await beat(
  "How do you want to play?",
  "Step three is how you play. Mix partners gives everyone a new partner each game. Fixed partners keeps pairs together. With Winners stay, the winners keep the court. Singles is one against one.",
  async (ui) => {
    await ui.click(part("Next"), 400, part("How do you want to play?"));
    for (const name of ["Mix partners", "Fixed partners", "Winners stay", "Singles"])
      await ui.look(part("How do you want to play?").locator("label").filter({ hasText: name }).first());
  },
);
await beat(
  "Who plays next?",
  "Who plays next decides how CourtFlex fills a free court. Everyone plays everyone mixes the group. Longest wait calls whoever has waited longest.",
  async (ui) => {
    await ui.look(part("Who plays next?"));
  },
);
await beat(
  "Points",
  "Then the points to win, and how far ahead the winner has to be. With 11, win by 2, a game at 10-10 goes on.",
  async (ui) => {
    await ui.look(part("Points to win"), part("Win by"));
  },
);
await beat(
  "Split the courts by level",
  "With two or more courts, you can split them by level. Beginners then never meet advanced players.",
  async (ui) => {
    await ui.click(part("Split the courts by level"), 400, part("Levels on each court"));
  },
);
await beat(
  "Levels on each court",
  "Tap the levels that play on each court. Here, Court 1 is for beginners and novices, and Court 2 for intermediate and up. Each group has its own matches and standings.",
  async (ui) => {
    const court = (n) => part("Levels on each court").locator("li").nth(n);
    for (const [n, level] of [
      [0, "Beginner"],
      [0, "Novice"],
      [1, "Intermediate"],
      [1, "Advanced"],
    ]) {
      const pill = court(n)
        .locator("label, button")
        .filter({ hasText: new RegExp(`^${level}`) })
        .first();
      const chosen = await pill.evaluate(
        (e) => e.querySelector("input")?.checked ?? e.getAttribute("aria-pressed") === "true",
      );
      if (!chosen) await ui.click(pill, 150);
    }
    await ui.look(part("Levels on each court"));
  },
);
await beat(
  "Finish with a bracket?",
  "Want a champion? Choose how many teams go into the bracket. Lose, and you're out. With levels, each group gets its own bracket and its own champion.",
  async (ui) => {
    await ui.click(choice("Finish with a bracket?", "Top 4 teams"), 300);
    await ui.look(part("Finish with a bracket?"));
  },
);
await beat(
  "Getting into the bracket",
  "By stats means everyone plays regular games first, and the best results go through. Straight to playoffs skips those games.",
  async (ui) => {
    await ui.look(part("How do players get into the bracket?"));
  },
);
await beat(
  "Games first",
  "This is how many regular games each player gets before the bracket. Two or three is fair for a two-hour session.",
  async (ui) => {
    await ui.look(part("Games for each player first"));
  },
);
await beat(
  "Bracket teams",
  "Automatic pairs the best player with the lowest, so teams are even, and the bracket starts by itself. Or pick the teams yourself. The first 2 players you tap are Team 1, and the next 2 are Team 2.",
  async (ui) => {
    await ui.look(part("Who makes the bracket teams?"));
  },
);
await beat(
  "Read it back",
  "How it works shows your choices in plain words. Players see the same lines.",
  async (ui) => {
    await ui.look(part("How it works"));
  },
);

// ── 3 ──
chapter("Make a session: details");
await beat(
  "Name, about and rules",
  "Step four is the details. Change the name if you like. About says who it's for, and Rules are your house rules.",
  async (ui) => {
    await ui.click(part("Next"), 400, part("Session name"));
    await ui.type(part("Session name").locator("input"), "Courts by level");
    await ui.look(part("About (optional)"), part("Rules (optional)"));
  },
);
await beat(
  "Photo and co-hosts",
  "Add a wide photo for the top of the page. Co-hosts help you run it. They can't edit it, cancel it or handle payments.",
  async (ui) => {
    await ui.look(part("Photo (optional)"), part("Co-hosts"));
  },
);
await beat(
  "Spots",
  "Spots is the most players who can join. After that, they join the waitlist. Fewest players is only shown to them. Nothing is cancelled by itself.",
  async (ui) => {
    await ui.look(part("Spots"), part("Fewest players (optional)"));
  },
);
await beat(
  "Skill level and sign-ups",
  "Skill level says who it's for, and Only players at this level stops everyone else from joining. Sign-ups close is the last moment to register.",
  async (ui) => {
    await ui.look(part("Skill level"), part("Only players at this level"), part("Sign-ups close"));
  },
);
await beat(
  "Who gets a spot",
  "First come, first served gives a spot at once. With You approve, you say yes or no to each player.",
  async (ui) => {
    await ui.look(part("Who gets a spot"));
  },
);
await beat(
  "When a spot opens up",
  "When someone cancels, the next player can move in by themselves, or get an offer first. Or nothing happens until you choose.",
  async (ui) => {
    await ui.look(part("When a spot opens up"));
  },
);
await beat(
  "Hold time and guests",
  "For offered spots, set how long the player has to answer. And choose how many guests each player can bring. Every guest takes a spot.",
  async (ui) => {
    await ui.look(part("Hold an offered spot for"), part("Guests each player can bring"));
  },
);
await beat(
  "Who can find it",
  "Everyone means it's listed. Or keep it to people with the link, or only those you invite.",
  async (ui) => {
    await ui.look(part("Who can find and join it"));
  },
);
await beat(
  "Fee",
  "Set the fee for each player. Zero is free. Players pay you directly, and CourtFlex never holds the money.",
  async (ui) => {
    await ui.type(part("Fee per player").locator("input"), "150");
    await ui.look(part("Fee per player"));
  },
);
await beat(
  "Time to pay and refunds",
  "Time to pay gives unpaid players a limit. When it passes, their spot goes to the next player, also if they planned to pay cash. The refund policy is your own text.",
  async (ui) => {
    await ui.look(part("Time to pay"), part("Refund policy (optional)"));
  },
);
await beat(
  "Rankings",
  "Turn this on only when the results should move players' ratings. It can't change after the first result.",
  async (ui) => {
    await ui.look(part("Counts toward rankings"));
  },
);
await beat(
  "Check and publish",
  "Check it over, then publish. The courts are held for you, and players can join right away.",
  async (ui) => {
    await ui.look(part("Check it over section"));
    await ui.click(part("Publish"), 900, part("session actions"));
  },
);

// ── 4 ──
chapter("Update and approve");
await beat(
  "Update a session",
  "Need to change something? Press Edit session. Tap any step, change it and save. Save changes works from every step.",
  async (ui) => {
    await ui.click(page.getByRole("link", { name: "Edit session" }).first(), 700, part("form steps"));
    await ui.click(page.getByRole("button", { name: /^Step 4/ }), 500, part("Spots"));
    await ui.type(part("Spots").locator("input"), "16");
    await ui.click(part("Save changes"), 900, part("session actions"));
  },
);
await page.goto(OWNER);
await part("Needs approval tab").waitFor();
await beat(
  "Needs approval",
  "Sessions made by your staff wait for you. So do sessions other hosts want on your courts. You find them under Needs approval.",
  async (ui) => {
    await ui.quiet(600);
    await ui.click(part("Needs approval tab"), 600, page.getByText("Early birds"));
  },
);
await beat(
  "Approve or turn down",
  "Open it, look at the time and the courts, then approve it or turn it down. The host is told right away.",
  async (ui) => {
    await ui.click(page.getByRole("link", { name: /Early birds/ }).first(), 700, button("Approve session"));
    await ui.look(button("Turn down"));
    await ui.click(button("Approve session"), 900, page.getByText(/^Approved/));
  },
);

// ── 5 ──
chapter("Sign-ups, fees and check-in");
const desk = await person("desk@example.test");
page = desk;
await on(desk, "Signed in as front desk staff");
await page.goto(`${STAFF}/${mixer.id}`);
await tab(/Players/).waitFor();
await beat(
  "Players",
  "This is the front desk's screen. The Players tab shows who's confirmed, who's waiting and who cancelled.",
  async (ui) => {
    await ui.quiet(600);
    await ui.click(tab(/^Players/), 400, part("player list"));
    await ui.look(part("Confirmed tab"), part("Waitlist tab"));
  },
);
await beat(
  "Take a cash fee",
  "When a player pays, press Take. The amount is filled in. Choose how they paid, check it, and record the payment.",
  async (ui) => {
    await ui.click(button(/^Take ₱150/), 600, button("Review payment"));
    await ui.click(
      dialog()
        .locator("label")
        .filter({ hasText: /^Cash$/ }),
      300,
    );
    await ui.click(button("Review payment"), 500);
    await ui.click(dialog().getByRole("button", { name: "Record payment" }).last(), 900);
  },
);
await beat(
  "Walk-ins",
  "Add player is for someone who has an account. Add guest is for a walk-in without one.",
  async (ui) => {
    await ui.look(button("Add player"), button("Add guest"));
  },
);
await beat(
  "Open check-in",
  "When players start to arrive, open check-in. Registered players are told to see you.",
  async (ui) => {
    await ui.click(button("Open check-in"), 900, button("Check in", { exact: true }));
  },
);
await beat(
  "Check players in",
  "Check in each player who's here. That puts them in line to play. Or check in everyone at once.",
  async (ui) => {
    await ui.click(button("Check in", { exact: true }), 900);
    await ui.look(button(/^Check in all/));
  },
);
await takeFees(mixer.id, "owner");
await checkIn(mixer.id, "owner");

// ── 6 ──
chapter("Start and run the courts");
page = boss;
await on(boss, "Signed in as the owner");
await page.goto(`${OWNER}/${mixer.id}`);
await button("Start session").waitFor();
await beat(
  "Start the session",
  "The owner, a manager or the host starts the session. The card at the top always shows your next step.",
  async (ui) => {
    await ui.quiet(600);
    await ui.look(part("next step"));
    await ui.click(button("Start session"), 1200, part("courts grid"));
  },
);
await beat(
  "Players are called for you",
  "CourtFlex calls the first players to each court by itself.",
  async (ui) => {
    await ui.look(part("courts grid"));
  },
);
await beat(
  "How much runs by itself",
  "Full-Auto calls the next players when a court is free. Semi-Auto suggests matches, and you say yes. Manual leaves it all to you.",
  async (ui) => {
    await ui.look(part("automation"));
  },
);
const court = (name) => page.getByRole("article", { name });
await beat(
  "Choose how to score",
  "Every court can be scored in two ways. Press Assign. With Manual Scoring, you type the final score on this page.",
  async (ui) => {
    await ui.click(court("Court 3").getByRole("button", { name: "Assign" }), 500, button("Save assignment"));
    await ui.click(dialog().getByRole("button", { name: /^Manual Scoring/ }), 300);
    await ui.click(button("Save assignment"), 900);
  },
);
await beat(
  "Or give it a scorer",
  "With Live Scorer, you choose someone, and they score on their own phone. They keep the court for the whole session.",
  async (ui) => {
    await ui.click(court("Court 4").getByRole("button", { name: "Assign" }), 500, button("Save assignment"));
    await ui.type(dialog().getByPlaceholder("Name or full email address"), "Sam");
    await ui.click(dialog().getByRole("button", { name: /Sam Rivera/ }), 300);
    await ui.click(button("Save assignment"), 900);
  },
);
await beat("Start a match", "When the players are ready, press Start Match.", async (ui) => {
  await ui.click(
    court("Court 3").getByRole("button", { name: "Start Match" }),
    900,
    court("Court 3").getByRole("spinbutton"),
  );
});
await beat(
  "Record the score",
  "After the game, type both scores and record the result. The standings update, and the court is free for the next match.",
  async (ui) => {
    await ui.type(court("Court 3").getByRole("spinbutton").nth(0), "11");
    await ui.type(court("Court 3").getByRole("spinbutton").nth(1), "7");
    await ui.click(court("Court 3").getByRole("button", { name: "Record Result" }), 1200);
  },
);

// ── 7 ──
chapter("The scorer's screen");
await court("Court 4").getByRole("button", { name: "Start Match" }).click();
await court("Court 4").getByRole("button", { name: "Open Scorer" }).waitFor();
const scorer = await person("scorer@example.test");
page = scorer;
await on(scorer, "Signed in as the scorer");
await page.goto(`${STAFF}/${mixer.id}`);
await tab(/^Courts/).click();
await court("Court 4").getByRole("button", { name: "Open Scorer" }).waitFor();
await beat(
  "Open the scorer",
  "The scorer gets a notification when the match starts. They open their court's scorer.",
  async (ui) => {
    await ui.quiet(500);
    await ui.click(court("Court 4").getByRole("button", { name: "Open Scorer" }), 900, button(/^Rally to/));
  },
);
const rally = () => page.getByRole("button", { name: /^Rally to/ }).first();
await beat(
  "Tap who won the rally",
  "Tap the team that won the rally. CourtFlex keeps the points and the serve. Made a mistake? Undo the last rally.",
  async (ui) => {
    await ui.click(rally(), 400);
    await ui.click(rally(), 400);
    await ui.look(button(/^Undo/));
  },
);
// The rest of the game, off camera: who wins each rally, 0 for the first team.
for (const side of "001111101110000110000000000000") {
  const tapped = await page
    .getByRole("button", { name: /^Rally to/ })
    .nth(Number(side))
    .click({ timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!tapped) break;
}
await page.waitForTimeout(800);
await beat(
  "Send the result",
  "At 11 the match is over. Check the score, then submit the result to the host.",
  async (ui) => {
    await ui.click(button("Submit result"), 600, dialog().getByRole("button", { name: "Submit result" }));
    await ui.click(dialog().getByRole("button", { name: "Submit result" }), 1500);
  },
);
page = boss;
await on(boss, "Signed in as the owner");
await page.reload();
await court("Court 4").waitFor();
await beat(
  "The host records it",
  "Back on the owner's screen, the submitted score is waiting. Check it, then press Record Result.",
  async (ui) => {
    await ui.quiet(700);
    await ui.look(court("Court 4"));
    await ui.click(court("Court 4").getByRole("button", { name: "Record Result" }), 1500);
  },
);

// ── 8 ──
chapter("The bracket and the end");
await beat(
  "The bracket starts by itself",
  "Everyone has played, so the bracket starts by itself. The best player is paired with the lowest, and the teams are ready.",
  async (ui) => {
    await ui.click(tab(/^Bracket/), 900, page.getByText("Playoff Bracket"));
    await ui.look(page.getByText(/Seeded Playoff Teams/).first(), page.getByText("Playoff Bracket").first());
  },
);
await playBracket(mixer.id, "owner");
await beat(
  "The champions",
  "Record the bracket's scores the same way. Winners move on, and the podium shows the champions.",
  async (ui) => {
    await page.reload();
    await ui.quiet(1200);
    await ui.look(page.getByLabel("Championship Podium"));
  },
);
await beat(
  "End the session",
  "When you're done, press End. CourtFlex checks that nothing is left open, and then the standings become final.",
  async (ui) => {
    await ui.click(tab(/^Courts/), 500, button(/^End/));
    await ui.click(button(/^End/), 700, button("End session"));
    await ui.look(dialog().getByRole("list").first());
    await ui.click(button("End session"), 1500, tab(/^Report/));
  },
);
await beat(
  "The report",
  "The Report tab keeps the winners, the final standings and every match.",
  async (ui) => {
    await ui.click(tab(/^Report/), 1200);
    await ui.look(page.getByRole("heading", { name: "Final standings" }).last());
  },
);

// ── 9 ──
chapter("What each staff role can do");
const manager = await person("manager@example.test");
page = manager;
await on(manager, "Signed in as a manager");
await page.goto(`${STAFF}/${early.id}`);
await part("session actions").waitFor();
await beat(
  "Manager",
  "A manager can do almost everything: make, edit, start and cancel sessions, take fees, and approve sessions from outside hosts. Sessions a manager makes still need the owner's yes.",
  async (ui) => {
    await ui.quiet(600);
    await ui.look(part("session actions"));
  },
);
page = desk;
await on(desk, "Signed in as front desk staff");
await page.goto(`${STAFF}/${early.id}`);
await tab(/^Players/).waitFor();
await beat(
  "Front desk",
  "Front desk staff check players in, take fees, run the courts and record scores. They can make their own sessions, and the owner approves them. They can't edit or cancel someone else's.",
  async (ui) => {
    await ui.quiet(600);
    await ui.look(part("player tools"));
  },
);
page = scorer;
await on(scorer, "Signed in as the scorer");
await page.goto(`${STAFF}/${early.id}`);
await tab(/^Players/).waitFor();
await beat(
  "Scorer",
  "Scorers check players in and keep the scores. They don't handle payments.",
  async (ui) => {
    await ui.quiet(600);
    await ui.look(part("player tools"));
  },
);
page = boss;
await on(boss, "Signed in as the owner");
await page.goto(OWNER);
await button("How it works").waitFor();
await beat(
  "Need a reminder?",
  "That's Open Play from start to finish. Whenever you're unsure, press How it works for a tour of the page.",
  async (ui) => {
    await ui.quiet(600);
    await ui.look(button("How it works"));
  },
);

await save();
