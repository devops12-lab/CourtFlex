/** Open Play for players, on a phone. */
import {
  as,
  bracket,
  checkIn,
  courts,
  day,
  playBracket,
  playOut,
  register,
  session,
  soon,
  takeFees,
  winFor,
} from "./cast.mjs";
import { film, person } from "./recorder.mjs";

const { ui, on, chapter, beat, save } = film("open-play-players", {
  screen: "phone",
  title: "Open Play for players",
  about: "Find a session, register, play your matches and see your results.",
  ending: "See you on court",
  ending_about: "Tap How it works on any Open Play page to take the tour.",
});

const owner = as("owner");
const mixer = await owner.post(
  "/open-play",
  session(soon(), [1, 2], {
    title: "Sunset mixer",
    description: "Friendly doubles for everyone. Balls are provided.",
    rules: "Non-marking shoes only. Be on court within 2 minutes of your call.",
    capacity: 12,
    fee: "150.00",
    member_fee: "150.00",
    max_qualifying_games: 1,
    playoff_config: bracket(4),
  }),
);
const morning = await owner.post(
  "/open-play",
  session(day(2, 8), [3], { title: "Morning doubles", capacity: 4, description: "Early games before work." }),
);
await register(mixer.id, ["p2", "p3", "p4", "p5", "p6", "p7"]);
await register(morning.id, ["p2", "p3", "p4", "p5"]);

const page = await person("p1@example.test", { screen: "phone" });
await on(page);
const part = (name) => page.locator(`[data-guide="${name}"]`).filter({ visible: true }).first();
const button = (name, more = {}) => page.getByRole("button", { name, ...more }).first();
const next = () => part("Next");

// ── Find ──
chapter("Find a session");
await ui.go("/sessions");
await beat(
  "The Open Play page",
  "Open Play is where you join games. Every session you can join is listed here.",
  async () => {
    await ui.look(
      page.getByRole("heading", { name: "Open play" }).first(),
      part("session list").locator("> *").first(),
    );
  },
);
await beat(
  "Search and filters",
  "Search by session, host or city. The filter button narrows it down by day, price, level and distance.",
  async () => {
    await ui.look(part("search"));
  },
);
await beat(
  "Your lists",
  "Joined has the sessions you're in. Hosting has the ones you run, and Past has the finished ones.",
  async () => {
    await ui.look(part("Joined tab"), part("Hosting tab"), part("Past tab"));
  },
);
await beat(
  "Read a card",
  "Each card shows the time, the courts, the level, the free spots and the fee. Tap one to open it.",
  async () => {
    await ui.look(part("session list").locator("> *").first());
    await ui.click(page.getByRole("link", { name: /Sunset mixer/ }).first(), 900, part("session facts"));
  },
);
await beat(
  "The session at a glance",
  "At the top, you see when it is, how many spots are left, what it costs and where to go.",
  async () => {
    await ui.look(part("session facts"));
  },
);
await beat(
  "How it works",
  "Further down, How it works explains the game: the points, how partners change, and the bracket at the end. The host's own rules are here too.",
  async () => {
    await ui.look(part("How it works"), part("about").getByText("Non-marking shoes only", { exact: false }));
  },
);

// ── Register ──
chapter("Register and pay");
await beat(
  "Take a spot",
  "Tap Register to take a spot. For some sessions, the host says yes first, and you're told their answer.",
  async () => {
    await ui.click(part("your spot").getByRole("button", { name: /^Register/ }), 700);
  },
);
await beat(
  "Pay in cash",
  "This session costs 150 pesos. You pay the host in cash when you arrive. CourtFlex doesn't hold your money.",
  async () => {
    await ui.look(page.getByRole("dialog").getByText("Cash at the venue").first());
  },
);
await beat("Your spot is held", "Confirm, and your spot is held right away.", async () => {
  await ui.click(button("Register and pay at the venue"), 900, page.getByText("You're in"));
});
await beat(
  "What happens next",
  "This card now says you're in, how much to bring, and whether you can still cancel.",
  async () => {
    await ui.look(part("your spot"));
  },
);

// ── Waitlist ──
chapter("Waitlist and cancelling");
await ui.go(`/sessions/${morning.id}`);
await beat(
  "When it's full",
  "This session is full. Join the waitlist, and you're next when someone cancels.",
  async () => {
    await ui.look(part("session facts").getByText("Session full").first());
    await ui.click(button("Join waitlist"), 900, page.getByText(/number 1 on/));
  },
);
await beat("Your place in line", "The card shows your place in line.", async () => {
  await ui.look(part("your spot"));
});
await as("p2").post(`/open-play/${morning.id}/withdraw`);
await beat(
  "A spot opens up",
  "Another player just cancelled. You moved up by yourself, and CourtFlex sent you a notification.",
  async () => {
    await page.reload();
    await ui.quiet(900);
    await ui.look(part("your spot"));
  },
);
await beat(
  "Can't come?",
  "If you can't come, cancel here as early as you can, so the next player gets your spot.",
  async () => {
    await ui.click(
      part("your spot").getByRole("button", { name: /Cancel/ }),
      900,
      part("your spot").getByRole("button", { name: /^Register/ }),
    );
  },
);

// ── On the day ──
chapter("On the day");
await owner.post(`/open-play/${mixer.id}/lifecycle`, { action: "open_check_in" });
await ui.go(`/sessions/${mixer.id}`);
await beat(
  "Tell the host you're here",
  "When you arrive, tell the host. They check you in and take the fee. That puts you in line to play.",
  async () => {
    await ui.look(part("your spot"));
  },
);
await register(mixer.id, ["p8"]);
await takeFees(mixer.id, "owner");
await checkIn(mixer.id, "owner");
await owner.post(`/open-play/${mixer.id}/start`, {});
await beat(
  "Keep this page open",
  "Once the session starts, this page shows where to go. You don't need to refresh it.",
  async () => {
    await page.reload();
    await ui.quiet(1200);
    await ui.look(part("your match"));
  },
);
const board = await courts(mixer.id, "owner");
const mine =
  board.find((c) => JSON.stringify(c.current_match ?? "").includes("Ben Reyes"))?.court_name ?? "Court 1";
const other = mine === "Court 1" ? "Court 2" : "Court 1";
await beat(
  "Your court",
  `When it's your turn, it names your court. Here, that's ${mine}. Go there right away, and say hello to your partner.`,
  async () => {
    await ui.look(part("your match"));
  },
);

// ── Results ──
chapter("Results and the bracket");
await winFor(mixer.id, "owner", mine, "Ben Reyes");
await beat(
  "Your result",
  "The host records the score, and your result shows here: your wins, your losses and your place.",
  async () => {
    await page.reload();
    await ui.quiet(1200);
    await ui.look(part("standings"));
  },
);
await playOut(mixer.id, "owner", other);
await beat(
  "The bracket",
  "After everyone's games, the best players go into the bracket. Lose, and you're out. Keep winning, and you play for the title.",
  async () => {
    await page.reload();
    await ui.quiet(1500);
    await ui.look(part("bracket"));
  },
);
await playBracket(mixer.id, "owner", "Ben Reyes");
await beat(
  "The champions",
  "When the final is over, the winners show here for everyone. This time, that's you.",
  async () => {
    await page.reload();
    await ui.quiet(1500);
    await ui.look(part("bracket"));
  },
);

// ── Host ──
chapter("Host a casual game");
await ui.go("/sessions");
await beat(
  "Host your own",
  "You can host too. Where a venue allows it, tap Host open play. It takes four short steps.",
  async () => {
    await ui.click(part("New session"), 900, part("Day"));
  },
);
await beat("Step 1: When", "First, when. Choose a day, then when it starts and ends.", async () => {
  await ui.click(part("Day").getByText("Tomorrow"), 300);
  await ui.look(part("Day"), part("Starts"));
});
await beat("Step 2: Where", "Next, where. Search for a venue, and tap a free court.", async () => {
  await ui.click(next(), 600, part("courts").locator("label"));
  await ui.click(part("courts").locator("label").filter({ hasText: "Court 1" }).first(), 300);
});
await beat(
  "Step 3: Play",
  "Then, how you play. Mix partners works for almost any group, and everything is filled in for you.",
  async () => {
    await ui.click(next(), 500);
    await ui.look(part("How do you want to play?"));
  },
);
await beat(
  "Step 4: Details",
  "Last, the details. Give it a name, set the spots and the fee, then check it over.",
  async () => {
    await ui.click(next(), 500);
    await ui.type(part("Session name").locator("input"), "Friends and paddles");
    await ui.look(part("Spots"), part("Check it over section"));
  },
);
await beat(
  "The venue answers first",
  "Send it for approval. The venue says yes first, and then players can join. You're told as soon as they answer.",
  async () => {
    await ui.click(part("Publish"), 900, part("host tools"));
  },
);
await beat(
  "Run it",
  "On its page, your host tools let you check players in, run the courts and record the scores.",
  async () => {
    await ui.look(part("host tools"));
  },
);
await ui.go("/sessions");
await beat("Need a reminder?", "That's Open Play. Whenever you're unsure, tap How it works.", async () => {
  await ui.look(button("How it works"));
});

await save();
