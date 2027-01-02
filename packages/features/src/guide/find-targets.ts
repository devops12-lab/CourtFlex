import type { GuideStep } from "./types";

export const isShown = (el: Element) => el.checkVisibility?.() ?? true;

const clean = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim().toLowerCase();

const AREAS =
  "section, article, aside, nav, fieldset, form, ul, ol, dl, table, [role=region], [role=group], [role=radiogroup], [role=tablist]";
const HEADINGS = "h1, h2, h3, h4, legend";
const CONTROLS = "button, a[href], input, select, textarea, summary, [role=radio], [role=switch]";

/** What someone sees or hears as the name of this part of the page. */
function nameOf(el: Element): string {
  const label = el.getAttribute("aria-label");
  if (label) return clean(label);
  const by = el.getAttribute("aria-labelledby");
  if (by) return clean(document.getElementById(by.split(" ")[0]!)?.textContent);
  if (el.matches("input, select, textarea")) {
    const field = (el as HTMLInputElement).labels?.[0];
    return clean(field?.textContent ?? (el as HTMLInputElement).placeholder);
  }
  return el.matches(AREAS) ? "" : clean(el.textContent);
}

const matches = (name: string, wanted: string) =>
  wanted.endsWith("*") ? name.startsWith(wanted.slice(0, -1)) : name === wanted;

/** A heading stands for its section, and a hidden input for the label people press. */
function partOf(el: Element, root: Element): Element {
  if (el.matches(HEADINGS)) {
    const area = el.closest("section, article, fieldset, form, li, [data-guide]");
    return area && root.contains(area) && area !== root ? area : (el.parentElement ?? el);
  }
  if (el.matches("input[type=radio], input[type=checkbox], input[type=file]"))
    return el.closest("label") ?? el;
  return el;
}

/** Looks a name up on the page as it is now. The list of named parts is made once, when needed. */
export function finder(root: Element) {
  let parts: Array<{ el: Element; name: string }> | undefined;
  return (wanted: string): Element | undefined => {
    if (wanted === "@title") {
      const title = [...root.querySelectorAll(root.matches("dialog") ? "h2" : "h1")].find(isShown);
      return title ?? root.querySelector("[data-guide-launcher]") ?? undefined;
    }
    const marked = [
      ...root.querySelectorAll(
        wanted.endsWith("*")
          ? `[data-guide^="${CSS.escape(wanted.slice(0, -1))}"]`
          : `[data-guide="${CSS.escape(wanted)}"]`,
      ),
    ].find(isShown);
    if (marked) return marked;
    parts ??= [AREAS, HEADINGS, CONTROLS].flatMap((kind) =>
      [...root.querySelectorAll(kind)].flatMap((el) => {
        if (el.closest("[data-guide-launcher], [data-guide-card], [data-guide-question]")) return [];
        const name = nameOf(el);
        return name ? [{ el, name }] : [];
      }),
    );
    const text = clean(wanted);
    const found = parts.find(({ el, name }) => matches(name, text) && isShown(partOf(el, root)));
    return found && partOf(found.el, root);
  };
}

/** The step's fields on the page now. Empty when this page doesn't have them. */
export function targetsOf(step: GuideStep, find: ReturnType<typeof finder>): Element[] {
  return step.on.flatMap((name) => {
    const el = find(name);
    return el ? [(step.first && el.firstElementChild) || el] : [];
  });
}
