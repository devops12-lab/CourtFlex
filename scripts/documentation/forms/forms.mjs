/**
 * The videos about filling in forms use the camera of the Open Play videos and the people of
 * demo-data.php. Run one with:
 *
 *   GUIDE_URL=… GUIDE_PASSWORD=… GUIDE_OUT=… GUIDE_TOKENS=… node staff.mjs
 *
 * then turn the film into a video with ../open-play/render.py. The top of ../open-play/recorder.mjs
 * explains the settings. Start every film on a fresh copy of the demo data.
 */
import { film, person } from "../open-play/recorder.mjs";

export { as, day } from "../open-play/cast.mjs";

const ending = {
  screen: "desktop",
  ending: "That's all there is to it",
  ending_about: "Press How it works on this page to see it step by step.",
};

/** A film, and short names for what's on the screen being filmed. */
export function formFilm(name, meta) {
  const { ui, on, ...rest } = film(name, { ...ending, ...meta });
  let page;
  /** For dates, which can't be typed letter by letter. */
  ui.set = async (target, value) => {
    await ui.move(target);
    await target.fill(value);
    await ui.watch(250);
  };
  const shown = (locator) => locator.filter({ visible: true }).first();
  /** The open panel, or else the page. */
  const area = () =>
    page.locator("body:has(dialog[open]) dialog[open], body:not(:has(dialog[open])) main").last();
  const it = {
    page: () => page,
    field: (label) => shown(area().getByLabel(label, { exact: true })),
    button: (label) => shown(area().getByRole("button", { name: label, exact: typeof label === "string" })),
    link: (label) => shown(area().getByRole("link", { name: label, exact: typeof label === "string" })),
    tab: (label) => shown(area().getByRole("tab", { name: label })),
    /** Something to tick or choose, by the words on it. */
    choice: (label) => shown(area().locator("label, [role=radio], [role=option]").filter({ hasText: label })),
    text: (words) => shown(area().getByText(words, { exact: typeof words === "string" })),
    /** A headed part of the page. */
    part: (heading) =>
      shown(
        area()
          .locator("section, fieldset, form, article")
          .filter({ has: page.getByText(heading, { exact: true }) }),
      ),
    toast: (words) => page.getByText(words).first(),
  };
  return {
    ...rest,
    ...it,
    ui,
    /** Whose screen it is from here on, and where they are. */
    as: async (email, label, url) => {
      page = await person(email, { screen: meta.screen ?? "desktop" });
      await page.goto(url);
      await on(page, label);
      await ui.quiet(900);
    },
    open: async (url) => {
      await page.goto(url);
      await ui.quiet(900);
    },
  };
}
