import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { closeWigoloRuntime } from "@repo/wigolo";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  wigoloAgentNode,
  wigoloCacheNode,
  wigoloCrawlNode,
  wigoloDiffNode,
  wigoloExtractNode,
  wigoloFetchNode,
  wigoloFindSimilarNode,
  wigoloNodes,
  wigoloResearchNode,
  wigoloSearchNode,
  wigoloTools,
  wigoloWatchNode,
} from "./wigolo";

const CACHE_MISS_ERROR = /cache_miss/;
const LOOPBACK_ERROR = /loopback/;

describe("Wigolo AI SDK tools", () => {
  const originalDataDir = process.env.WIGOLO_DATA_DIR;
  const originalLocalTargets = process.env.WIGOLO_SERVE_ALLOW_LOCAL_TARGETS;
  let dataDir = "";

  beforeAll(() => {
    dataDir = mkdtempSync(join(tmpdir(), "next-forge-wigolo-test-"));
    process.env.WIGOLO_DATA_DIR = dataDir;
    process.env.WIGOLO_SERVE_ALLOW_LOCAL_TARGETS = undefined;
  });

  afterAll(async () => {
    await closeWigoloRuntime();
    rmSync(dataDir, { force: true, recursive: true });

    if (originalDataDir === undefined) {
      process.env.WIGOLO_DATA_DIR = undefined;
    } else {
      process.env.WIGOLO_DATA_DIR = originalDataDir;
    }
    if (originalLocalTargets === undefined) {
      process.env.WIGOLO_SERVE_ALLOW_LOCAL_TARGETS = undefined;
    } else {
      process.env.WIGOLO_SERVE_ALLOW_LOCAL_TARGETS = originalLocalTargets;
    }
  });

  it("exposes the current tool set through AI SDK 6 input schemas", () => {
    expect(Object.keys(wigoloTools)).toEqual([
      "fetch",
      "search",
      "crawl",
      "cache",
      "extract",
      "find_similar",
      "research",
      "agent",
      "diff",
      "watch",
    ]);

    for (const currentTool of Object.values(wigoloTools)) {
      expect(currentTool).toHaveProperty("inputSchema");
      expect(currentTool).not.toHaveProperty("parameters");
    }
  });

  it("exports every capability as an independently registerable node", () => {
    expect(wigoloNodes).toEqual({
      fetch: wigoloFetchNode,
      search: wigoloSearchNode,
      crawl: wigoloCrawlNode,
      cache: wigoloCacheNode,
      extract: wigoloExtractNode,
      find_similar: wigoloFindSimilarNode,
      research: wigoloResearchNode,
      agent: wigoloAgentNode,
      diff: wigoloDiffNode,
      watch: wigoloWatchNode,
    });
    expect(wigoloTools).toBe(wigoloNodes);
  });

  it("executes the vendored implementation without a transport", async () => {
    const execute = wigoloTools.diff.execute;
    expect(execute).toBeTypeOf("function");

    const result = await execute?.(
      {
        old: { markdown: "before" },
        new: { markdown: "after" },
        output: "summary",
      },
      { messages: [], toolCallId: "diff-test" }
    );

    expect(result).toMatchObject({ changed: true });
  });

  it("initializes cache-backed diff inputs", async () => {
    await expect(
      wigoloTools.diff.execute?.(
        {
          old: { url: "https://example.com/not-cached" },
          new: { markdown: "after" },
        },
        { messages: [], toolCallId: "diff-url-test" }
      )
    ).rejects.toThrow(CACHE_MISS_ERROR);
  });

  it("blocks loopback targets in embedded server mode", async () => {
    await expect(
      wigoloTools.fetch.execute?.(
        { url: "http://127.0.0.1:3000" },
        { messages: [], toolCallId: "ssrf-test" }
      )
    ).rejects.toThrow(LOOPBACK_ERROR);
  });
});
