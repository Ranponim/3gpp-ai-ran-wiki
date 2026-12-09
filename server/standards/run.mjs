import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { WIKI_DIR } from '../wiki-store.mjs';
import { collectEditions } from './discovery.mjs';
import { openStandardsStore } from './store.mjs';
import { runCollection } from './worker.mjs';
import { createStandardsModel } from './llm.mjs';

function integer(env, name, fallback, minimum = 0) {
  const value = Number(env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < minimum) throw Error('Invalid ' + name);
  return value;
}

export function collectionConfig(env = process.env) {
  return {
    dataDir: path.resolve(env.WIKI_DATA_DIR || WIKI_DIR),
    enabledTracks: env.WIKI_ENABLE_RAN === '1' ? ['6g', 'ran'] : ['6g'],
    intervalMs: integer(env, 'WIKI_COLLECTION_INTERVAL_MS', 6 * 3600_000),
    maxJobs: integer(env, 'WIKI_MAX_JOBS', 8),
    retryMs: integer(env, 'WIKI_RETRY_MS', 60_000, 1),
    discovery: {
      maxDownloads: integer(env, 'WIKI_MAX_DOWNLOADS', 8),
      maxRequests: integer(env, 'WIKI_SOURCE_REQUESTS', 120),
      maxCandidates: integer(env, 'WIKI_MAX_CANDIDATES', 12),
      hostIntervalMs: integer(env, 'WIKI_HOST_INTERVAL_MS', 350),
    },
    download: { hostIntervalMs: integer(env, 'WIKI_HOST_INTERVAL_MS', 350) },
    analysis: {
      maxRequests: integer(env, 'WIKI_MODEL_REQUESTS_PER_JOB', 128),
      timeoutMs: integer(env, 'WIKI_LLM_TIMEOUT_MS', 45_000, 1),
    },
  };
}

export async function openWiki(config) {
  await mkdir(config.dataDir, { recursive: true });
  const store = openStandardsStore({
    dbPath: path.join(config.dataDir, 'standards.sqlite'),
    rawDir: path.join(config.dataDir, 'raw'),
  });
  try {
    if (!store.getLegacyState().snapshotDate) {
      let state = {};
      try {
        state = JSON.parse(await readFile(path.join(config.dataDir, 'state.json'), 'utf8'));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      store.importLegacy(state);
    }
    return store;
  } catch (error) {
    store.close();
    throw error;
  }
}

export function configuredModel() {
  if (process.env.WIKI_LLM_MODEL && (process.env.WIKI_LLM_API_KEY || process.env.OPENAI_API_KEY))
    return createStandardsModel();
}

export function startScheduler(store, config) {
  const abort = new AbortController();
  let timer;
  let current;
  async function tick() {
    try {
      await runCollection({ store, config, model: configuredModel(), signal: abort.signal });
    } catch (error) {
      if (!abort.signal.aborted) console.error('[Wiki collection]', error.message);
    } finally {
      if (!abort.signal.aborted) timer = setTimeout(schedule, config.intervalMs);
    }
  }
  function schedule() {
    current = tick();
  }
  if (config.intervalMs > 0) timer = setTimeout(schedule, 0);
  return async function stop() {
    clearTimeout(timer);
    abort.abort();
    await current;
  };
}

async function main() {
  const config = collectionConfig();
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 1 && args[0] === '--dry-run'))
    throw Error('Usage: npm run wiki:collect -- [--dry-run]');
  const dry = args.includes('--dry-run');
  const scratch = dry && (await mkdtemp(path.join(tmpdir(), 'wiki-discovery-')));
  let store;
  try {
    store = dry
      ? openStandardsStore({ dbPath: ':memory:', rawDir: path.join(scratch, 'raw') })
      : await openWiki(config);
    if (dry) store.importLegacy({});
    const result = dry
      ? await collectEditions({ store, budget: config.discovery, enabledTracks: config.enabledTracks })
      : await runCollection({ store, config, model: configuredModel() });
    const output = dry
      ? {
          dryRun: true,
          requests: result.requests,
          candidates: store.listCandidates().map((c) => c.documentId),
          scheduled: result.jobs.map((j) => ({
            documentId: j.edition.documentId,
            editionKey: j.edition.editionKey,
          })),
          errors: result.errors,
        }
      : result;
    console.log(JSON.stringify(output, null, 2));
    if (result.errors.length) process.exitCode = 1;
  } finally {
    store?.close();
    if (scratch) await rm(scratch, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
