import fs from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
import {
  WIKI_DOCS_DIR,
  WIKI_DROP_DIR,
  WIKI_RAW_DIR,
  appendLogEntry,
  renderSpecMarkdown,
  renderIndexMarkdown,
  WIKI_INDEX_PATH,
  writeState,
} from './wiki-store.mjs';

function stripXmlTags(xml) {
  return xml
    .replace(/<w:p[^>]*>/g, '\n')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripHtmlTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractTextFromBuffer(filename, buffer) {
  const ext = path.extname(filename).toLowerCase();

  if (['.md', '.txt', '.csv', '.log', '.yaml', '.yml'].includes(ext)) {
    return buffer.toString('utf-8');
  }

  if (ext === '.json') {
    try {
      return JSON.stringify(JSON.parse(buffer.toString('utf-8')), null, 2);
    } catch {
      return buffer.toString('utf-8');
    }
  }

  if (ext === '.html' || ext === '.htm') {
    return stripHtmlTags(buffer.toString('utf-8'));
  }

  if (ext === '.docx') {
    try {
      const zip = new AdmZip(buffer);
      const docXml = zip.readAsText('word/document.xml');
      if (docXml) return stripXmlTags(docXml);
    } catch {
      // Fallback below
    }
  }

  if (ext === '.zip') {
    try {
      const zip = new AdmZip(buffer);
      const entries = zip.getEntries();
      const chunks = [`[ZIP Archive Contents (${entries.length} entries)]`];
      for (const entry of entries.slice(0, 12)) {
        chunks.push(`- ${entry.entryName} (${entry.header.size} bytes)`);
        const innerExt = path.extname(entry.entryName).toLowerCase();
        if (innerExt === '.docx') {
          const innerZip = new AdmZip(entry.getData());
          const innerXml = innerZip.readAsText('word/document.xml');
          if (innerXml) {
            chunks.push(stripXmlTags(innerXml).slice(0, 12000));
          }
        } else if (['.md', '.txt', '.html', '.htm'].includes(innerExt)) {
          chunks.push(entry.getData().toString('utf-8').slice(0, 12000));
        }
      }
      return chunks.join('\n\n');
    } catch {
      return `[ZIP Binary: ${filename} (${buffer.length} bytes)]`;
    }
  }

  if (ext === '.pdf') {
    // Lightweight text extraction for uncompressed PDF text streams / metadata
    const rawLatin = buffer.toString('latin1');
    const matches = rawLatin.match(/\(([^()]{3,160})\)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/\\[nrt]/g, ' '))
      .filter((s) => /[A-Za-z0-9가-힣]{3,}/.test(s))
      .slice(0, 400)
      .join('\n');
    if (cleaned.length > 80) {
      return `[PDF Extracted Text — ${filename}]\n\n${cleaned}`;
    }
    return `[PDF Binary Stored — ${filename} (${buffer.length} bytes). Metadata indexed in LLM Wiki.]`;
  }

  return buffer.toString('utf-8');
}

function detectSpecMatches(text, filename, existingSpecs) {
  const haystack = `${filename}\n${text.slice(0, 8000)}`;
  const matched = [];

  for (const spec of existingSpecs) {
    const bareNumber = spec.code.replace(/^(TR|TS|ITU-R|ITU-T)\s+/i, '').replace(/-0$/, '');
    if (
      haystack.toLowerCase().includes(spec.code.toLowerCase()) ||
      haystack.includes(bareNumber)
    ) {
      matched.push(spec.id);
    }
  }
  return matched;
}

function extractSectionsFromText(text) {
  const lines = text.split(/\r?\n/);
  const clauses = [];
  const outline = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const mdHeading = line.match(/^#{1,3}\s+(.+)/);
    const numHeading = line.match(/^(\d+(?:\.\d+){0,2})\s+([A-Z가-힣][^\n]{3,90})$/);
    if (mdHeading) {
      const title = mdHeading[1].trim();
      outline.push(title);
      const nextBody = lines
        .slice(i + 1, i + 4)
        .join(' ')
        .trim()
        .slice(0, 220);
      if (clauses.length < 8) {
        clauses.push({
          section: `§${clauses.length + 1}`,
          title,
          summary: nextBody || '문서 드랍 파싱으로 자동 추출된 주요 섹션입니다.',
        });
      }
    } else if (numHeading) {
      const sec = `§${numHeading[1]}`;
      const title = numHeading[2].trim();
      outline.push(`${numHeading[1]} ${title}`);
      const nextBody = lines
        .slice(i + 1, i + 4)
        .join(' ')
        .trim()
        .slice(0, 220);
      if (clauses.length < 8) {
        clauses.push({
          section: sec,
          title,
          summary: nextBody || '원문 조항 헤더에서 자동 추출된 내용입니다.',
        });
      }
    }
  }
  return { clauses, outline };
}

function extractSummarySnippet(text) {
  const clean = text
    .replace(/^---[\s\S]*?---/, '')
    .replace(/^#+\s.*$/gm, '')
    .trim();
  const paragraphs = clean
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 30);
  return paragraphs.slice(0, 2).join(' ').slice(0, 480) || clean.slice(0, 400);
}

function detectRelease(text) {
  const match = text.match(/Rel(?:ease)?[\s-]?(1[5-9]|2[0-1])/i);
  return match ? `Rel-${match[1]}` : 'Rel-20 / Custom';
}

function detectWorkingGroup(text) {
  const match = text.match(/\b(RAN[1-5]|SA[1-6]|CT[1-6]|WP\s*5D|SG13)\b/i);
  return match ? match[1].toUpperCase() : '3GPP / Custom';
}

function inferSpecIdentity(filename, text) {
  const combined = `${filename} ${text.slice(0, 2000)}`;
  const gppMatch = combined.match(/\b(TR|TS)?\s*(\d{2}\.\d{3}(?:-\d{2})?)\b/i);
  if (gppMatch) {
    const docType = (gppMatch[1] || (gppMatch[2].startsWith('23.4') || gppMatch[2].startsWith('29.5') ? 'TS' : 'TR')).toUpperCase();
    const num = gppMatch[2];
    const code = `${docType} ${num}`;
    const id = `${docType.toLowerCase()}-${num.replace(/\./g, '-')}`;
    const isRan = num.startsWith('38.') || num.startsWith('37.');
    return {
      id,
      code,
      body: '3GPP',
      docType: docType === 'TS' ? 'TS' : 'TR',
      category: isRan ? 'ai-ran-tr' : docType === 'TS' ? 'normative-ts' : 'service-5gc-tr',
      subCategory: isRan ? '3GPP AI-RAN 확장 문서' : '3GPP 추가 파싱 문서',
      stratum: isRan ? '3gpp-ai-ran' : '3gpp-core-service',
      portalUrl: `https://portal.3gpp.org/#/specifications?search=${num}`,
      archiveUrl: `https://www.3gpp.org/ftp/Specs/archive/${num.slice(0, 2)}_series/${num}/`,
    };
  }

  const ituMatch = combined.match(/\b(M\.\d{4}(?:-\d)?|Y\.\d{4})\b/i);
  if (ituMatch) {
    const num = ituMatch[1].toUpperCase();
    const isY = num.startsWith('Y.');
    return {
      id: `${isY ? 'itu-t' : 'itu-r'}-${num.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      code: `${isY ? 'ITU-T' : 'ITU-R'} ${num}`,
      body: isY ? 'ITU-T' : 'ITU-R',
      docType: 'Recommendation',
      category: isY ? 'itu-t' : 'itu-r',
      subCategory: isY ? 'ITU-T 추가 참조 문서' : 'ITU-R 추가 참조 문서',
      stratum: isY ? 'itu-t-ml' : 'itu-r-vision',
      portalUrl: isY
        ? `https://www.itu.int/rec/T-REC-${num}/en`
        : `https://www.itu.int/rec/R-REC-${num}/en`,
      archiveUrl: '',
    };
  }

  const base = path.basename(filename, path.extname(filename));
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, '-')
    .replace(/^-|-$/g, '') || `doc-${Date.now()}`;
  return {
    id: `custom-${slug}`,
    code: base.slice(0, 28),
    body: '3GPP',
    docType: 'Custom',
    category: 'ai-ran-tr',
    subCategory: '사용자 드랍 추가 문서',
    stratum: '3gpp-ai-ran',
    portalUrl: 'https://portal.3gpp.org/',
    archiveUrl: '',
  };
}

export async function ingestDocumentToWiki(state, { filename, buffer, targetSpecId }) {
  const now = new Date().toISOString();
  const safeName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const rawSavePath = path.join(WIKI_RAW_DIR, safeName);
  await fs.writeFile(rawSavePath, buffer);

  const extractedText = extractTextFromBuffer(filename, buffer);
  const { clauses, outline } = extractSectionsFromText(extractedText);
  const detectedRefs = detectSpecMatches(extractedText, filename, state.specs);
  const summarySnippet = extractSummarySnippet(extractedText);

  let targetSpec = targetSpecId
    ? state.specs.find((s) => s.id === targetSpecId)
    : undefined;

  if (!targetSpec && detectedRefs.length === 1) {
    targetSpec = state.specs.find((s) => s.id === detectedRefs[0]);
  } else if (!targetSpec) {
    const inferred = inferSpecIdentity(filename, extractedText);
    targetSpec = state.specs.find((s) => s.id === inferred.id);
  }

  let logEntry;

  if (targetSpec) {
    // Incremental enrichment of existing wiki document
    targetSpec.rawFilePath = `wiki/raw/${safeName}`;
    targetSpec.rawFileContent = extractedText.slice(0, 60000);
    if (outline.length > 0) {
      const mergedOutline = Array.from(new Set([...targetSpec.rawOutline, ...outline]));
      targetSpec.rawOutline = mergedOutline.slice(0, 40);
    }
    if (clauses.length > 0) {
      const existingTitles = new Set(targetSpec.clauses.map((c) => c.title));
      for (const c of clauses) {
        if (!existingTitles.has(c.title)) {
          targetSpec.clauses.push(c);
        }
      }
    }
    const newRelated = detectedRefs.filter(
      (id) => id !== targetSpec.id && !targetSpec.related.includes(id)
    );
    targetSpec.related = [...targetSpec.related, ...newRelated];
    targetSpec.userNotes = [
      {
        timestamp: now,
        content: `[에이전트 드랍 파싱: ${filename}] ${summarySnippet.slice(0, 260)}`,
      },
      ...(targetSpec.userNotes || []),
    ];
    targetSpec.updatedAt = now;

    logEntry = {
      id: `log-${Date.now()}`,
      timestamp: now,
      specId: targetSpec.id,
      action: 'ingest',
      title: `${targetSpec.code} 원문/추가 자료 드랍 파싱 반영 (${filename})`,
      detail: `조항 ${clauses.length}건 및 연관 규격 ${newRelated.length}건 추출 후 LLM Wiki 마크다운 갱신.`,
    };
  } else {
    // Create brand-new specification entry in LLM Wiki
    const identity = inferSpecIdentity(filename, extractedText);
    const newSpec = {
      id: identity.id,
      code: identity.code,
      shortTitle: path.basename(filename, path.extname(filename)).replace(/[_-]+/g, ' '),
      officialTitle:
        outline[0] ||
        `${identity.code} — Ingested Document (${filename})`,
      body: identity.body,
      docType: identity.docType,
      category: identity.category,
      subCategory: identity.subCategory,
      stratum: identity.stratum,
      release: detectRelease(extractedText),
      workingGroup: detectWorkingGroup(extractedText),
      status: 'Ingested',
      priority: 'P2',
      summary:
        summarySnippet ||
        `${filename} 문서를 LLM Wiki 에이전트가 파싱하여 생성한 항목입니다.`,
      whyItMatters:
        '사용자가 직접 드랍하여 지식 베이스에 편입된 신규 문서로, 기존 3GPP/ITU-R 문서군과의 상호참조가 자동 연결되었습니다.',
      keyPillars: clauses.slice(0, 4).map((c) => ({
        title: `${c.section} ${c.title}`,
        detail: c.summary,
      })),
      clauses:
        clauses.length > 0
          ? clauses
          : [
              {
                section: '§1',
                title: 'Ingested Source Content',
                summary: summarySnippet.slice(0, 240) || '원문 뷰어 탭에서 전체 파싱 텍스트를 확인할 수 있습니다.',
              },
            ],
      keyTakeaways: [
        `원본 파일(${filename})에서 총 ${outline.length || 1}개 구조 항목과 ${detectedRefs.length}개 교차 참조가 자동 식별됨.`,
      ],
      upstream: detectedRefs.slice(0, 3),
      downstream: [],
      related: detectedRefs.slice(3),
      correlationNote:
        detectedRefs.length > 0
          ? `본문 분석을 통해 ${detectedRefs.join(', ')} 문서와의 상관관계가 자동 추출됨.`
          : '독립 드랍 문서로 등록되었으며 향후 추가 문서와 자동 연결됩니다.',
      portalUrl: identity.portalUrl,
      archiveUrl: identity.archiveUrl,
      rawOutline: outline.length > 0 ? outline : [filename],
      rawExcerpt: summarySnippet,
      rawFilePath: `wiki/raw/${safeName}`,
      rawFileContent: extractedText.slice(0, 60000),
      userNotes: [
        {
          timestamp: now,
          content: `[신규 문서 생성] ${filename} 드랍으로 자동 생성됨.`,
        },
      ],
      completed: false,
      updatedAt: now,
    };

    state.specs.unshift(newSpec);
    targetSpec = newSpec;

    logEntry = {
      id: `log-${Date.now()}`,
      timestamp: now,
      specId: newSpec.id,
      action: 'ingest',
      title: `신규 문서 ${newSpec.code} 자동 편입 (${filename})`,
      detail: `LLM Wiki 신규 페이지(wiki/docs/${newSpec.id}.md) 생성 및 ${detectedRefs.length}개 상관관계 링크 연결.`,
    };
  }

  state.lastAgentSync = now;
  state.logs = [logEntry, ...(state.logs || [])].slice(0, 100);

  await writeState(state);
  await fs.writeFile(
    path.join(WIKI_DOCS_DIR, `${targetSpec.id}.md`),
    renderSpecMarkdown(targetSpec),
    'utf-8'
  );
  await fs.writeFile(
    WIKI_INDEX_PATH,
    renderIndexMarkdown(state.specs, state.lastAgentSync),
    'utf-8'
  );
  await appendLogEntry(logEntry);

  return { spec: targetSpec, log: logEntry };
}

export async function scanDropFolder(state) {
  let files = [];
  try {
    files = await fs.readdir(WIKI_DROP_DIR);
  } catch {
    return [];
  }

  const results = [];
  for (const file of files) {
    if (file.startsWith('.') || file === 'README.md') continue;
    const fullPath = path.join(WIKI_DROP_DIR, file);
    const stat = await fs.stat(fullPath);
    if (!stat.isFile()) continue;

    const buffer = await fs.readFile(fullPath);
    const ingested = await ingestDocumentToWiki(state, {
      filename: file,
      buffer,
    });
    await fs.unlink(fullPath);
    results.push(ingested);
  }
  return results;
}
