import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './wiki-store.mjs';
import { collectionConfig, openWiki, startScheduler } from './standards/run.mjs';
import { buildWikiView, getWikiDocument, listWikiVersions, projectWiki } from './standards/wiki-view.mjs';

const app = express();
const config = collectionConfig();
const store = await openWiki(config);
const port = Number(process.env.PORT ?? 3001);

function project() {
  try {
    projectWiki(store, config.dataDir);
  } catch (error) {
    console.error('[Wiki Markdown export]', error.message);
  }
}

project();
app.use(express.json({ limit: '1mb' }));
app.get('/api/wiki/summary', (_req, res) =>
  res.json({ ...buildWikiView(store), watcherIntervalSec: config.intervalMs / 1000 }),
);
app.get('/api/wiki/docs/:id/versions', (req, res) => {
  if (!store.getReadingState(req.params.id)) return res.sendStatus(404);
  res.json({ versions: listWikiVersions(store, req.params.id) });
});
app.get('/api/wiki/docs/:id/versions/:revisionId/original', (req, res) => {
  const publication = store.getPublication(req.params.id, req.params.revisionId);
  if (!publication) return res.sendStatus(404);
  const { revision } = publication;
  try {
    const bytes = store.readOriginal(revision);
    const name =
      path
        .basename(revision.filename ?? '', path.extname(revision.filename ?? ''))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 120) || 'original';
    res.set('X-Content-Type-Options', 'nosniff');
    res.attachment(name + '.' + revision.format).send(bytes);
  } catch {
    res.status(409).json({ error: 'Archived original unavailable or damaged' });
  }
});
app.get(['/api/wiki/docs/:id', '/api/wiki/docs/:id/versions/:revisionId'], (req, res) => {
  const spec = getWikiDocument({ store, documentId: req.params.id, revisionId: req.params.revisionId });
  if (!spec) return res.sendStatus(404);
  res.json(spec);
});
app.post('/api/wiki/docs/:id/notes', (req, res) => {
  const content = req.body?.content;
  if (typeof content !== 'string' || !content.trim())
    return res.status(400).json({ error: 'Note content is required' });
  const result = store.addNote(req.params.id, content);
  if (!result) return res.sendStatus(404);
  project();
  res.json({ spec: getWikiDocument({ store, documentId: req.params.id }), log: result.log });
});
app.post('/api/wiki/docs/:id/reading-state', (req, res) => {
  if (typeof req.body?.completed !== 'boolean')
    return res.status(400).json({ error: 'Boolean completed is required' });
  const state = store.setReadingState(req.params.id, req.body.completed);
  if (!state) return res.sendStatus(404);
  project();
  res.json(state);
});

// Retired browser intake routes until the reader migration is complete.
app.post(['/api/wiki/drop', '/api/wiki/sync', '/api/wiki/fetch-official/:id'], (_req, res) =>
  res.sendStatus(410),
);

app.use('/api', (_req, res) => res.sendStatus(404));
const dist = path.join(ROOT_DIR, 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const stopScheduler = startScheduler(store, config);
const server = app.listen(port, '127.0.0.1', () =>
  console.log('[Wiki API] http://127.0.0.1:' + server.address().port),
);
async function shutdown() {
  await stopScheduler();
  server.close(() => store.close());
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
