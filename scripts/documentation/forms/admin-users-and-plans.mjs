import { formFilm } from "./forms.mjs";

const f = formFilm("form-admin-users-and-plans", {
  title: "Users and plans",
  about: "Add a person, fix an account, and set what venues pay.",
});
const { ui, chapter, beat, field, button, text, tab } = f;

chapter("Users");
await f.as("admin@example.test", "Signed in as an admin", "/admin/users");
await beat(
  "Add a person",
  "Users lists everyone with an account. Press New user to make an account for someone.",
  async () => {
    await ui.click(button("New user"), 600, field("Full name"));
  },
);
await beat(
  "Role",
  "Choose their role first. An admin sees every venue and account, so choose that one with care.",
  async () => {
    await ui.look(text("Role"));
  },
);
await beat("Name and email", "Type their name and email. They sign in with this email.", async () => {
  await ui.type(field("Full name"), "Lara Diaz");
  await ui.type(field("Email"), "lara@example.test");
});
await beat(
  "First password",
  "Set a temporary password and give it to them in a safe way. Then create the account.",
  async () => {
    await ui.type(field("Temporary password"), `Demo${Math.random().toString(36).slice(2, 8)}42`);
    await ui.click(button("Create account"), 1500);
  },
);
await f.open("/admin/users/13");
await beat(
  "Change an account",
  "Open a person to change something. Press Edit to fix a name, email, number or role.",
  async () => {
    await ui.click(button(/^Edit/), 600, field("Mobile"));
    await ui.type(field("Mobile"), "09170000088");
  },
);
await beat("Save it", "Press Save changes. Every change goes in the audit log with your name.", async () => {
  await ui.click(button("Save changes"), 1000);
});

chapter("Subscription plans");
await f.open("/admin/billing");
await beat(
  "Plans",
  "Under Billing, the Plans tab has what venues can choose from. Press New plan.",
  async () => {
    await ui.click(tab(/Plans/), 700, button("New plan"));
    await ui.click(button("New plan"), 600, field("Name"));
  },
);
await beat(
  "Price and limits",
  "Give it a name and a monthly price. Courts and Staff accounts are the most a venue can have. Leave one empty for no limit.",
  async () => {
    await ui.type(field("Name"), "Community");
    await ui.type(field("Monthly price (₱)"), "1499");
    await ui.type(field("Courts"), "6");
    await ui.type(field("Staff accounts"), "8");
  },
);
await beat(
  "Save the plan",
  "Choose what's included and create the plan. Owners see it on their Plan and billing page.",
  async () => {
    await ui.look(text("Offered to venues"));
    await ui.click(button("Create plan"), 1000, text("Community"));
  },
);
await beat(
  "Change a plan",
  "Press Edit to change it. A new price counts from each venue's next invoice, but new limits count right away.",
  async () => {
    await ui.click(button("Edit Community"), 600, field("Monthly price (₱)"));
    await ui.look(field("Monthly price (₱)"));
  },
);

await f.save();
