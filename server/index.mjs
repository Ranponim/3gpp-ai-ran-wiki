import express from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  WIKI_DOCS_DIR,
  WIKI_DROP_DIR,
  WIKI_INDEX_PATH,
  appendLogEntry,
  initOrLoadWiki,
  renderIndexMarkdown,
  renderSpecMarkdown,
  writeState,
} from './wiki-store.mjs';
import { ingestDocumentToWiki, scanDropFolder } from './wiki-agent.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3001);
const WATCH_INTERVAL_MS = 15000;

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});

app.use(express.json({ limit: '10mb' }));

let wikiState = await initOrLoadWiki();

async function ensureDropReadme() {
  const readmePath = path.join(WIKI_DROP_DIR, 'README.md');
  try {
    await fs.access(readmePath);
  } catch {
    await fs.writeFile(
      readmePath,
      `# LLM Wiki Drop Inbox\n\n여기에 3GPP/ITU 문서(.zip, .docx, .pdf, .md, .txt)를 드랍하면 에이전트가 자동 파싱해 위키에 반영합니다.\n`,
      'utf-8'
    );
  }
}
await ensureDropReadme();

// Initial scan of drop folder on startup
await scanDropFolder(wikiState);

// Periodic agent watcher for wiki/drop/
setInterval(async () => {
  try {
    const ingested = await scanDropFolder(wikiState);
    if (ingested.length > 0) {
      console.log(`[WikiAgent] Auto-ingested ${ingested.length} dropped document(s).`);
    }
  } catch (err) {
    console.error('[WikiAgent] Periodic scan error:', err);
  }
}, WATCH_INTERVAL_MS);

app.get('/api/wiki/summary', async (_req, res) => {
  try {
    const indexMarkdown = await fs.readFile(WIKI_INDEX_PATH, 'utf-8').catch(() => '');
    const dropFiles = (await fs.readdir(WIKI_DROP_DIR).catch(() => [])).filter(
      (f) => !f.startsWith('.') && f !== 'README.md'
    );
    res.json({
      snapshotDate: wikiState.snapshotDate,
      lastAgentSync: wikiState.lastAgentSync,
      watcherIntervalSec: WATCH_INTERVAL_MS / 1000,
      totalSpecs: wikiState.specs.length,
      specs: wikiState.specs.map(({ rawFileContent: _omit, ...rest }) => rest),
      logs: wikiState.logs || [],
      indexMarkdown,
      dropFilesCount: dropFiles.length,
      backendConnected: true,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/wiki/docs/:id', async (req, res) => {
  const spec = wikiState.specs.find((s) => s.id === req.params.id);
  if (!spec) {
    return res.status(404).json({ error: 'Specification not found' });
  }
  const mdPath = path.join(WIKI_DOCS_DIR, `${spec.id}.md`);
  const wikiMarkdown = await fs
    .readFile(mdPath, 'utf-8')
    .catch(() => renderSpecMarkdown(spec));
  res.json({
    ...spec,
    wikiMarkdown,
  });
});

app.post('/api/wiki/docs/:id/notes', async (req, res) => {
  const spec = wikiState.specs.find((s) => s.id === req.params.id);
  if (!spec) {
    return res.status(404).json({ error: 'Specification not found' });
  }
  const content = String(req.body?.content || '').trim();
  if (!content) {
    return res.status(400).json({ error: 'Note content is required' });
  }

  const now = new Date().toISOString();
  spec.userNotes = [{ timestamp: now, content }, ...(spec.userNotes || [])];
  spec.updatedAt = now;
  wikiState.lastAgentSync = now;

  const logEntry = {
    id: `log-${Date.now()}`,
    timestamp: now,
    specId: spec.id,
    action: 'note',
    title: `${spec.code} 학습 메모 및 위키 보강 기록`,
    detail: content.slice(0, 140),
  };
  wikiState.logs = [logEntry, ...(wikiState.logs || [])].slice(0, 100);

  await writeState(wikiState);
  await fs.writeFile(
    path.join(WIKI_DOCS_DIR, `${spec.id}.md`),
    renderSpecMarkdown(spec),
    'utf-8'
  );
  await fs.writeFile(
    WIKI_INDEX_PATH,
    renderIndexMarkdown(wikiState.specs, wikiState.lastAgentSync),
    'utf-8'
  );
  await appendLogEntry(logEntry);

  res.json({ spec, log: logEntry });
});

app.post('/api/wiki/docs/:id/reading-state', async (req, res) => {
  const spec = wikiState.specs.find((s) => s.id === req.params.id);
  if (!spec) {
    return res.status(404).json({ error: 'Specification not found' });
  }
  spec.completed = Boolean(req.body?.completed);
  await writeState(wikiState);
  res.json({ id: spec.id, completed: spec.completed });
});

app.post('/api/wiki/drop', upload.single('file'), async (req, res) => {
  try {
    let filename = req.file?.originalname || req.body?.filename;
    let buffer = req.file?.buffer;
    const targetSpecId = req.body?.targetSpecId || undefined;

    if (!buffer && req.body?.content) {
      filename = filename || `note-${Date.now()}.md`;
      buffer = Buffer.from(String(req.body.content), 'utf-8');
    }

    if (!filename || !buffer) {
      return res.status(400).json({ error: 'No file or markdown content provided' });
    }

    const result = await ingestDocumentToWiki(wikiState, {
      filename,
      buffer,
      targetSpecId,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wiki/sync', async (_req, res) => {
  try {
    const ingested = await scanDropFolder(wikiState);
    const now = new Date().toISOString();
    wikiState.lastAgentSync = now;
    await writeState(wikiState);
    res.json({
      syncedAt: now,
      ingestedCount: ingested.length,
      ingested: ingested.map((item) => ({
        id: item.spec.id,
        code: item.spec.code,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wiki/fetch-official/:id', async (req, res) => {
  const spec = wikiState.specs.find((s) => s.id === req.params.id);
  if (!spec) {
    return res.status(404).json({ error: 'Specification not found' });
  }
  const targetUrl = spec.archiveUrl || spec.portalUrl;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': '3GPP-AI-Wiki-Agent/1.0' },
    });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${targetUrl}`);
    }

    const html = await response.text();
    const zipMatches = Array.from(html.matchAll(/href="([^"]+\.zip)"/gi)).map((m) => m[1]);
    const latestZip = zipMatches.length ? zipMatches[zipMatches.length - 1] : null;
    const now = new Date().toISOString();

    const syncNote = latestZip
      ? `[공식 3GPP 아카이브 동기화] 최신 확인 ZIP 파일: ${latestZip} (${targetUrl})`
      : `[공식 페이지 연결 확인] ${targetUrl} 응답 확인 (HTTP ${response.status})`;

    spec.userNotes = [{ timestamp: now, content: syncNote }, ...(spec.userNotes || [])];
    spec.updatedAt = now;
    wikiState.lastAgentSync = now;

    const logEntry = {
      id: `log-${Date.now()}`,
      timestamp: now,
      specId: spec.id,
      action: 'official-sync',
      title: `${spec.code} 공식 아카이브 메타데이터 동기화`,
      detail: latestZip ? `최신 ZIP 확인: ${latestZip}` : `공식 URL 정상 응답 (${targetUrl})`,
    };
    wikiState.logs = [logEntry, ...(wikiState.logs || [])].slice(0, 100);

    await writeState(wikiState);
    await fs.writeFile(
      path.join(WIKI_DOCS_DIR, `${spec.id}.md`),
      renderSpecMarkdown(spec),
      'utf-8'
    );
    await appendLogEntry(logEntry);

    res.json({ ok: true, latestZip, spec, log: logEntry });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: `네트워크 환경 또는 원격 서버 제한으로 직접 가져오기에 실패했습니다 (${err.message}). 대신 공식 링크를 브라우저에서 직접 열거나 ZIP/DOCX 파일을 위키에 드랍하세요.`,
    });
  }
});

// Serve production frontend if built
try {
  await fs.access(DIST_DIR);
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} catch {
  // Dev mode uses Vite dev server
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[LLM Wiki API] Listening on http://127.0.0.1:${PORT}`);
  console.log(`[LLM Wiki Agent] Watching drop folder: ${WIKI_DROP_DIR}`);
});
