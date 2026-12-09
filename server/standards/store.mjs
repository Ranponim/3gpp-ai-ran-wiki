import { createHash, randomUUID } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  readFileSync,
  renameSync,
  fsyncSync,
  linkSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ALL_SPECS, SNAPSHOT_DATE } from '../../shared/specs-catalog.mjs';
import {
  compareDefaultEditions,
  compareEditions,
  compareReleases,
  revisionIdFor,
} from './identity.mjs';

const schema = `
  CREATE TABLE documents (
    document_id TEXT PRIMARY KEY,
    legacy_json TEXT,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
    updated_at TEXT
  );

  CREATE TABLE candidates (
    document_id TEXT PRIMARY KEY REFERENCES documents(document_id),
    data TEXT NOT NULL
  );

  CREATE TABLE editions (
    document_id TEXT NOT NULL REFERENCES candidates(document_id),
    edition_key TEXT NOT NULL,
    data TEXT NOT NULL,
    last_checked_at INTEGER,
    last_result TEXT,
    head_revision_id TEXT REFERENCES publications(revision_id),
    PRIMARY KEY (document_id, edition_key)
  );

  CREATE TABLE jobs (
    job_id INTEGER PRIMARY KEY,
    document_id TEXT NOT NULL,
    edition_key TEXT NOT NULL,
    edition_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'retry', 'completed', 'failed')),
    available_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    lease_token TEXT,
    lease_expires_at INTEGER,
    result TEXT,
    failure TEXT,
    FOREIGN KEY (document_id, edition_key) REFERENCES editions(document_id, edition_key)
  );

  CREATE UNIQUE INDEX one_open_job_per_edition ON jobs (document_id, edition_key)
    WHERE status IN ('queued', 'running', 'retry');
  CREATE INDEX job_lookup ON jobs (document_id, edition_key, job_id DESC);
  CREATE INDEX ready_jobs ON jobs (status, available_at, lease_expires_at, job_id);

  CREATE TABLE publications (
    sequence INTEGER PRIMARY KEY,
    document_id TEXT NOT NULL,
    edition_key TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    revision_id TEXT UNIQUE NOT NULL,
    revision_json TEXT NOT NULL,
    data TEXT NOT NULL,
    FOREIGN KEY (document_id, edition_key) REFERENCES editions(document_id, edition_key),
    UNIQUE (document_id, edition_key, sha256)
  );

  CREATE INDEX publication_history ON publications (document_id, sequence DESC);

  CREATE TABLE notes (
    sequence INTEGER PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES documents(document_id),
    data TEXT NOT NULL
  );

  CREATE INDEX document_notes ON notes (document_id, sequence DESC);

  CREATE TABLE wiki_logs (
    sequence INTEGER PRIMARY KEY,
    data TEXT NOT NULL
  );

  CREATE TABLE metadata (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );

  CREATE TABLE projection (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    generation INTEGER NOT NULL DEFAULT 0,
    projected_generation INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO projection (id) VALUES (1);
`;

const candidateFields = ['documentId', 'authority', 'code', 'sourceUrl', 'track', 'reason', 'status'];
const editionFields = ['editionKey', 'releaseKey', 'version', 'officialStatus', 'downloadUrl', 'format', 'language'];
const requiredEditionFields = [...candidateFields, ...editionFields];
const collectionAllowed = `(
  d.legacy_json IS NOT NULL OR (
    json_extract(c.data, '$.status') = 'admitted'
    AND json_extract(c.data, '$.track') IN (SELECT value FROM json_each(?))
    AND (
      json_extract(c.data, '$.track') <> 'ran'
      OR json_extract(c.data, '$.scopeEvidence.track') IS NOT 'ran'
      OR json_extract(c.data, '$.ranMetadataChecked') = 1
    )
  )
)`;
const encode = JSON.stringify;
const decode = (json) => json == null ? null : JSON.parse(json);

function transaction(db, action, begin = 'BEGIN IMMEDIATE') {
  if (db.isTransaction) return action();
  db.exec(begin);
  try {
    const result = action();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrate(db) {
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
  transaction(db, () => {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version === 0) {
      db.exec(schema);
      db.exec('PRAGMA user_version = 1');
    } else if (version !== 1) {
      throw new Error(`Unsupported standards database version ${version}`);
    }
  });
}

function validateFields(record, fields) {
  for (const field of fields) {
    if (typeof record?.[field] !== 'string' || !record[field].trim()) {
      throw new TypeError(`${field} must be a non-empty string`);
    }
  }
}

function milliseconds(value) {
  const time = typeof value === 'number' ? value : new Date(value).getTime();
  if (!Number.isSafeInteger(time) || Math.abs(time) > 8.64e15) {
    throw new TypeError('Expected a valid timestamp');
  }
  return time;
}

function isoTime(value) {
  return new Date(milliseconds(value)).toISOString();
}

function verifyStoredBlob(blobPath, sha256) {
  if (!lstatSync(blobPath, { throwIfNoEntry: false })?.isFile()) {
    throw fail('CORRUPT_ORIGINAL', 'The stored original is missing or is not a regular file');
  }
  const hash = createHash('sha256');
  const chunk = Buffer.allocUnsafe(64 * 1024);
  const fd = openSync(blobPath, 'r');
  try {
    let read = readSync(fd, chunk, 0, chunk.length, null);
    while (read > 0) {
      hash.update(chunk.subarray(0, read));
      read = readSync(fd, chunk, 0, chunk.length, null);
    }
  } finally {
    closeSync(fd);
  }
  if (hash.digest('hex') !== sha256) {
    throw fail('CORRUPT_ORIGINAL', 'The stored original does not match its SHA-256 hash');
  }
}

function storeBlob(rawDir, sha256, bytes, repair) {
  if (!lstatSync(rawDir).isDirectory()) throw fail('CORRUPT_ORIGINAL', 'Invalid original storage directory');
  const blobPath = join(rawDir, sha256);
  if (lstatSync(blobPath, { throwIfNoEntry: false })) {
    try {
      verifyStoredBlob(blobPath, sha256);
      return blobPath;
    } catch (error) {
      if (!repair || error.code !== 'CORRUPT_ORIGINAL') throw error;
    }
  }

  const stagedPath = join(rawDir, `.${sha256}.${randomUUID()}.tmp`);
  const fd = openSync(stagedPath, 'wx');
  try {
    try {
      writeFileSync(fd, bytes);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }

    try {
      // A hard link publishes the completed file atomically without replacing another worker's blob.
      linkSync(stagedPath, blobPath);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (repair) {
        // Fresh authoritative bytes have the exact destination hash. Rename replaces a bad link itself.
        renameSync(stagedPath, blobPath);
      } else {
        verifyStoredBlob(blobPath, sha256);
      }
    }
  } finally {
    if (lstatSync(stagedPath, {throwIfNoEntry:false})) unlinkSync(stagedPath);
  }
  return blobPath;
}

function decodeJob(row) {
  if (!row) return null;
  return {
    jobId: row.job_id,
    status: row.status,
    edition: decode(row.edition_json),
    availableAt: row.available_at,
    attempts: row.attempts,
    leaseToken: row.lease_token,
    leaseExpiresAt: row.lease_expires_at,
    result: decode(row.result),
    failure: decode(row.failure),
  };
}

function latest(revisions, ordering) {
  return revisions.reduce((selected, revision) => {
    if (!selected || ordering(revision, selected) > 0) return revision;
    return selected;
  }, null);
}

function compareByVersion(left, right) {
  return compareReleases(left, right) || compareEditions(left, right);
}

function compareByDefault(left, right) {
  return compareDefaultEditions(left.edition, right.edition) || left.sequence - right.sequence;
}

function baselineOf(revisions, revision, targetEdition) {
  const heads = revisions.filter((record) => record.isHead);
  const byEdition = heads.find((record) => (
    record.revision.editionKey === revision.editionKey
      && record.revision.revisionId !== revision.revisionId
  ));
  if (byEdition) return byEdition;

  const previous = heads.filter((record) => compareByVersion(record.edition, targetEdition) < 0);
  return latest(previous, (left, right) => (
    compareByVersion(left.edition, right.edition) || left.sequence - right.sequence
  ));
}

function fail(code, message) {
  return Object.assign(new Error(message), { code });
}

function legacyNoteDetail(note) {
  return String(note.content ?? '').slice(0, 140);
}

function legacyNoteOrigin(note, logs, uniqueDetail) {
  if (note.origin) return note.origin;
  const detail = legacyNoteDetail(note);
  if (uniqueDetail && detail && logs?.filter((log) => log.action === 'note' && log.detail === detail).length === 1) {
    return 'legacy-user';
  }
  if (/^\[(?:에이전트 드랍 파싱:|신규 문서 생성\]|공식 3GPP 아카이브 동기화\]|공식 페이지 연결 확인\])/.test(note.content)) {
    return 'legacy-generated';
  }
  if (logs?.some((log) => log.action === 'ingest' || log.action === 'official-sync')
    && !logs.some((log) => log.action === 'note')) {
    return 'legacy-generated';
  }
  return 'legacy-user';
}

function legacyLogOrigin(log) {
  if (log.action === 'note') return 'legacy-user';
  if (log.action === 'ingest' || log.action === 'official-sync') return 'legacy-generated';
  return 'legacy-editorial';
}

export function openStandardsStore({ dbPath, rawDir, clock = Date.now }) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const blobDir = resolve(rawDir);
  mkdirSync(blobDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    migrate(db);
  } catch (error) {
    db.close();
    throw error;
  }

  const statements = {
    createDocument: db.prepare('INSERT INTO documents (document_id) VALUES (?) ON CONFLICT DO NOTHING'),
    updateLegacyDocument: db.prepare(
      'UPDATE documents SET legacy_json = ?, completed = ?, updated_at = ? WHERE document_id = ?'
    ),
    getCandidate: db.prepare('SELECT data FROM candidates WHERE document_id = ?'),
    allowedCandidate: db.prepare(`
      SELECT c.data
      FROM candidates c JOIN documents d USING (document_id)
      WHERE c.document_id = ? AND ${collectionAllowed}
    `),
    saveCandidate: db.prepare(`
      INSERT INTO candidates (document_id, data) VALUES (?, ?)
      ON CONFLICT (document_id) DO UPDATE SET data = excluded.data
    `),
    saveEdition: db.prepare(`
      INSERT INTO editions (document_id, edition_key, data) VALUES (?, ?, ?)
      ON CONFLICT (document_id, edition_key) DO UPDATE SET data = excluded.data
    `),
    getEdition: db.prepare('SELECT * FROM editions WHERE document_id = ? AND edition_key = ?'),
    checkEdition: db.prepare(`
      UPDATE editions SET last_checked_at = ?, last_result = ?
      WHERE document_id = ? AND edition_key = ?
    `),
    openJob: db.prepare(`
      SELECT * FROM jobs WHERE document_id = ? AND edition_key = ? AND status IN ('queued', 'running', 'retry')
    `),
    latestJob: db.prepare('SELECT * FROM jobs WHERE document_id = ? AND edition_key = ? ORDER BY job_id DESC LIMIT 1'),
    getJob: db.prepare('SELECT * FROM jobs WHERE job_id = ?'),
    queueJob: db.prepare(`
      INSERT INTO jobs (document_id, edition_key, edition_json, status, available_at)
      VALUES (?, ?, ?, 'queued', ?) RETURNING *
    `),
    claimJob: db.prepare(`
      UPDATE jobs SET status = 'running', lease_token = ?, lease_expires_at = ?, attempts = attempts + 1,
        edition_json = (
          SELECT CASE WHEN ? IS NULL THEN e.data ELSE json_patch(e.data, json_object(
            'track', CASE
              WHEN d.legacy_json IS NOT NULL AND json_extract(c.data, '$.track') <> '6g' THEN 'legacy'
              ELSE json_extract(c.data, '$.track')
            END,
            'status', 'admitted', 'reason', json_extract(c.data, '$.reason'),
            'ranLayers', json_extract(c.data, '$.ranLayers'),
            'ranSectionOnly', CASE json_extract(c.data, '$.ranSectionOnly') WHEN 1 THEN json('true') WHEN 0 THEN json('false') END
          )) END
          FROM editions e JOIN candidates c USING (document_id) JOIN documents d USING (document_id)
          WHERE e.document_id = jobs.document_id AND e.edition_key = jobs.edition_key
        )
      WHERE job_id = (
        SELECT job_id FROM jobs j JOIN candidates c USING (document_id) JOIN documents d USING (document_id)
        WHERE ((status IN ('queued', 'retry') AND available_at <= ?)
           OR (status = 'running' AND lease_expires_at <= ?))
          AND (? IS NULL OR ${collectionAllowed})
        ORDER BY available_at, job_id LIMIT 1
      )
      RETURNING *
    `),
    finishJob: db.prepare(`
      UPDATE jobs SET status = ?, available_at = ?, result = ?, failure = ?,
        lease_token = NULL, lease_expires_at = NULL
      WHERE job_id = ? AND status = 'running' AND lease_token = ? AND lease_expires_at > ?
    `),
    publication: db.prepare(`
      SELECT p.data, e.data AS edition_json
      FROM publications AS p JOIN editions AS e USING (document_id, edition_key)
      WHERE p.document_id = ? AND p.revision_id = ?
    `),
    publicationSummary: db.prepare(`
      SELECT p.revision_json, e.data AS edition_json,
             json_extract(p.data,'$.publishedAt') AS published_at,
             json_extract(p.data,'$.baselineRevisionId') AS baseline_revision_id,
             json_extract(p.data,'$.analysis.concepts[0].summary') AS summary,
             json_extract(p.data,'$.analysis.coverage') AS coverage
      FROM publications p JOIN editions e USING (document_id, edition_key)
      WHERE p.document_id = ? AND p.revision_id = ?
    `),
    revisions: db.prepare(`
      SELECT p.sequence, p.revision_json, e.data AS edition_json, p.revision_id = e.head_revision_id AS is_head
      FROM publications AS p JOIN editions AS e USING (document_id, edition_key)
      WHERE p.document_id = ? ORDER BY p.sequence DESC
    `),
    allRevisions: db.prepare(`
      SELECT p.sequence, p.revision_json, e.data AS edition_json, 1 AS is_head
      FROM editions AS e JOIN publications AS p ON e.head_revision_id = p.revision_id
    `),
    setEditionHead: db.prepare(`
      UPDATE editions SET head_revision_id = ?
      WHERE document_id = ? AND edition_key = ? AND head_revision_id IS NOT ?
    `),
    insertPublication: db.prepare(`
      INSERT INTO publications (document_id, edition_key, sha256, revision_id, revision_json, data)
      VALUES (?, ?, ?, ?, ?, ?)
    `),
    legacyMeta: db.prepare("SELECT data FROM metadata WHERE key = 'legacy'"),
    saveLegacyMeta: db.prepare("INSERT INTO metadata (key, data) VALUES ('legacy', ?)"),
    discoveryCursor: db.prepare("SELECT data FROM metadata WHERE key = 'discovery-cursor'"),
    saveDiscoveryCursor: db.prepare(`
      INSERT INTO metadata (key, data) VALUES ('discovery-cursor', ?)
      ON CONFLICT (key) DO UPDATE SET data = excluded.data
    `),
    legacyDocuments: db.prepare('SELECT * FROM documents WHERE legacy_json IS NOT NULL ORDER BY rowid'),
    readingDocument: db.prepare(`
      SELECT * FROM documents AS d
      WHERE d.document_id = ? AND (d.legacy_json IS NOT NULL OR EXISTS (
        SELECT 1 FROM publications AS p WHERE p.document_id = d.document_id
      ))
    `),
    notes: db.prepare('SELECT data FROM notes WHERE document_id = ? ORDER BY sequence DESC'),
    insertNote: db.prepare('INSERT INTO notes (document_id, data) VALUES (?, ?)'),
    updateDocumentTime: db.prepare('UPDATE documents SET updated_at = ? WHERE document_id = ?'),
    updateReading: db.prepare('UPDATE documents SET completed = ? WHERE document_id = ? AND completed <> ?'),
    logs: db.prepare('SELECT data FROM wiki_logs ORDER BY sequence DESC'),
    insertLog: db.prepare('INSERT INTO wiki_logs (data) VALUES (?)'),
    dirtyProjection: db.prepare('UPDATE projection SET generation = generation + 1 WHERE id = 1'),
    projection: db.prepare('SELECT generation, projected_generation FROM projection WHERE id = 1'),
    markProjected: db.prepare(`
      UPDATE projection SET projected_generation = MAX(projected_generation, MIN(generation, ?)) WHERE id = 1
    `),
  };

  function writeCandidate(candidate) {
    statements.createDocument.run(candidate.documentId);
    const previous = decode(statements.getCandidate.get(candidate.documentId)?.data);
    const saved = { ...previous, ...candidate };
    statements.saveCandidate.run(candidate.documentId, encode(saved));
    return saved;
  }

  function writeEdition(edition) {
    const { documentId, editionKey } = edition;
    const candidate = Object.fromEntries(candidateFields.map((field) => [field, edition[field]]));
    writeCandidate(candidate);
    const previous = statements.getEdition.get(documentId, editionKey);
    statements.saveEdition.run(documentId, editionKey, encode(edition));
    if (previous?.head_revision_id) {
      const oldEdition = decode(previous.data);
      if (oldEdition.officialStatus !== edition.officialStatus
        || oldEdition.title !== edition.title
        || oldEdition.sourceUrl !== edition.sourceUrl
        || compareDefaultEditions(oldEdition, edition) !== 0) {
        statements.dirtyProjection.run();
      }
    }
  }

  function getRevisionRows(documentId) {
    const rows = documentId === undefined ? statements.allRevisions.all() : statements.revisions.all(documentId);
    return rows.map((row) => ({
      sequence: row.sequence,
      revision: decode(row.revision_json),
      edition: decode(row.edition_json),
      isHead: Boolean(row.is_head),
    }));
  }

  function selectBaseline(revision) {
    const { documentId, editionKey } = revision;
    const targetEdition = decode(statements.getEdition.get(documentId, editionKey)?.data) ?? revision;
    return baselineOf(getRevisionRows(documentId), revision, targetEdition);
  }

  function setEditionHead(revision, now) {
    const { documentId, editionKey, revisionId } = revision;
    if (statements.setEditionHead.run(revisionId, documentId, editionKey, revisionId).changes) {
      statements.updateDocumentTime.run(isoTime(now), documentId);
      statements.dirtyProjection.run();
    }
  }

  function getStoredPublication(documentId, revisionId) {
    const row = statements.publication.get(documentId, revisionId);
    return row ? { ...decode(row.data), currentOfficialStatus: decode(row.edition_json).officialStatus } : null;
  }

  function readPublication(record, summaryOnly = false) {
    if (!record) return null;
    const { documentId, revisionId } = record.revision;
    if (!summaryOnly) return getStoredPublication(documentId, revisionId);
    const row = statements.publicationSummary.get(documentId, revisionId);
    return {
      revision: decode(row.revision_json), currentOfficialStatus: decode(row.edition_json).officialStatus,
      publishedAt: row.published_at, baselineRevisionId: row.baseline_revision_id,
      analysis: { concepts: row.summary ? [{summary: row.summary}] : [], coverage: decode(row.coverage) },
    };
  }

  function requireLease(jobId, leaseToken, now) {
    const job = statements.getJob.get(jobId);
    if (!leaseToken || job?.status !== 'running' || job.lease_token !== leaseToken || job.lease_expires_at <= now) {
      throw fail('STALE_LEASE', 'The job lease has expired or changed');
    }
    return job;
  }

  function finishJob(job, { status, availableAt, result = null, failure = null }) {
    const now = milliseconds(clock());
    const updated = statements.finishJob.run(
      status, availableAt ?? now, encode(result), encode(failure), job.job_id, job.lease_token, now
    );
    if (updated.changes !== 1) throw fail('STALE_LEASE', 'The job lease has expired or changed');
    if (status === 'completed') {
      statements.checkEdition.run(now, encode(result), job.document_id, job.edition_key);
    }
    return decodeJob(statements.getJob.get(job.job_id));
  }

  function readProgress(row) {
    return {
      id: row.document_id,
      completed: Boolean(row.completed),
      updatedAt: row.updated_at,
      userNotes: statements.notes.all(row.document_id).map(({ data }) => decode(data)),
    };
  }

  return {
    snapshot(action) { return transaction(db, action, 'BEGIN'); },
    project(action) { return transaction(db, action); },
    leaseCollection(owner, ttlMs) {
      return transaction(db, () => {
        const previous = decode(db.prepare("SELECT data FROM metadata WHERE key = 'collection-lock'").get()?.data);
        const now = milliseconds(clock());
        if (previous && previous.owner !== owner && previous.until > now) return false;
        db.prepare("INSERT OR REPLACE INTO metadata (key,data) VALUES ('collection-lock',?)")
          .run(encode({owner,until:now+ttlMs}));
        return true;
      });
    },
    releaseCollection(owner) {
      db.prepare("DELETE FROM metadata WHERE key = 'collection-lock' AND json_extract(data,'$.owner') = ?").run(owner);
    },
    getLastRun() { return decode(db.prepare("SELECT data FROM metadata WHERE key = 'last-run'").get()?.data); },
    saveLastRun(run) {
      db.prepare("INSERT OR REPLACE INTO metadata (key,data) VALUES ('last-run',?)").run(encode(run));
    },

    importLegacy(state = {}) {
      return transaction(db, () => {
        if (statements.legacyMeta.get()) return false;
        const { specs = [], logs = [], ...metadata } = state ?? {};
        const legacyCatalog = new Map(ALL_SPECS.map((spec) => [spec.id, spec]));
        const documents = new Map(legacyCatalog);
        const logsByDocumentTime = new Map();
        for (const log of logs) {
          const key = encode([log.specId, log.timestamp]);
          const matchingLogs = logsByDocumentTime.get(key) ?? [];
          matchingLogs.push(log);
          logsByDocumentTime.set(key, matchingLogs);
        }
        for (const spec of specs) {
          validateFields(spec, ['id']);
          documents.set(spec.id, { ...documents.get(spec.id), ...spec });
        }

        for (const [id, spec] of documents) {
          const { userNotes = [], completed = false, updatedAt = `${SNAPSHOT_DATE}T00:00:00Z`, ...content } = spec;
          statements.createDocument.run(id);
          statements.updateLegacyDocument.run(encode({
            ...content,
            origin: legacyCatalog.has(id) ? 'editorial-seed' : 'legacy-document',
            relationshipOrigin: 'legacy-editorial',
          }), Number(Boolean(completed)), updatedAt, id);

          const detailCounts = new Map();
          for (const note of userNotes) {
            const key = encode([note.timestamp, legacyNoteDetail(note)]);
            detailCounts.set(key, (detailCounts.get(key) ?? 0) + 1);
          }
          for (const note of [...userNotes].reverse()) {
            const matchingLogs = logsByDocumentTime.get(encode([id, note.timestamp]));
            const uniqueDetail = detailCounts.get(encode([note.timestamp, legacyNoteDetail(note)])) === 1;
            statements.insertNote.run(id, encode({ ...note, origin: legacyNoteOrigin(note, matchingLogs, uniqueDetail) }));
          }
        }

        for (const log of [...logs].reverse()) {
          statements.insertLog.run(encode({ ...log, origin: log.origin ?? legacyLogOrigin(log) }));
        }
        statements.saveLegacyMeta.run(encode({ snapshotDate: SNAPSHOT_DATE, ...metadata }));
        statements.dirtyProjection.run();
        return true;
      });
    },

    getLegacyState() {
      return transaction(db, () => ({
        ...decode(statements.legacyMeta.get()?.data),
        specs: statements.legacyDocuments.all().map((row) => ({ ...decode(row.legacy_json), ...readProgress(row) })),
        logs: statements.logs.all().map(({ data }) => decode(data)),
      }), 'BEGIN');
    },

    getDiscoveryCursor() {
      return decode(statements.discoveryCursor.get()?.data);
    },

    setDiscoveryCursor(cursor) {
      statements.saveDiscoveryCursor.run(encode(cursor));
    },

    upsertCandidate(candidate) {
      validateFields(candidate, candidateFields);
      return transaction(db, () => writeCandidate(candidate));
    },

    listCandidates() {
      return db.prepare('SELECT data FROM candidates ORDER BY document_id').all().map(({ data }) => decode(data));
    },

    getCandidate(documentId) {
      return decode(statements.getCandidate.get(documentId)?.data);
    },

    refreshEdition(edition) {
      validateFields(edition, requiredEditionFields);
      return transaction(db, () => writeEdition(edition));
    },

    enqueueEdition(edition, { recheck = false, now = clock() } = {}) {
      validateFields(edition, requiredEditionFields);
      return transaction(db, () => {
        writeEdition(edition);
        const alreadyOpen = statements.openJob.get(edition.documentId, edition.editionKey);
        if (alreadyOpen) return decodeJob(alreadyOpen);
        const previous = statements.latestJob.get(edition.documentId, edition.editionKey);
        if (previous && !recheck) return null;
        return decodeJob(statements.queueJob.get(edition.documentId, edition.editionKey, encode(edition), milliseconds(now)));
      });
    },

    getEdition(documentId, editionKey) {
      const row = statements.getEdition.get(documentId, editionKey);
      return row ? {
        ...decode(row.data),
        lastCheckedAt: row.last_checked_at,
        lastResult: decode(row.last_result),
      } : null;
    },

    getCollectionCandidate(documentId, enabledTracks) {
      return decode(statements.allowedCandidate.get(documentId, encode(['legacy', ...enabledTracks]))?.data);
    },

    claimJob({ now = clock(), availableBefore = now, leaseMs = 300_000, enabledTracks } = {}) {
      if (!Number.isSafeInteger(leaseMs) || leaseMs <= 0) throw new TypeError('leaseMs must be a positive integer');
      const time = milliseconds(now);
      const tracks = enabledTracks ? encode(['legacy', ...enabledTracks]) : null;
      return decodeJob(statements.claimJob.get(
        randomUUID(), milliseconds(time + leaseMs), tracks, milliseconds(availableBefore), time, tracks, tracks,
      ));
    },

    completeJob(jobId, leaseToken, result) {
      return transaction(db, () => {
        const job = requireLease(jobId, leaseToken, milliseconds(clock()));
        return finishJob(job, { status: 'completed', result });
      });
    },

    checkpointAcquisition(jobId, leaseToken, revision, validators) {
      transaction(db, () => {
        const job = requireLease(jobId, leaseToken, milliseconds(clock()));
        if (revision.documentId !== job.document_id || revision.editionKey !== job.edition_key) {
          throw new TypeError('Acquisition does not match the claimed edition');
        }
        const acquisitionId = randomUUID();
        db.prepare("INSERT INTO metadata (key,data) VALUES (?,?)")
          .run('acquisition:' + acquisitionId, encode(revision));
        db.prepare('UPDATE jobs SET result = ? WHERE job_id = ?')
          .run(encode({acquisitionId, validators}), jobId);
      });
    },

    clearAcquisition(jobId, leaseToken) {
      transaction(db, () => {
        requireLease(jobId, leaseToken, milliseconds(clock()));
        db.prepare('UPDATE jobs SET result = NULL WHERE job_id = ?').run(jobId);
      });
    },

    getAcquisition(revisionId) {
      return decode(db.prepare('SELECT data FROM metadata WHERE key = ?').get('acquisition:' + revisionId)?.data);
    },

    retryJob(jobId, leaseToken, failure) {
      return transaction(db, () => {
        const now = milliseconds(clock());
        const job = requireLease(jobId, leaseToken, now);
        return finishJob(job, {
          status: failure.terminal ? 'failed' : 'retry',
          result: decode(job.result),
          availableAt: milliseconds(failure.retryAt ?? now),
          failure: failure instanceof Error ? { ...failure, message: failure.message } : failure,
        });
      });
    },

    listJobs() {
      return db.prepare('SELECT * FROM jobs ORDER BY job_id').all().map(decodeJob);
    },

    getPublishedRevision(documentId, revisionId) {
      return decode(db.prepare('SELECT revision_json FROM publications WHERE document_id = ? AND revision_id = ?')
        .get(documentId, revisionId)?.revision_json);
    },

    readOriginal(revision) {
      if (!/^[a-f0-9]{64}$/.test(revision.sha256) || revision.blobPath !== join(blobDir, revision.sha256)
        || !lstatSync(blobDir).isDirectory()) {
        throw fail('CORRUPT_ORIGINAL','Invalid stored original location');
      }
      let fd;
      try {
        fd = openSync(revision.blobPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
        if (!fstatSync(fd).isFile()) throw fail('CORRUPT_ORIGINAL', 'Invalid original file');
        const bytes = readFileSync(fd);
        if (createHash('sha256').update(bytes).digest('hex') !== revision.sha256) {
          throw fail('CORRUPT_ORIGINAL','Stored original failed verification');
        }
        return bytes;
      } catch (error) {
        if (['ENOENT','ELOOP'].includes(error.code)) throw fail('CORRUPT_ORIGINAL','Original unavailable');
        throw error;
      } finally {
        if (fd !== undefined) closeSync(fd);
      }
    },

    storeRevision(edition, { bytes, filename, finalUrl, retrievedAt = clock() }, { repair = false } = {}) {
      validateFields(edition, requiredEditionFields);
      if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
        throw new TypeError('An original revision requires non-empty bytes');
      }
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      const retrieved = isoTime(retrievedAt);
      return {
        ...edition,
        revisionId: revisionIdFor({ ...edition, sha256 }),
        sha256,
        blobPath: storeBlob(blobDir, sha256, bytes, repair),
        retrievedAt: retrieved,
        filename,
        finalUrl: finalUrl ?? edition.downloadUrl,
      };
    },

    findBaseline(revision) {
      return transaction(db, () => readPublication(selectBaseline(revision)), 'BEGIN');
    },

    publish({ jobId, leaseToken, publication, result = {} }) {
      return transaction(db, () => {
        const now = milliseconds(clock());
        const job = requireLease(jobId, leaseToken, now);
        const { revision: submitted } = publication;
        validateFields(submitted, [...requiredEditionFields, 'revisionId', 'sha256', 'blobPath', 'retrievedAt']);
        const edition = decode(job.edition_json);
        if (requiredEditionFields.some((field) => submitted[field] !== edition[field])) {
          throw new TypeError('Publication revision does not match the claimed edition');
        }
        const { revisionId, sha256, blobPath, retrievedAt, filename, finalUrl = edition.downloadUrl } = submitted;
        const revision = { ...edition, revisionId, sha256, blobPath, retrievedAt: isoTime(retrievedAt), filename, finalUrl };
        if (!/^[0-9a-f]{64}$/.test(revision.sha256)
          || revision.revisionId !== revisionIdFor(revision)
          || revision.blobPath !== join(blobDir, revision.sha256)) {
          throw new TypeError('Publication revision requires a stored original');
        }
        verifyStoredBlob(revision.blobPath, revision.sha256);
        const existing = getStoredPublication(revision.documentId, revision.revisionId);
        if (existing) {
          setEditionHead(existing.revision, now);
          finishJob(job, { status: 'completed', result: { ...result, revisionId: revision.revisionId, inserted: false } });
          return { publication: existing, inserted: false };
        }

        if (!Array.isArray(publication.sections) || !publication.sections.length || !publication.analysis
          || typeof publication.analysis !== 'object' || Array.isArray(publication.analysis)) {
          throw new TypeError('Publication requires parsed sections and analysis');
        }
        const baseline = selectBaseline(revision);
        const baselineRevisionId = baseline?.revision.revisionId ?? null;
        if (!Object.hasOwn(publication, 'baselineRevisionId') || publication.baselineRevisionId !== baselineRevisionId) {
          throw fail('STALE_BASELINE', 'The publication must name its current comparison baseline');
        }
        const saved = {
          ...publication,
          revision,
          baselineRevisionId,
          diff: baseline ? publication.diff ?? null : null,
          publishedAt: isoTime(now),
        };
        statements.insertPublication.run(
          revision.documentId, revision.editionKey, revision.sha256, revision.revisionId, encode(revision), encode(saved)
        );
        setEditionHead(revision, now);
        finishJob(job, { status: 'completed', result: { ...result, revisionId: revision.revisionId, inserted: true } });
        return { publication: getStoredPublication(revision.documentId, revision.revisionId), inserted: true };
      });
    },

    publishedGraph() {
      return db.prepare(`
        SELECT revision_json, json_extract(data,'$.analysis.relationships') AS edges,
               json_extract(data,'$.analysis.unresolvedReferences') AS pending
        FROM publications ORDER BY sequence
      `).all().map(row => ({revision:decode(row.revision_json), analysis:{
        relationships:decode(row.edges) ?? [], unresolvedReferences:decode(row.pending) ?? [],
      }}));
    },

    listPublications(documentId, { summaryOnly = false } = {}) {
      return transaction(db, () => {
        const revisions = getRevisionRows(documentId);
        if (documentId !== undefined) {
          return revisions
            .sort((left, right) => compareDefaultEditions(right.edition, left.edition)
              || Number(right.isHead) - Number(left.isHead)
              || right.sequence - left.sequence)
            .map(record => readPublication(record, summaryOnly));
        }

        const current = new Map();
        for (const record of revisions) {
          const id = record.revision.documentId;
          const prior = current.get(id);
          if (!prior || compareByDefault(record, prior) > 0) current.set(id, record);
        }
        return [...current.keys()].sort().map((id) => readPublication(current.get(id), summaryOnly));
      }, 'BEGIN');
    },

    getPublication(documentId, revisionId) {
      if (revisionId !== undefined) return getStoredPublication(documentId, revisionId);
      return transaction(db, () => {
        const heads = getRevisionRows(documentId).filter((record) => record.isHead);
        return readPublication(latest(heads, compareByDefault));
      }, 'BEGIN');
    },

    getReadingState(documentId) {
      return transaction(db, () => {
        const row = statements.readingDocument.get(documentId);
        return row ? readProgress(row) : null;
      }, 'BEGIN');
    },

    addNote(documentId, content, { now = clock() } = {}) {
      const text = typeof content === 'string' ? content.trim() : '';
      if (!text) throw new TypeError('Note content is required');
      return transaction(db, () => {
        const row = statements.readingDocument.get(documentId);
        if (!row) return null;
        const timestamp = isoTime(now);
        const candidate = decode(statements.getCandidate.get(documentId)?.data);
        const code = candidate?.code ?? decode(row.legacy_json)?.code ?? documentId;
        const note = { content: text, timestamp, origin: 'user' };
        const log = {
          id: `log-${randomUUID()}`,
          timestamp,
          specId: documentId,
          action: 'note',
          title: `${code} 학습 메모 및 위키 보강 기록`,
          detail: text.slice(0, 140),
          origin: 'user',
        };
        statements.insertNote.run(documentId, encode(note));
        statements.insertLog.run(encode(log));
        statements.updateDocumentTime.run(timestamp, documentId);
        statements.dirtyProjection.run();
        return { note, log };
      });
    },

    setReadingState(documentId, completed) {
      return transaction(db, () => {
        if (!statements.readingDocument.get(documentId)) return null;
        const value = Number(Boolean(completed));
        if (statements.updateReading.run(value, documentId, value).changes) statements.dirtyProjection.run();
        return { id: documentId, completed: Boolean(completed) };
      });
    },

    getProjectionState() {
      const { generation, projected_generation: projectedGeneration } = statements.projection.get();
      return { generation, projectedGeneration, dirty: generation > projectedGeneration };
    },

    markProjected(generation) {
      if (!Number.isSafeInteger(generation) || generation < 0) throw new TypeError('Invalid projection generation');
      statements.markProjected.run(generation);
    },

    close() {
      if (db.isOpen) db.close();
    },
  };
}
