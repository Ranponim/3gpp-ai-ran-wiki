# Backend Standards Wiki Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal** — Automatically discover, acquire, analyze and publish official standards with auditable evidence. Deliver 6G discovery first and activate the RAN protocol and NG scope after that path is verified.

**Architecture** — Keep the Express service and React application. Use one SQLite store for the work queue and published state, keep original bytes by hash, and generate the Markdown tree from committed publications. Server workers discover and acquire official editions, parse and analyze them, and publish complete results in one transaction. React reads those results through the existing Wiki API extended with edition and evidence views.

**Tech stack** — Node.js 24+ (`node:sqlite`, `node:test`, `fetch`), Express, React, TypeScript, Vite, AdmZip, PDF.js and a server-side configurable structured-output LLM client.

**Spec** — `docs/superpowers/specs/2026-12-06-backend-standards-wiki-design.md`

## Global constraints

- Preserve the existing 45 documents, any additional legacy documents, and reading progress and notes. Mark editorial content and generated legacy notes with their origins.
- Initial collection uses official 3GPP and ITU sources with a preference for English originals. Source status and version determine default display. Preserve older published editions and original bytes.
- Enable new 6G and IMT-2030 documents in phase 1. Enable new 5G NR PHY, MAC, RLC, PDCP, SDAP, RRC, NG-U and NG-C documents after phase 1 acceptance. Exclude NAS, core internals, OAM and individual meeting contributions from phase 2 admission.
- Never infer normative authority from wording alone. Publish evidence only after validating version, section and location against parsed source. Both endpoints of inferred relationships require validated evidence.
- Keep service credentials on the server. Parameterize collection schedule, host rate, download budget and LLM budget. Admin initiation is via server scheduler or CLI. Browser collection controls are removed.
- SQLite is authoritative for API reads. The Markdown tree is a recoverable projection. Job leases and blob identity allow retries and concurrent CLI invocation without double publication.

## Review focus

- Replaced bytes under the same official version preserve both revisions, with the last revision as the comparison baseline. Task 1.
- Five-series draft codes and versioned ITU links can mislead generic sorting or cause false discovery. Task 2.
- Empty or scanned PDF must preserve the current publication and expose the processing error. Task 3.
- An LLM can invent an excerpt, mislabel a study proposal or claim a relationship to an unpublished target. Task 4.
- A crash after SQL commit and before Markdown export leaves API reads consistent and retries export. Task 5.

## Task 1 — Durable collection and publication state

**Files** — `server/standards/store.mjs`, `server/standards/identity.mjs`, `server/test/standards-store.test.mjs`, `package.json`, `.gitignore`.

**Interfaces** — `openStandardsStore({ dbPath, rawDir })`; methods `importLegacy(state)`, `upsertCandidate(candidate)`, `enqueueEdition(edition)`, `claimJob({ now, leaseMs })`, `completeJob(jobId, leaseToken, result)`, `retryJob(jobId, leaseToken, failure)`, `publish({ jobId, leaseToken, publication })`, `listPublications()`, `getPublication(documentId, revisionId?)`. `Candidate` has `documentId`, `authority`, `code`, `sourceUrl`, `track`, `reason`, `status`. `Edition` adds `editionKey`, `releaseKey`, `version`, `officialStatus`, `downloadUrl`, `format`, `language`. `Revision` adds `revisionId`, `sha256`, `blobPath`, `retrievedAt`.

- [ ] Add `test('recovers an expired lease without accepting a stale worker')`, asserting the retried claim has a different lease token and the original token cannot publish.
- [ ] Add `test('keeps same-version replacement and distinct release baselines')`, asserting the same hash deduplicates, a changed hash preserves the prior revision, and same-release comparison wins over a newer unrelated branch. Include legacy notes and an inaugural official revision with no diff against editorial seeds.
- [ ] Run `node --test server/test/standards-store.test.mjs` and observe the missing module failure.
- [ ] Implement SQLite migrations and transactional job/publication records. Use SHA-256 content storage and a unique key on document, edition and hash. Use lease owner tokens as write fences. Import legacy records once, by stable ID, and add server-owned notes and reading state mutations to the store interface.
- [ ] Run the test again and verify all cases pass, including re-open of the database.
- [ ] Commit the storage change as `feat: persist standards jobs and editions`.

## Task 2 — Official discovery, admission and downloads

**Files** — `server/standards/sources/3gpp.mjs`, `server/standards/sources/itu.mjs`, `server/standards/sources/http.mjs`, `server/standards/discovery.mjs`, `server/test/standards-discovery.test.mjs`, `server/test/fixtures/standards/`.

**Interfaces** — Each adapter exposes `discover({ track, fetchPage }) -> Candidate[]` and `listEditions(candidate, { fetchPage }) -> Edition[]`. `resolveCitation({ authority, code }, { fetchPage }) -> Candidate | null` resolves canonical metadata. `classifyCandidate(metadata, enabledTracks) -> { track, reason } | null`. `collectEditions({ store, adapters, enabledTracks, budget })` writes candidates and queues unseen editions. `downloadEdition(edition, { fetchPage, maxBytes }) -> { filename, bytes, finalUrl }`.

- [ ] Capture official response fixtures for 3GPP archive and 6G work-item links, and ITU IMT-2030 list, product page and edition selector. Record each fixture's canonical source URL. Verify live markup before writing selectors.
- [ ] Add tests for numerical 3GPP branch sorting, official status and date selection for ITU, a new 6G spec outside the 45, an unrelated cited document, redirects to an unapproved origin, and bounded download reads. Expect the unrelated document to retain candidate status and the unapproved origin to be rejected before following it.
- [ ] Run `node --test server/test/standards-discovery.test.mjs` and observe the missing adapter failure.
- [ ] Implement authority-specific listing and version normalization, explicit 6G admission, canonical reference resolution, and a shared request wrapper with bounded response size, timeouts and host-specific rate control. Compare all branch heads. Use remote validators when present and periodic bounded rechecks otherwise to detect same-version replacements.
- [ ] Run the test and an opt-in read-only smoke against each authority. Record discovered IDs, editions and downloadable sources. Prefer fixtures for repeatable tests.
- [ ] Commit as `feat: discover official standards editions`.

## Task 3 — Source preprocessing and edition diffs

**Files** — `server/standards/parse.mjs`, `server/standards/diff.mjs`, `server/test/standards-parse.test.mjs`, `server/test/fixtures/standards/`, package manifests.

**Interfaces** — `parseEdition({ filename, bytes }) -> { sections, references }`. A section has `id`, `number`, `title`, `text`, `locations`, `tables`. A location identifies PDF page and text offsets or document part and paragraph/cell position. `diffSections(previousSections, currentSections) -> { added, removed, modified }` returns section IDs and before/after anchors.

- [ ] Add fixtures for archive with a main document and ancillary files, DOCX headings and table, a text PDF with page anchors, and an empty-text PDF. Test explicit references, reliable heading extraction, stable IDs, diff categories, and the typed `unreadable-source` failure.
- [ ] Run `node --test server/test/standards-parse.test.mjs` and observe the missing parser failure.
- [ ] Implement binary parsing with bounded ZIP entries and PDF.js text extraction. Preserve original source offsets alongside normalized text. Filter title duplicates from tables of contents where the source distinguishes them. Reject unsupported or unreadable originals before analysis. Implement section comparison that operates on normalized clause text and carries both sets of anchors.
- [ ] Run the parser tests and confirm no partial extraction is returned for unreadable input.
- [ ] Commit as `feat: parse official sources into anchored clauses`.

## Task 4 — Grounded knowledge and cross-document relationships

**Files** — `server/standards/analyze.mjs`, `server/standards/evidence.mjs`, `server/standards/llm.mjs`, `server/test/standards-analysis.test.mjs`.

**Interfaces** — `analyzeRevision({ revision, parsed, relatedPublications, model, budget }) -> { concepts, requirements, relationships, unresolvedReferences, coverage }`. `model.extract({ task, sections, candidates, signal }) -> object`; `validateEvidence(evidence, parsedRevisions) -> Evidence | null`. Evidence has `documentId`, `revisionId`, `sectionId`, `location`, `quote`. `Publication` has `revision`, `sections`, `analysis`, `diff`, `publishedAt`.

- [ ] Add tests with a fake model for exact evidence matches, invented excerpts, normative-looking study text, unpublished relationship targets and model timeout. Expect item-level omissions to contribute to coverage, an unresolved target to remain a candidate, and a request failure to block publication for the revision.
- [ ] Run `node --test server/test/standards-analysis.test.mjs` and observe the missing analyzer failure.
- [ ] Implement bounded, structured model calls over sections and candidate comparisons. Validate schema, endpoint identities, quotations and location anchors. Gate normative status on official metadata and evidence. Publish the defined relationship types, preserving distinction between citations and inferences. Preserve coverage counts and fail the job if a scheduled section request fails.
- [ ] Run the analysis tests. Validate the configured provider separately with an opt-in request on a public standards excerpt.
- [ ] Commit as `feat: extract clause-grounded standards knowledge`.

## Task 5 — Worker, publication, phase 1 acceptance and read API

**Files** — `server/standards/worker.mjs`, `server/standards/run.mjs`, `server/standards/wiki-view.mjs`, `server/index.mjs`, `server/wiki-store.mjs`, `server/test/standards-workflow.test.mjs`, `README.md`, `package.json`.

**Interfaces** — `runCollection({ store, adapters, model, config, signal }) -> RunSummary`; `buildWikiView(store) -> WikiSummaryResponse`; `getWikiEdition({ store, documentId, revisionId }) -> Publication | null`. Extend summary and detail responses with edition, coverage and evidence metadata. Add `GET /api/wiki/docs/:id/versions` and `GET /api/wiki/docs/:id/versions/:revisionId`; preserve user-note and reading-state routes. `npm run wiki:collect` supports one scheduled-equivalent run and an explicit dry run for discovery.

- [ ] Add an integration test with fixture sources and a fake model that discovers a previously unlisted 6G standard, publishes it, adds a new edition, displays a diff, resolves an in-scope citation and records an out-of-scope citation. Assert an identical rerun makes no publication, a job failure preserves the current detail response, and a forced export failure is repaired without a duplicate commit.
- [ ] Run `node --test server/test/standards-workflow.test.mjs` and observe the missing workflow failure.
- [ ] Implement a non-overlapping scheduler, the one-shot CLI and job resume by lease. Route supported files in the server inbox through the queue and archive them after successful acquisition. Render Markdown from the authoritative snapshot after publication, retry dirty exports, and expose published data and operational status through the API. Keep notes and reading state in the same store. Remove the legacy browser ingestion endpoints together with the UI in Task 6.
- [ ] Run `node --test server/test/*.test.mjs` and the official read-only smoke. With configured model access, verify an actual previously unlisted official 6G standard is downloaded and published in a temporary data directory and document the edition, official URL, and a validated evidence anchor. Record whether model access prevented that acceptance gate.
- [ ] Commit as `feat: automate standards wiki publication`.

## Task 6 — Reader-only frontend and phase 2 RAN scope

**Files** — `src/hooks/useWikiData.ts`, `src/types/spec.ts`, `src/App.tsx`, `src/components/{TopNav,WorkspaceOverview,DocumentReader,WikiWorkbench,Topology3D}.tsx`, `src/data/seedCatalog.ts`, `src/components/DropZoneWidget.tsx`, `server/index.mjs`, `server/standards/discovery.mjs`, `server/test/standards-discovery.test.mjs`, `README.md`.

**Interfaces** — `loadEdition(documentId, revisionId)` consumes the edition endpoint from Task 5. The document reader consumes publication revision, official source, section changes, coverage, requirements and evidence-backed typed relations. Graph edges navigate to published document details and evidence.

- [ ] Add RAN admission tests with official-scope fixtures for PHY, MAC, RLC, PDCP, SDAP, RRC, NG-U and NG-C plus NAS and core-only exclusions. Assert phase 1 config cannot admit a phase 2 candidate and overlapping 6G/RAN candidates preserve one document identity.
- [ ] Run `node --test server/test/standards-discovery.test.mjs` and observe the RAN admission failures.
- [ ] Implement RAN classification from official work items, specification metadata and section scope. Keep phase 2 behind explicit server config and enable it only after the phase 1 acceptance gate.
- [ ] Add edition selection, source and status, changed sections, requirements and typed relation evidence to the current views. Replace the embedded fallback with clear server loading, stale-data and failure states. Delete browser uploads, manual sync controls and legacy mutation routes used only for collection. Preserve learning notes and reading state.
- [ ] Run `node --test server/test/*.test.mjs`, `npm run typecheck`, and `npm run build`. Use the normal web entry point against a temporary fixture workspace and verify search, edition selection, evidence navigation, note saving and the unavailable-server state. Check that no browser request starts collection and no server secret is included in the built frontend.
- [ ] Commit as `feat: show standards evidence and extend RAN coverage`.
