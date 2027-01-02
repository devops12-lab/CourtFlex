import { describe, expect, it } from "vitest";
import appSource from "./App.tsx?raw";
import nginxSource from "../../../../deploy/nginx/default.conf?raw";

/** The web server's list of pages: what it calls a page, and what gets a real 404. */
const list = /map \$uri \$app_page \{([\s\S]*?)\n\}/.exec(nginxSource)?.[1] ?? "";
const patterns = [...list.matchAll(/"~\*(\^.+?)" 1;/g)].map((match) => new RegExp(match[1]!, "i"));
const isPage = (path: string) => path === "/" || patterns.some((pattern) => pattern.test(path));

const routes = [...appSource.matchAll(/path: "(\/[^"]*)"/g)].map((match) => match[1]!);

describe("pages the web server knows", () => {
  it("reads both lists", () => {
    expect(patterns.length).toBeGreaterThan(15);
    expect(routes.length).toBeGreaterThan(60);
  });

  it("has every page of the app", () => {
    const missing = routes.filter((route) => !isPage(route.replace(/:\w+/g, "smash-courts-12")));
    expect(missing).toEqual([]);
  });

  it("accepts a slash at the end and any letter case, as the app does", () => {
    expect(["/courts/", "/Venues/Smash", "/sessions/12/"].every(isPage)).toBe(true);
  });

  it("answers anything else with not found", () => {
    const wrong = [
      "/nowhere",
      "/venues",
      "/courts/1/2/3",
      "/coursets",
      "/sessions/12/delete",
      "/wp-login.php",
      "/.env",
      "/me/payments/1",
      "/live",
      "/organizer/nowhere/at/all",
      "/_not-found",
    ];
    expect(wrong.filter(isPage)).toEqual([]);
  });
});
