/** Who reads a guide. Each sees only what applies to them. */
export type GuideRole = "owner" | "staff" | "organizer" | "player" | "guest" | "admin";

export interface GuideStep {
  /**
   * What to point at: a `data-guide` name, or the name people see on a section, heading, field or
   * button. `*` at the end matches the start of a name, and `@title` is the page's own heading.
   * Several are shown as one.
   */
  on: string[];
  /** Only the first one of a list. */
  first?: boolean;
  title: string;
  /** What it is and what to choose. */
  body: string;
  /** Other words for some roles. */
  as?: Partial<Record<GuideRole, string>>;
  example?: string;
  /** Said instead of the example while the field can't be changed. */
  off?: string;
  only?: GuideRole[];
  /** The guide waits here until the person does it themself. */
  wait?: string;
}

/** A tutorial film: `file` is its name in the apps' /guides folder, without the ending. */
export interface GuideFilm {
  file: string;
  title: string;
  about: string;
}

export interface GuideSet {
  /** By address, inside the app's own base. The first match counts. */
  pages: Array<{ path: string; steps: GuideStep[]; video?: GuideFilm }>;
  /** By the title of the side panel. */
  sheets: Array<{ title: string | RegExp; steps: GuideStep[]; video?: GuideFilm }>;
}

/** The steps in the words of one role. */
export const stepsFor = (steps: GuideStep[], role: GuideRole): GuideStep[] =>
  steps
    .filter((step) => !step.only || step.only.includes(role))
    .map((step) => ({ ...step, body: step.as?.[role] ?? step.body }));
