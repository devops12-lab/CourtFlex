// Text colours must stay readable in both themes: WCAG AA asks for 4.5 to 1.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(import.meta.dirname, "../../../../packages/ui/src/theme.css"), "utf8");

const lightStart = css.indexOf('html[data-theme="light"] {');
const themes = { dark: css.slice(0, lightStart), light: css.slice(lightStart) };

function color(theme: string, name: string) {
  const hex = theme.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`No colour named ${name}`);
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((v) =>
    v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: number[], b: number[]) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

const mix = (over: number[], under: number[], share: number) =>
  over.map((v, i) => v * share + under[i]! * (1 - share));

describe.each(Object.entries(themes))("%s theme", (_, theme) => {
  it.each(["line-dim", "accent", "success", "info", "signal-amber", "signal-red"])(
    "keeps %s text readable",
    (name) => {
      const text = color(theme, name);
      for (const surface of ["court-deep", "court-surface", "court-raised"]) {
        expect(contrast(text, color(theme, surface))).toBeGreaterThanOrEqual(4.5);
      }
      // Badges put the text on a light tint of its own colour.
      expect(contrast(text, mix(text, color(theme, "court-surface"), 0.1))).toBeGreaterThanOrEqual(4.5);
    },
  );
});
