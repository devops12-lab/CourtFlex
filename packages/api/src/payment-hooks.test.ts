import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { api } from "./client";

const list = z.object({ data: z.array(z.string()), meta: z.object({ total: z.number() }) });

describe("paged responses", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gives a paged list its rows and its page info", async () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost" } });
    vi.stubGlobal("document", { cookie: "" });
    vi.stubGlobal("fetch", async () => Response.json({ success: true, data: ["a"], meta: { total: 1 } }));

    await expect(api("/me/payments", { schema: list, paged: true })).resolves.toEqual({
      data: ["a"],
      meta: { total: 1 },
    });
    await expect(api("/me/payments", { schema: z.array(z.string()) })).resolves.toEqual(["a"]);
  });
});
