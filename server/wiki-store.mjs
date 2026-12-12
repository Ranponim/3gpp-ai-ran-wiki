import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SPECS, SNAPSHOT_DATE } from '../shared/specs-catalog.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
export const WIKI_DIR = path.resolve(process.env.WIKI_DATA_DIR || path.join(ROOT_DIR, 'wiki'));
export const WIKI_DOCS_DIR = path.join(WIKI_DIR, 'docs');
export const WIKI_RAW_DIR = path.join(WIKI_DIR, 'raw');
export const WIKI_DROP_DIR = path.join(WIKI_DIR, 'drop');
export const WIKI_INDEX_PATH = path.join(WIKI_DIR, 'index.md');
export const WIKI_LOG_PATH = path.join(WIKI_DIR, 'log.md');
export const WIKI_STATE_PATH = path.join(WIKI_DIR, 'state.json');

export async function ensureWikiDirectories() {
  await Promise.all([
    fs.mkdir(WIKI_DIR, { recursive: true }),
    fs.mkdir(WIKI_DOCS_DIR, { recursive: true }),
    fs.mkdir(WIKI_RAW_DIR, { recursive: true }),
    fs.mkdir(WIKI_DROP_DIR, { recursive: true }),
  ]);
}

export function markdownDocumentName(id) {
  return /^[\p{L}\p{M}\p{N}_.-]+$/u.test(id) && Buffer.byteLength(id) <= 190
    ? id : '~' + createHash('sha256').update(id).digest('hex');
}

export function renderSpecMarkdown(spec) {
  const upstreamLinks = spec.upstream?.length
    ? spec.upstream.map((id) => `- Upstream: [[${markdownDocumentName(id)}]]`).join('\n')
    : '- Upstream: (Root / Foundational Baseline)';
  const downstreamLinks = spec.downstream?.length
    ? spec.downstream.map((id) => `- Downstream: [[${markdownDocumentName(id)}]]`).join('\n')
    : '- Downstream: (Terminal / Leaf Normative or Study Spec)';
  const relatedLinks = spec.related?.length
    ? spec.related.map((id) => `- Cross-WG Related: [[${markdownDocumentName(id)}]]`).join('\n')
    : '- Cross-WG Related: None';

  const pillarsMd = (spec.keyPillars || [])
    .map((p) => `### ${p.title}\n${p.detail}`)
    .join('\n\n');

  const clausesMd = (spec.clauses || [])
    .map(
      (c) =>
        `- **${c.section} ${c.title}**: ${c.summary}${
          c.highlight ? `\n  > **Expert Highlight:** ${c.highlight}` : ''
        }`
    )
    .join('\n');

  const takeawaysMd = (spec.keyTakeaways || []).map((t) => `- ${t}`).join('\n');

  const outlineMd = (spec.rawOutline || []).map((o) => `- ${o}`).join('\n');

  const notesMd =
    spec.userNotes && spec.userNotes.length
      ? spec.userNotes.map((n) => `- [${n.timestamp} · ${n.origin ?? 'legacy'}] ${n.content}`).join('\n')
      : '- (저장된 학습 메모 없음)';

  return `---
id: ${spec.id}
code: ${spec.code}
body: ${spec.body}
docType: ${spec.docType}
category: ${spec.category}
release: ${spec.release}
workingGroup: ${spec.workingGroup}
status: ${spec.status}
priority: ${spec.priority}
portalUrl: ${spec.portalUrl}
archiveUrl: ${spec.archiveUrl || ''}
updatedAt: ${spec.updatedAt}
---

# ${spec.code} — ${spec.shortTitle}

> **Official Title:** ${spec.officialTitle}  
> **Classification:** ${spec.subCategory} · **Working Group:** ${spec.workingGroup} · **Release:** ${spec.release} · **Status:** ${spec.status}

## 핵심 요약 (Executive Summary)
${spec.summary}

### 왜 중요한가 (Why a 3GPP Expert Needs This)
${spec.whyItMatters}

## 주요 기술 기둥 (Key Technical Pillars)
${pillarsMd || '- (Pending extraction)'}

## 주요 항목 및 조항 분석 (Key Clauses)
${clausesMd || '- (Pending clause extraction)'}

## 3GPP 전문가가 알아야 할 핵심 (Expert Takeaways)
${takeawaysMd || '- (Pending expert takeaways)'}

## 상관관계 및 계보 (Correlations & Lineage)
${spec.correlationNote}

${upstreamLinks}
${downstreamLinks}
${relatedLinks}

## 원문 구조 및 발췌 (Original Document Structure & Excerpt)
${outlineMd}

\`\`\`text
${spec.rawExcerpt || ''}
\`\`\`

${spec.rawFilePath ? `> Attached Raw Source File: \`${spec.rawFilePath}\`` : ''}

## 점진적 학습 · 에이전트 메모 (Incremental Agent Notes)
${notesMd}
`;
}

export function renderIndexMarkdown(specs, lastSync) {
  const groups = [
    { id: 'six-g', heading: '3GPP 6G 공식 규격' },
    { id: 'ran', heading: '3GPP RAN 프로토콜 규격' },
    { id: 'ai-ran-tr', heading: '1. 3GPP AI-RAN 직접 관련 TR' },
    { id: 'service-5gc-tr', heading: '2. 3GPP AI/ML 일반·서비스·5GC·관리·보안 TR' },
    { id: 'normative-ts', heading: '3. 3GPP AI/ML 규범 TS' },
    { id: 'nwdaf-baseline', heading: '4. AI-RAN 운용 기반 NWDAF 문서' },
    { id: 'itu-r', heading: '5. ITU-R IMT-2030 / IMT-2020 핵심 문서' },
    { id: 'itu-t', heading: '6. ITU-T ML 아키텍처 참조 문서' },
  ];

  const sections = groups
    .map((g) => {
      const items = specs
        .filter((s) => s.category === g.id)
        .map(
          (s) =>
            `- [[${markdownDocumentName(s.id)}]] **${s.code}** (${s.release}, ${s.status}) — ${s.shortTitle} · _${s.officialTitle}_`
        )
        .join('\n');
      return `## ${g.heading}\n${items || '- (없음)'}`;
    })
    .join('\n\n');

  return `# 3GPP 6G & AI-RAN LLM Wiki Master Index

- **Portal Baseline Date:** ${SNAPSHOT_DATE}
- **Total Indexed Specifications:** ${specs.length}
- **Last Agent Sync:** ${lastSync}

## 권장 학습 순서 (Recommended Reading Order)
1. [[itu-r-m2160]] **ITU-R M.2160-0** — 6G(IMT-2030) 전체 목표 및 시나리오
2. [[itu-r-m2516]] **ITU-R M.2516-0** — 2030년 이후 미래 후보 기술 동향
3. [[tr-38-843]] **3GPP TR 38.843** — NR 무선 인터페이스 AI/ML 기초
4. [[tr-38-743]] **3GPP TR 38.743** — NG-RAN AI/ML 확장
5. [[tr-38-744]] **3GPP TR 38.744** — NR 이동성 AI/ML 적용
6. [[tr-38-745]] **3GPP TR 38.745** — Rel-20 NG-RAN AI/ML Phase 3
7. [[itu-t-y3172]] **ITU-T Y.3172** — 미래 네트워크 ML 아키텍처 (MLFO / Sandbox)

${sections}
`;
}

export async function readState() {
  await ensureWikiDirectories();
  try {
    const raw = await fs.readFile(WIKI_STATE_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function writeState(state) {
  await ensureWikiDirectories();
  await fs.writeFile(WIKI_STATE_PATH, JSON.stringify(state, null, 2), 'utf-8');
}

export async function appendLogEntry(entry) {
  await ensureWikiDirectories();
  const line = `- **${entry.timestamp}** \`[${entry.action.toUpperCase()}]\` [[${entry.specId}]] **${entry.title}** — ${entry.detail}\n`;
  try {
    await fs.access(WIKI_LOG_PATH);
    await fs.appendFile(WIKI_LOG_PATH, line, 'utf-8');
  } catch {
    const header = `# LLM Wiki Incremental Agent Log\n\nChronological record of automated parsing, cross-referencing, and document drop ingestion.\n\n`;
    await fs.writeFile(WIKI_LOG_PATH, header + line, 'utf-8');
  }
}

export async function initOrLoadWiki() {
  await ensureWikiDirectories();
  let state = await readState();
  const now = new Date().toISOString();

  if (!state) {
    const seededSpecs = ALL_SPECS.map((s) => ({
      ...s,
      userNotes: [],
      completed: false,
      updatedAt: `${SNAPSHOT_DATE}T00:00:00Z`,
    }));

    const initialLogs = [
      {
        id: 'log-seed-1',
        timestamp: `${SNAPSHOT_DATE}T09:00:00Z`,
        specId: 'itu-r-m2160',
        action: 'seed',
        title: '3GPP / ITU-R / ITU-T 45개 기준 규격 일괄 인덱싱 완료',
        detail:
          '3GPP Portal(2026-09-28) 기준 AI/ML TR 25개, TS 5개, NWDAF 6개, ITU-R 7개, ITU-T 2개 마크다운 위키 및 3D 상관관계 그래프 초기화.',
      },
      {
        id: 'log-seed-2',
        timestamp: `${SNAPSHOT_DATE}T09:05:00Z`,
        specId: 'tr-38-843',
        action: 'correlate',
        title: 'AI-RAN 계층별 읽기 경로 및 상관관계 링크 구축',
        detail:
          'ITU-R M.2160 → M.2516 → TR 38.843 → 38.743 → 38.744 → 38.745 → ITU-T Y.3172 계보 및 Cross-WG 의존성 연결.',
      },
      {
        id: 'log-seed-3',
        timestamp: `${SNAPSHOT_DATE}T09:10:00Z`,
        specId: 'tr-29-832',
        action: 'correlate',
        title: 'Rel-20 6G 프로토콜 및 코어/보안 Phase 2 추적 설정',
        detail:
          'Draft 문서(TR 29.832, TR 33.852) 및 Rel-20 Active 항목(38.745, 23.700-04, 23.700-83, 28.882, 33.785, 33.786) 변경 감시 등록.',
      },
    ];

    state = {
      snapshotDate: SNAPSHOT_DATE,
      lastAgentSync: now,
      specs: seededSpecs,
      logs: initialLogs,
      processedDropFiles: [],
    };

    await writeState(state);
    await syncAllMarkdownFiles(state);

    const logHeader = `# LLM Wiki Incremental Agent Log\n\nChronological record of automated parsing, cross-referencing, and document drop ingestion.\n\n`;
    const logLines = initialLogs
      .map(
        (e) =>
          `- **${e.timestamp}** \`[${e.action.toUpperCase()}]\` [[${e.specId}]] **${e.title}** — ${e.detail}`
      )
      .join('\n');
    await fs.writeFile(WIKI_LOG_PATH, logHeader + logLines + '\n', 'utf-8');
  } else {
    // Ensure any new specs added in shared catalog are merged if absent
    const existingIds = new Set(state.specs.map((s) => s.id));
    let changed = false;
    for (const baseSpec of ALL_SPECS) {
      if (!existingIds.has(baseSpec.id)) {
        state.specs.push({
          ...baseSpec,
          userNotes: [],
          completed: false,
          updatedAt: `${SNAPSHOT_DATE}T00:00:00Z`,
        });
        changed = true;
      }
    }
    if (changed) {
      await writeState(state);
      await syncAllMarkdownFiles(state);
    }
  }

  return state;
}

export async function syncAllMarkdownFiles(state) {
  await ensureWikiDirectories();
  await Promise.all(
    state.specs.map((spec) =>
      fs.writeFile(
        path.join(WIKI_DOCS_DIR, `${spec.id}.md`),
        renderSpecMarkdown(spec),
        'utf-8'
      )
    )
  );
  await fs.writeFile(
    WIKI_INDEX_PATH,
    renderIndexMarkdown(state.specs, state.lastAgentSync),
    'utf-8'
  );
}
