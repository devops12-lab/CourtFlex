import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { films } from "../../../../packages/features/src/guide/films";

const folder = fileURLToPath(new URL("../../public/guides/", import.meta.url));
const docs = fileURLToPath(new URL("../../../../docs/user-guide/videos/forms/", import.meta.url));

describe("the videos about forms", () => {
  it.each(Object.values(films).map(({ file }) => file))("%s has a film, captions and a picture", (file) => {
    // An MP4 names its type in bytes 4 to 8, and a JPG starts with FF D8.
    expect(readFileSync(`${folder}${file}.mp4`).subarray(4, 8).toString()).toBe("ftyp");
    expect(readFileSync(`${folder}${file}.jpg`).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    const captions = readFileSync(`${folder}${file}.vtt`, "utf8");
    expect(captions).toMatch(/^WEBVTT/);
    expect(captions).toContain("-->");
    expect(statSync(`${folder}${file}.mp4`).size).toBeLessThan(25 * 1024 * 1024);
    expect(existsSync(`${docs}${file}.mp4`)).toBe(true);
  });

  it("has no film that no guide uses", () => {
    const named = Object.values(films).map(({ file }) => `${file}.mp4`);
    const made = readdirSync(folder).filter((file) => /^form-.*\.mp4$/.test(file));
    expect(made.sort()).toEqual(named.sort());
  });
});
