import { useSyncExternalStore } from "react";

/**
 * The line at the top of the page where every "How it works" button goes, so it is in the same
 * place everywhere. The layout draws it; a page with a guide of its own sends its button there.
 */
interface GuideRow {
  button: HTMLElement | null;
  card: HTMLElement | null;
}

let row: GuideRow = { button: null, card: null };
const readers = new Set<() => void>();

function place(part: keyof GuideRow, el: HTMLElement | null) {
  row = { ...row, [part]: el };
  readers.forEach((tell) => tell());
}

export const placeButton = (el: HTMLElement | null) => place("button", el);
export const placeCard = (el: HTMLElement | null) => place("card", el);

const subscribe = (tell: () => void) => {
  readers.add(tell);
  return () => void readers.delete(tell);
};

export const useGuideRow = () => useSyncExternalStore(subscribe, () => row);
