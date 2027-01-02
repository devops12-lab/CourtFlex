/**
 * Page addresses without database numbers.
 *
 * The apps know every record by its number: for requests, saved copies and offline work.
 * A page's address uses a name instead, such as `/sessions/friday-dinks-x7k9qp`. The server
 * sends that as `public_path` beside the number, and this keeps the pairs, also on the
 * device, so a page opened by its name works without a connection.
 *
 * A pair is not a permission: the server checks every request.
 */
export type PageSection = "sessions" | "courts" | "bookings" | "matches" | "players" | "feed";

const STORAGE_KEY = "courtflex_page_addresses";
/** Oldest pairs go first. A forgotten pair only means one more request. */
const MOST_KEPT = 2_000;
const PUBLIC_PATH = /^\/(sessions|courts|bookings|matches|players|feed)\/([^/?#]+)$/;

/** "sessions/5" → "friday-dinks-x7k9qp" */
let names: Map<string, string> | undefined;
/** "sessions/friday-dinks-x7k9qp" → "5" */
let numbers = new Map<string, string>();
const listeners = new Set<() => void>();
let saving: ReturnType<typeof setTimeout> | undefined;

function load(): Map<string, string> {
  if (names) return names;
  names = new Map();
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    for (const pair of Array.isArray(saved) ? saved : []) {
      if (Array.isArray(pair) && typeof pair[0] === "string" && typeof pair[1] === "string") {
        names.set(pair[0], pair[1]);
      }
    }
  } catch {
    // Storage is blocked or damaged: start empty.
  }
  numbers = new Map([...names].map(([key, name]) => [`${key.split("/")[0]}/${name}`, key.split("/")[1]!]));
  return names;
}

function saveSoon() {
  saving ??= setTimeout(() => {
    saving = undefined;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...load()].slice(-MOST_KEPT)));
    } catch {
      // Without storage the pairs last until the page closes.
    }
  }, 500);
}

/** Records keep their number and `public_path` side by side; events in lists name theirs. */
const idOf = (record: Record<string, unknown>) => record.id ?? record.session_id ?? record.booking_id;

/** Remembers every pair in an answer from the server. */
export function learnPageAddresses(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(learnPageAddresses);
    return;
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  const match = typeof record.public_path === "string" ? PUBLIC_PATH.exec(record.public_path) : null;
  const id = idOf(record);
  if (match && typeof id === "string" && match[2] !== id) {
    const key = `${match[1]}/${id}`;
    const known = load();
    if (known.get(key) !== match[2]) {
      known.set(key, match[2]!);
      numbers.set(`${match[1]}/${match[2]}`, id);
      saveSoon();
      listeners.forEach((tell) => tell());
    }
  }
  Object.values(record).forEach(learnPageAddresses);
}

/** A record made offline reached the server: its page moves to the real one. */
export function learnServerIds(idMappings: Record<string, string>): void {
  const pairs = Object.entries(idMappings);
  if (pairs.length === 0) return;
  for (const [madeHere, id] of pairs) load().set(`made/${madeHere}`, String(id));
  saveSoon();
  listeners.forEach((tell) => tell());
}

const serverIdOf = (id: string) => load().get(`made/${id}`) ?? id;

/** Tells a page when an answer brought its name. */
export function subscribePageAddresses(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Where a record's page is. Falls back to the number, which still opens the page. */
export function pagePath(section: PageSection, id: string): string {
  return `/${section}/${pageAddress(section, id)}`;
}

/** The part of the address that stands for the record. */
export function pageAddress(section: PageSection, id: string): string {
  const real = serverIdOf(id);
  return load().get(`${section}/${real}`) ?? real;
}

/** A number, or a record made offline that has no number yet. */
export const isRecordId = (key: string) => /^\d+$/.test(key) || key.startsWith("tmp_");

/** The record's number for what an address says, when this device knows it. */
export function recordIdFor(section: PageSection, key: string): string | undefined {
  if (isRecordId(key)) return serverIdOf(key);
  load();
  return numbers.get(`${section}/${key}`);
}

/** On sign-out: the next person starts without this one's pages. */
export function forgetPageAddresses(): void {
  clearTimeout(saving);
  saving = undefined;
  names = new Map();
  numbers = new Map();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was saved either.
  }
}
