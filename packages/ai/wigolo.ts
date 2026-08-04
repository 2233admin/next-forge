import {
  AGENT_TOOL_SCHEMA,
  type AgentInput,
  CACHE_TOOL_SCHEMA,
  type CacheInput,
  CRAWL_TOOL_SCHEMA,
  type CrawlInput,
  DIFF_TOOL_SCHEMA,
  type diff,
  EXTRACT_TOOL_SCHEMA,
  type ExtractInput,
  FETCH_TOOL_SCHEMA,
  type FetchInput,
  FIND_SIMILAR_TOOL_SCHEMA,
  type FindSimilarInput,
  getWigoloRuntime,
  RESEARCH_TOOL_SCHEMA,
  type ResearchInput,
  SEARCH_TOOL_SCHEMA,
  type SearchInput,
  type StageResult,
  TOOL_DESCRIPTIONS,
  WATCH_TOOL_SCHEMA,
  type WatchJobInput,
} from "@repo/wigolo";
import { jsonSchema, type ToolSet, tool } from "ai";

interface Failure {
  error?: unknown;
  error_reason?: unknown;
  hint?: unknown;
}

function inputSchema<T>(schema: unknown) {
  return jsonSchema<T>(schema as Parameters<typeof jsonSchema>[0]);
}

function failureMessage(result: Failure): string {
  return [result.error, result.error_reason, result.hint]
    .filter(
      (part): part is string => typeof part === "string" && part.length > 0
    )
    .join(": ");
}

function unwrap<T>(result: StageResult<T>): T {
  if (result.ok) {
    return result.data;
  }
  throw new Error(failureMessage(result) || "Wigolo tool failed");
}

function unwrapEnvelope<T extends Failure>(result: T): T {
  if (result.error) {
    throw new Error(failureMessage(result) || "Wigolo tool failed");
  }
  return result;
}

export const wigoloFetchNode = tool({
  description: TOOL_DESCRIPTIONS.fetch,
  inputSchema: inputSchema<FetchInput>(FETCH_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).fetch(input)),
});

export const wigoloSearchNode = tool({
  description: TOOL_DESCRIPTIONS.search,
  inputSchema: inputSchema<SearchInput>(SEARCH_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).search(input)),
});

export const wigoloCrawlNode = tool({
  description: TOOL_DESCRIPTIONS.crawl,
  inputSchema: inputSchema<CrawlInput>(CRAWL_TOOL_SCHEMA),
  execute: async (input) =>
    unwrapEnvelope(await (await getWigoloRuntime()).crawl(input)),
});

export const wigoloCacheNode = tool({
  description: TOOL_DESCRIPTIONS.cache,
  inputSchema: inputSchema<CacheInput>(CACHE_TOOL_SCHEMA),
  execute: async (input) =>
    unwrapEnvelope(await (await getWigoloRuntime()).cache(input)),
});

export const wigoloExtractNode = tool({
  description: TOOL_DESCRIPTIONS.extract,
  inputSchema: inputSchema<ExtractInput>(EXTRACT_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).extract(input)),
});

export const wigoloFindSimilarNode = tool({
  description: TOOL_DESCRIPTIONS.find_similar,
  inputSchema: inputSchema<FindSimilarInput>(FIND_SIMILAR_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).findSimilar(input)),
});

export const wigoloResearchNode = tool({
  description: TOOL_DESCRIPTIONS.research,
  inputSchema: inputSchema<ResearchInput>(RESEARCH_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).research(input)),
});

export const wigoloAgentNode = tool({
  description: TOOL_DESCRIPTIONS.agent,
  inputSchema: inputSchema<AgentInput>(AGENT_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).agent(input)),
});

export const wigoloDiffNode = tool({
  description: TOOL_DESCRIPTIONS.diff,
  inputSchema: inputSchema<Parameters<typeof diff>[0]>(DIFF_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).diff(input)),
});

export const wigoloWatchNode = tool({
  description: TOOL_DESCRIPTIONS.watch,
  inputSchema: inputSchema<WatchJobInput>(WATCH_TOOL_SCHEMA),
  execute: async (input) =>
    unwrap(await (await getWigoloRuntime()).watch(input)),
});

export const wigoloNodes = {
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
} satisfies ToolSet;

export const wigoloTools = wigoloNodes;
