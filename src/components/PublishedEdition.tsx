import { useEffect, useRef } from 'react';
import type { Evidence, Publication, Relationship, SpecDocument } from '../types/spec';

export interface ReaderTarget {
  revisionId?: string;
  sectionId?: string;
  range?: Pick<Evidence['location'], 'start' | 'end'>;
  counterpart?: {
    documentId: string;
    revisionId: string;
    sectionId?: string;
    range?: Pick<Evidence['location'], 'start' | 'end'>;
    type: Relationship['type'];
    inferred: boolean;
  };
}

export const relationshipLabels = {
  'explicit-citation': '명시적 인용',
  'functional-dependency': '기능 의존',
  complements: '보완',
  'revises-replaces': '개정·대체',
};

const requirementLabels: Record<string, string> = {
  requirement: '요구사항', recommendation: '권고', proposal: '연구 제안', informative: '참고',
};

export const panelClass = 'rounded-xl border border-white/10 bg-[#101319] p-4';
export const linkClass = 'text-sm font-medium text-[#aec6ff] underline decoration-[#5b8def]/60 underline-offset-4';

function EvidenceLink({ evidence, onOpen }: {
  evidence: Evidence;
  onOpen: (id: string, target: ReaderTarget) => void;
}) {
  const locations = new Map<string, number[]>();
  for (const anchor of evidence.location.anchors) {
    const label = anchor.kind === 'pdf' ? 'PDF 페이지' : `DOCX ${anchor.part} 문단`;
    const number = anchor.kind === 'pdf' ? anchor.page : anchor.paragraph;
    const values = locations.get(label) ?? [];
    if (!values.includes(number)) values.push(number);
    locations.set(label, values);
  }
  return (
    <div className="mt-2 border-l border-[#5b8def]/50 pl-3 text-sm">
      <blockquote className="whitespace-pre-wrap break-words text-[#c3c6d4]">{evidence.quote}</blockquote>
      <button type="button" className={`mt-1 ${linkClass}`}
        onClick={() => onOpen(evidence.documentId, { revisionId: evidence.revisionId, sectionId: evidence.sectionId, range: evidence.location })}>
        § {evidence.sectionId} 원문 근거
      </button>
      <p className="mt-1 break-words font-mono text-[11px] text-[#8d909e]">
        {[...locations].map(([kind, positions]) => `${kind} ${positions.join(', ')}`).join(' · ')}
        {' · '}{evidence.location.start}–{evidence.location.end}
      </p>
    </div>
  );
}

export function EditionKnowledge({ publication, onOpen }: {
  publication: Publication;
  onOpen: (id: string, target: ReaderTarget) => void;
}) {
  const { analysis, diff, revision, baselineRevisionId } = publication;
  const { coverage } = analysis;
  const omitted = Object.values(coverage.omitted).reduce((sum, count) => sum + count, 0);
  const changes = [
    { label: '추가', entries: diff?.added ?? [] },
    { label: '수정', entries: diff?.modified ?? [] },
    { label: '삭제', entries: diff?.removed ?? [] },
  ];
  return (
    <div className="space-y-4">
      <section className={panelClass}>
        <h2 className="font-semibold">추출 상태</h2>
        <p className="mt-1 text-sm text-[#c3c6d4]">
          {coverage.processedSections}/{coverage.totalSections}개 조항 처리 · 근거 검증에서 제외된 항목 {omitted}개
        </p>
        {!!coverage.scopeExcludedSections && <p className="mt-1 text-sm text-[#c3c6d4]">RAN 범위 밖 조항 {coverage.scopeExcludedSections}개</p>}
        {coverage.relationshipRequestBudgetExhausted && <p className="mt-1 text-sm text-[#ffb960]">관계 비교 요청 한도에 도달했습니다.</p>}
        {omitted > 0 && <p className="mt-1 text-sm text-[#c3c6d4]">
          개념 {coverage.omitted.concepts ?? 0} · 요구사항 {coverage.omitted.requirements ?? 0} · 관계 {coverage.omitted.relationships ?? 0} · 인용 {coverage.omitted.references ?? 0}
        </p>}
      </section>
      <section className={panelClass}>
        <h2 className="font-semibold">이전 판과의 변경 조항</h2>
        {!diff || !baselineRevisionId ? (
          <p className="mt-1 text-sm text-[#c3c6d4]">최초 공식 발행본입니다.</p>
        ) : (
          <div className="mt-2 space-y-2">
            <button type="button" className={linkClass} onClick={() => onOpen(revision.documentId, { revisionId: baselineRevisionId })}>비교 기준판 열기</button>
            {changes.map(({ label, entries }) => (
              <div key={label} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-sm text-[#c3c6d4]">{label} {entries.length}</span>
                {entries.map(({ sectionId }) => (
                  <button type="button" key={sectionId} className={linkClass}
                    onClick={() => onOpen(revision.documentId, { revisionId: label === '삭제' ? baselineRevisionId : revision.revisionId, sectionId })}>
                    § {sectionId}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
      <section className={panelClass}>
        <h2 className="font-semibold">개념</h2>
        {analysis.concepts.length === 0 && <p className="mt-1 text-sm text-[#c3c6d4]">검증된 개념이 없습니다.</p>}
        {analysis.concepts.map(({ name, summary, evidence }, index) => (
          <article key={index} className="mt-3 border-t border-white/10 pt-3">
            <h3 className="text-sm font-medium">{name}</h3>
            <p className="text-sm text-[#c3c6d4]">{summary}</p>
            <EvidenceLink evidence={evidence} onOpen={onOpen} />
          </article>
        ))}
      </section>
      <section className={panelClass}>
        <h2 className="font-semibold">요구사항 · 권고 · 연구 제안</h2>
        {analysis.requirements.length === 0 && <p className="mt-1 text-sm text-[#c3c6d4]">검증된 항목이 없습니다.</p>}
        {analysis.requirements.map(({ classification, summary, evidence }, index) => (
          <article key={index} className="mt-3 border-t border-white/10 pt-3">
            <p className="text-xs font-semibold text-[#ffb960]">{requirementLabels[classification] ?? classification}</p>
            <p className="mt-1 text-sm text-[#c3c6d4]">{summary}</p>
            <EvidenceLink evidence={evidence} onOpen={onOpen} />
          </article>
        ))}
      </section>
    </div>
  );
}

export function EditionSource({
  publication,
  specs,
  incomingRelationships,
  target,
  onOpen,
}: {
  publication: Publication;
  specs: SpecDocument[];
  incomingRelationships?: Relationship[];
  target: ReaderTarget;
  onOpen: (id: string, target: ReaderTarget) => void;
}) {
  const highlighted = useRef<HTMLDetailsElement>(null);
  const byId = new Map(specs.map((item) => [item.id, item.code]));
  useEffect(() => {
    if (!highlighted.current) return;
    highlighted.current.open = true;
    highlighted.current.focus({ preventScroll: true });
    highlighted.current.scrollIntoView({ block: 'center' });
  }, [publication.revision.revisionId, target]);
  return (
    <section className={panelClass}>
      <h2 className="font-semibold">조항 원문</h2>
      <p className="mt-1 break-all text-xs text-[#c3c6d4]">
        {publication.revision.filename} · SHA-256 {publication.revision.sha256}
      </p>
      <div className="mt-3 space-y-2">
        {publication.sections.map((section) => {
          const active = target.sectionId === section.id;
          const range = active ? target.range : undefined;
          const outgoing = publication.analysis.relationships.filter((edge) => edge.sourceEvidence.sectionId === section.id);
          const incoming = (incomingRelationships ?? []).filter((edge) => edge.targetEvidence?.sectionId === section.id);
          const isSelectedCounterpart = (edge: Relationship) => Boolean(
            active &&
            target.counterpart &&
            edge.targetDocumentId === target.counterpart.documentId &&
            edge.targetRevisionId === target.counterpart.revisionId &&
            edge.type === target.counterpart.type,
          );
          const counterpartLinks = [
            ...outgoing.map((edge) => ({
              selected: isSelectedCounterpart(edge),
              label: `${relationshipLabels[edge.type]}${edge.inferred ? ' · 추론' : ''}`,
              documentId: edge.targetDocumentId,
              revisionId: edge.targetRevisionId,
              sectionId: edge.targetEvidence?.sectionId,
              range: edge.targetEvidence?.location,
              description: edge.description,
              quote: edge.targetEvidence?.quote,
            })),
            ...(active && target.counterpart && !outgoing.some(isSelectedCounterpart) ? [{
              selected: true,
              label: `${relationshipLabels[target.counterpart.type]}${target.counterpart.inferred ? ' · 추론' : ''}`,
              documentId: target.counterpart.documentId,
              revisionId: target.counterpart.revisionId,
              sectionId: target.counterpart.sectionId,
              range: target.counterpart.range,
              description: null,
              quote: undefined,
            }] : []),
            ...incoming.map((edge) => ({
              selected: false,
              label: `${relationshipLabels[edge.type]}${edge.inferred ? ' · 추론' : ''} · 참조 출처`,
              documentId: edge.sourceDocumentId,
              revisionId: edge.sourceRevisionId,
              sectionId: edge.sourceEvidence.sectionId,
              range: edge.sourceEvidence.location,
              description: edge.description,
              quote: undefined,
            })),
          ];
          return (
            <details key={section.id} ref={active ? highlighted : undefined} tabIndex={active ? -1 : undefined}
              className={`scroll-mt-24 rounded-lg border p-3 ${active ? 'border-[#5b8def]/70' : 'border-white/10'}`}>
              <summary className="cursor-pointer text-sm">{section.number && `§ ${section.number} · `}{section.title}</summary>
              <div className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#c3c6d4]">
                {range ? <>{section.text.slice(0, range.start)}<mark className="bg-[#ffb960] text-[#101319]">{section.text.slice(range.start, range.end)}</mark>{section.text.slice(range.end)}</> : section.text}
              </div>
              {counterpartLinks.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                  <p className="text-xs font-semibold text-[#8d909e]">연결된 상대 규격</p>
                  {counterpartLinks.map((item, index) => (
                    <div
                      key={index}
                      className={`rounded-lg border px-3 py-2 text-xs ${item.selected ? 'border-[#5b8def]/70 bg-[#151a22]' : 'border-white/10'}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[#ffb960]">{item.label}</span>
                        {item.selected && <span className="text-[#aec6ff]">선택한 관계</span>}
                        <button
                          type="button"
                          className={linkClass}
                          onClick={() =>
                            onOpen(item.documentId, {
                              revisionId: item.revisionId,
                              sectionId: item.sectionId,
                              range: item.range,
                            })
                          }
                        >
                          {byId.get(item.documentId) ?? item.documentId} 해당 판 열기{item.sectionId ? ` · § ${item.sectionId}` : ''}
                        </button>
                      </div>
                      {item.description && <p className="mt-1 text-[#c3c6d4]">{item.description}</p>}
                      {item.quote && (
                        <blockquote className="mt-1.5 border-l border-[#5b8def]/40 pl-2 text-[#c3c6d4]">
                          {item.quote}
                        </blockquote>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </details>
          );
        })}
      </div>
    </section>
  );
}

export function EditionRelationships({ spec, specs, onOpen }: {
  spec: SpecDocument;
  specs: SpecDocument[];
  onOpen: (id: string, target: ReaderTarget) => void;
}) {
  const publication = spec.publication;
  if (!publication) return null;
  const byId = new Map(specs.map((item) => [item.id, item.code]));
  function renderEdge(edge: Relationship, index: number, incoming: boolean) {
    const documentId = incoming ? edge.sourceDocumentId : edge.targetDocumentId;
    const revisionId = incoming ? edge.sourceRevisionId : edge.targetRevisionId;
    return (
      <article className={panelClass} key={index}>
        <p className="text-xs text-[#ffb960]">{relationshipLabels[edge.type]}{edge.inferred && ' · 추론'}</p>
        <button type="button" className={`mt-1 ${linkClass}`} onClick={() => onOpen(documentId, { revisionId })}>
          {byId.get(documentId) ?? documentId} 해당 판 열기
        </button>
        {edge.description && <p className="mt-1 text-sm">{edge.description}</p>}
        <p className="mt-3 text-xs text-[#8d909e]">{byId.get(edge.sourceDocumentId) ?? edge.sourceDocumentId}</p>
        <EvidenceLink evidence={edge.sourceEvidence} onOpen={onOpen} />
        {edge.targetEvidence && <>
          <p className="mt-3 text-xs text-[#8d909e]">{byId.get(edge.targetDocumentId) ?? edge.targetDocumentId}</p>
          <EvidenceLink evidence={edge.targetEvidence} onOpen={onOpen} />
        </>}
      </article>
    );
  }
  return (
    <div className="space-y-3">
      <h2 className="font-semibold">발행된 관계</h2>
      {!publication.analysis.relationships.length && !spec.incomingRelationships?.length && (
        <p className="text-sm text-[#c3c6d4]">이 판에 연결된 발행 관계가 없습니다.</p>
      )}
      {publication.analysis.relationships.map((edge, index) => renderEdge(edge, index, false))}
      {!!spec.incomingRelationships?.length && <h3 className="font-semibold">이 판을 참조하는 규격</h3>}
      {spec.incomingRelationships?.map((edge, index) => renderEdge(edge, index, true))}
      {!!publication.analysis.unresolvedReferences.length && <h3 className="font-semibold">확인 대기 중인 인용</h3>}
      {publication.analysis.unresolvedReferences.map(({ code, evidence }, index) => (
        <article className={panelClass} key={index}>
          <p className="text-sm font-medium">{code}</p>
          <EvidenceLink evidence={evidence} onOpen={onOpen} />
        </article>
      ))}
    </div>
  );
}
