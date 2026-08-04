import { describe, expect, it } from "vitest";
import { diff } from "./embedded.js";

describe("embedded Wigolo", () => {
  it("runs the current diff implementation in process", async () => {
    const result = await diff({
      old: { markdown: "# Status\n\nold value\n" },
      new: { markdown: "# Status\n\nnew value\n" },
      output: "summary",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.changed).toBe(true);
    }
  });
});
