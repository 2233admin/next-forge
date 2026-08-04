import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { closeDatabase, initDatabase } from "./cache/db.js";
import { getConfig } from "./config.js";
import {
  getEmbeddingService,
  resetEmbeddingService,
} from "./embedding/embed.js";
import { MultiBrowserPool } from "./fetch/browser-pool.js";
import { httpFetch } from "./fetch/http-client.js";
import { closeDaemonBrowser } from "./fetch/playwright-tier.js";
import { type HttpClient, SmartRouter } from "./fetch/router.js";
import { createLogger } from "./logger.js";
import { _resetVectorStoreForTest } from "./providers/vector-store.js";
import { BingEngine } from "./search/engines/bing.js";
import { DuckDuckGoEngine } from "./search/engines/duckduckgo.js";
import { BackendStatus } from "./server/backend-status.js";
import { handleAgent } from "./tools/agent.js";
import { handleCache } from "./tools/cache.js";
import { handleCrawl } from "./tools/crawl.js";
import { type DiffInput, handleDiff } from "./tools/diff.js";
import { handleExtract } from "./tools/extract.js";
import { handleFetch } from "./tools/fetch.js";
import { handleFindSimilar } from "./tools/find-similar.js";
import { handleResearch } from "./tools/research.js";
import { handleSearch } from "./tools/search.js";
import { handleWatch } from "./tools/watch.js";
import type {
  AgentInput,
  CacheInput,
  CrawlInput,
  ExtractInput,
  FetchInput,
  FindSimilarInput,
  ProgressCallback,
  ResearchInput,
  SearchEngine,
  SearchInput,
  WatchJobInput,
} from "./types.js";
import { scheduleOverdueCheck } from "./watch/scheduler.js";
import { enableEmbeddedServerSsrfProtection } from "./watch/ssrf.js";

const log = createLogger("server");

export function diff(input: DiffInput | Record<string, unknown>) {
  return handleDiff(input);
}

export interface WigoloRuntime {
  agent: (input: AgentInput) => ReturnType<typeof handleAgent>;
  cache: (input: CacheInput) => ReturnType<typeof handleCache>;
  close: () => Promise<void>;
  crawl: (input: CrawlInput) => ReturnType<typeof handleCrawl>;
  diff: typeof diff;
  extract: (input: ExtractInput) => ReturnType<typeof handleExtract>;
  fetch: (input: FetchInput) => ReturnType<typeof handleFetch>;
  findSimilar: (
    input: FindSimilarInput
  ) => ReturnType<typeof handleFindSimilar>;
  research: (input: ResearchInput) => ReturnType<typeof handleResearch>;
  search: (
    input: SearchInput,
    onProgress?: ProgressCallback
  ) => ReturnType<typeof handleSearch>;
  watch: (input: WatchJobInput) => ReturnType<typeof handleWatch>;
}

async function createWigoloRuntime(): Promise<WigoloRuntime> {
  enableEmbeddedServerSsrfProtection();
  const config = getConfig();
  mkdirSync(config.dataDir, { recursive: true });
  initDatabase(join(config.dataDir, "wigolo.db"));

  try {
    await getEmbeddingService().init();
  } catch (error) {
    log.warn(
      "embedding initialization failed; semantic similarity will use its fallback",
      {
        error: String(error),
      }
    );
  }

  const httpClient: HttpClient = {
    fetch: (url, options) => httpFetch(url, options),
  };
  const browserPool = new MultiBrowserPool({
    browserTypes: config.browserTypes,
    selectionStrategy: "round-robin",
  });
  const router = new SmartRouter(httpClient, browserPool);
  const searchEngines: SearchEngine[] = [
    new BingEngine(),
    new DuckDuckGoEngine(),
  ];
  const backendStatus = new BackendStatus();
  const beforeCall = () => scheduleOverdueCheck(router);

  return {
    fetch(input) {
      beforeCall();
      return handleFetch(input, router);
    },
    search(input, onProgress) {
      beforeCall();
      return handleSearch(
        input,
        searchEngines,
        router,
        backendStatus,
        undefined,
        onProgress
      );
    },
    crawl(input) {
      beforeCall();
      return handleCrawl(input, router);
    },
    cache(input) {
      beforeCall();
      return handleCache(input, router);
    },
    extract(input) {
      beforeCall();
      return handleExtract(input, router);
    },
    findSimilar(input) {
      beforeCall();
      return handleFindSimilar(input, searchEngines, router, backendStatus);
    },
    research(input) {
      beforeCall();
      return handleResearch(input, searchEngines, router, backendStatus);
    },
    agent(input) {
      beforeCall();
      return handleAgent(input, searchEngines, router, backendStatus);
    },
    diff(input) {
      beforeCall();
      return diff(input);
    },
    watch(input) {
      return handleWatch(input, router);
    },
    async close() {
      await browserPool.shutdown();
      await closeDaemonBrowser().catch((error) =>
        log.debug("browser shutdown failed", { error: String(error) })
      );
      resetEmbeddingService();
      _resetVectorStoreForTest();
      closeDatabase();
    },
  };
}

let runtime: Promise<WigoloRuntime> | undefined;

export function getWigoloRuntime(): Promise<WigoloRuntime> {
  runtime ??= createWigoloRuntime().catch((error) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

export async function closeWigoloRuntime(): Promise<void> {
  const current = runtime;
  if (current) {
    try {
      await (await current).close();
    } finally {
      if (runtime === current) {
        runtime = undefined;
      }
    }
  }
}
