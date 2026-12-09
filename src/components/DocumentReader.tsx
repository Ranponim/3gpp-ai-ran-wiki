import { useEffect, useState } from 'react';
import { BookOpen, Check, ExternalLink, FileCode2, GitBranch, History } from 'lucide-react';
import { CATEGORY_META } from '../data/catalogLabels';
import { loadEdition, loadSpecDetail, loadVersions } from '../hooks/useWikiData';
import type { AgentLogEntry, Edition, SpecDocument } from '../types/spec';
import { EditionKnowledge, EditionRelationships, EditionSource, linkClass, panelClass, type ReaderTarget } from './PublishedEdition';

export type ReaderTab = 'synthesis' | 'source' | 'correlations' | 'logs';

const tabs = [
  { id: 'synthesis', label: '핵심 요약', Icon: BookOpen },
  { id: 'source', label: '원문 뷰어', Icon: FileCode2 },
  { id: 'correlations', label: '상관관계', Icon: GitBranch },
  { id: 'logs', label: '학습 메모', Icon: History },
] as const;

const statusLabels: Record<string, string> = {
  active: '변경 관리 중', draft: '초안', study_report: '연구 보고서', under_study: '연구 중',
  approved: '승인됨', in_force: '유효', superseded: '대체됨', withdrawn: '철회됨',
  published: '발행됨', unknown: '공식 상태 미확인',
};
const officialStatus = (value: string) => statusLabels[value] ?? value;

interface DocumentReaderProps {
  specs: SpecDocument[];
  logs: AgentLogEntry[];
  selected: SpecDocument;
  activeTab: ReaderTab;
  target: ReaderTarget;
  projectionGeneration: number;
  backendConnected: boolean;
  onChangeTab: (tab: ReaderTab) => void;
  onOpenReader: (id: string, tab?: ReaderTab, target?: ReaderTarget) => void;
  onToggleCompleted: (id: string, completed: boolean) => Promise<void>;
  onAddNote: (id: string, content: string) => Promise<boolean>;
}

export function DocumentReader({
  specs, logs, selected, activeTab, target, projectionGeneration, backendConnected,
  onChangeTab, onOpenReader, onToggleCompleted, onAddNote,
}: DocumentReaderProps) {
  const [detail, setDetail] = useState<{ key: string; spec?: SpecDocument; error?: boolean }>();
  const [history, setHistory] = useState<{ key: string; versions?: Edition[]; error?: boolean }>();
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [retry, setRetry] = useState(0);
  const [showMarkdown, setShowMarkdown] = useState(false);

  const id = selected.id;
  const defaultRevisionId = selected.edition?.revisionId;
  const requestedRevisionId = target.revisionId;
  const detailKey = requestedRevisionId ?? defaultRevisionId ?? id;
  const historyKey = defaultRevisionId ?? id;

  useEffect(() => {
    if (!backendConnected) return;
    const controller = new AbortController();
    const { signal } = controller;
    setDetail((previous) => previous?.key === detailKey ? { ...previous, error: false } : undefined);
    const read = requestedRevisionId ? loadEdition(id, requestedRevisionId, signal) : loadSpecDetail(id, signal);
    void read.then((spec) => {
      if (!signal.aborted) setDetail({ key: detailKey, spec });
    }).catch(() => {
      if (!signal.aborted) setDetail((previous) => ({ key: detailKey, spec: previous?.key === detailKey ? previous.spec : undefined, error: true }));
    });
    return () => controller.abort();
  }, [backendConnected, detailKey, id, projectionGeneration, requestedRevisionId, retry]);

  useEffect(() => {
    if (!backendConnected || !defaultRevisionId) return;
    const controller = new AbortController();
    const { signal } = controller;
    setHistory((previous) => previous?.key === historyKey ? { ...previous, error: false } : undefined);
    void loadVersions(id, signal).then((versions) => {
      if (!signal.aborted) setHistory({ key: historyKey, versions });
    }).catch(() => {
      if (!signal.aborted) setHistory((previous) => ({
        key: historyKey,
        versions: previous?.key === historyKey ? previous.versions : undefined,
        error: true,
      }));
    });
    return () => controller.abort();
  }, [backendConnected, defaultRevisionId, historyKey, id, projectionGeneration, retry]);

  const record = detail?.key === detailKey ? detail : undefined;
  const editions = history?.key === historyKey ? history.versions : undefined;
  const historyError = history?.key === historyKey && history.error;
  const spec = record?.spec ?? (requestedRevisionId ? undefined : selected);
  const publication = spec?.publication;
  const revision = publication?.revision ?? spec?.edition;
  const docLogs = logs.filter((log) => log.specId === id);
  const editorial = spec?.editorialDocument ?? (spec?.origin !== 'official-publication' ? spec : undefined);
  const byId = new Map(specs.map((item) => [item.id, item]));
  const editorialLinks = spec?.editorialRelationships ?? editorial;
  const related = editorialLinks ? [...new Set([...editorialLinks.upstream, ...editorialLinks.downstream, ...editorialLinks.related])] : [];
  const openSource = (documentId: string, next: ReaderTarget) => {
    setShowMarkdown(false);
    onOpenReader(documentId, 'source', next);
  };

  async function saveNote(event: React.FormEvent) {
    event.preventDefault();
    if (!noteInput.trim() || savingNote) return;
    setSavingNote(true);
    try {
      if (await onAddNote(id, noteInput)) setNoteInput('');
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,3fr)]">
      <aside className={`${panelClass} h-fit lg:sticky lg:top-20`}>
        <h2 className="text-sm font-semibold">규격 목록</h2>
        <div className="mt-3 max-h-[68vh] space-y-3 overflow-auto">
          {CATEGORY_META.filter(({ id }) => id !== 'all').map((category) => {
            const items = specs.filter((item) => item.category === category.id);
            if (!items.length) return null;
            return (
              <div key={category.id}>
                <h3 className="mb-1 text-xs text-[#8d909e]">{category.label}</h3>
                {items.map((item) => (
                  <button type="button" key={item.id} aria-current={item.id === id ? 'true' : undefined}
                    onClick={() => onOpenReader(item.id, activeTab)}
                    className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-white/5 aria-[current=true]:bg-[#1b212c]">
                    <span className="font-mono text-[#aec6ff]">{item.code}</span>
                    <span className="ml-2 text-[#c3c6d4]">{item.shortTitle}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      <section className="min-w-0 rounded-xl border border-white/8 bg-[#151a22]">
        <nav aria-label="문서 보기" className="flex gap-1 overflow-x-auto border-b border-white/8 px-4 pt-2">
          {tabs.map(({ id: tab, label, Icon }) => (
            <button type="button" key={tab} aria-current={tab === activeTab ? 'true' : undefined}
              onClick={() => onChangeTab(tab)}
              className="flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm text-[#c3c6d4] aria-[current=true]:border-[#5b8def] aria-[current=true]:text-[#aec6ff]">
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>

        <div className="space-y-5 p-5 sm:p-6">
          <header className="space-y-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-mono font-semibold text-[#aec6ff]">{selected.code}</span>
              {spec && <span className="font-mono text-[#ffb960]">
                {revision ? `${spec.body === '3GPP' ? 'Rel-' + revision.releaseKey + ' · ' : ''}${revision.version} · ${officialStatus(publication?.currentOfficialStatus ?? revision.officialStatus)}`
                  : `${spec.release} · ${spec.status}`}
              </span>}
              <button type="button" disabled={!backendConnected || savingCompletion} aria-pressed={Boolean(selected.completed)}
                onClick={async () => {
                  setSavingCompletion(true);
                  try { await onToggleCompleted(id, !selected.completed); }
                  finally { setSavingCompletion(false); }
                }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1 text-xs text-[#aec6ff] disabled:opacity-50">
                <Check className="h-4 w-4" />{selected.completed ? '학습 완료됨' : '학습 완료 표시'}
              </button>
            </div>
            <h1 className="font-display text-2xl font-semibold">{spec?.officialTitle ?? selected.officialTitle}</h1>
            {selected.stale && <p role="status" className="text-sm text-[#ffb960]">서버가 새 원본을 처리 중입니다. 현재 조회 가능한 발행본을 표시합니다. ({selected.processingStatus})</p>}
            {revision?.ranLayers?.length ? <p className="text-sm text-[#c3c6d4]">{revision.ranLayers.join(' · ')}</p> : null}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {spec?.portalUrl && <a className={linkClass} target="_blank" rel="noreferrer" href={revision?.sourceUrl ?? spec.portalUrl}>
                <ExternalLink className="mr-1 inline h-3.5 w-3.5" />공식 출처
              </a>}
              {revision && <a className={linkClass} href={revision.originalUrl}>보관 원본 다운로드 ({revision.format.toUpperCase()})</a>}
              {!revision && spec?.archiveUrl && <a className={linkClass} target="_blank" rel="noreferrer" href={spec.archiveUrl}>공식 아카이브</a>}
              {!!editions?.length && (
                <label className="flex items-center gap-2 text-sm text-[#c3c6d4]">
                  발행 판
                  <select value={requestedRevisionId ?? ''} onChange={(event) => onOpenReader(id, activeTab, { revisionId: event.target.value || undefined })}
                    className="max-w-full rounded border border-white/15 bg-[#101319] p-1.5 text-[#e1e2eb]">
                    <option value="">기본 발행본 · {editions[0].revision.version}</option>
                    {editions.map(({ revision: item, publishedAt, currentOfficialStatus }) => (
                      <option key={item.revisionId} value={item.revisionId}>
                        {item.version} · {officialStatus(currentOfficialStatus)} · {publishedAt.slice(0, 10)} · {item.sha256.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </header>
          {(record?.error || historyError) && (
            <div role="alert" className="text-sm text-[#ffb960]">
              {record?.error ? '선택한 판을 불러오지 못했습니다.' : '발행 판 목록을 불러오지 못했습니다.'}
              {backendConnected && <button type="button" onClick={() => setRetry((i) => i + 1)} className={`ml-2 ${linkClass}`}>다시 시도</button>}
            </div>
          )}
          {!record?.spec && !record?.error && (selected.edition || activeTab === 'source') && activeTab !== 'logs' && (
            <p role="status" className="text-sm text-[#c3c6d4]">{backendConnected ? '문서 세부 정보를 불러오는 중입니다.' : '연결되면 이 판을 조회할 수 있습니다.'}</p>
          )}

          {activeTab === 'synthesis' && publication && <EditionKnowledge publication={publication} onOpen={openSource} />}
          {activeTab === 'synthesis' && editorial && (
            <section className={panelClass}>
              <h2 className="font-semibold">{editorial.origin === 'editorial-seed' ? '기존 편집 요약' : '이전 위키 요약'}</h2>
              <p className="mt-2 text-sm leading-relaxed">{editorial.summary}</p>
              {editorial.whyItMatters && <p className="mt-2 text-sm text-[#c3c6d4]">{editorial.whyItMatters}</p>}
              {editorial.keyPillars.map((pillar) => <p key={pillar.title} className="mt-2 text-sm"><strong>{pillar.title}</strong> · {pillar.detail}</p>)}
              {editorial.clauses.map((clause, index) => (
                <details key={index} className="mt-3 rounded-lg border border-white/10 p-3">
                  <summary className="cursor-pointer text-sm">{clause.section} · {clause.title}</summary>
                  <p className="mt-2 text-sm">{clause.summary}</p>
                  {clause.highlight && <p className="mt-2 text-sm text-[#ffb960]">{clause.highlight}</p>}
                </details>
              ))}
              {!!editorial.keyTakeaways.length && <ul className="ml-4 mt-3 list-disc text-sm">{editorial.keyTakeaways.map((tip, index) => <li key={index}>{tip}</li>)}</ul>}
            </section>
          )}

          {activeTab === 'source' && record?.spec && (
            <>
              {record.spec.wikiMarkdown && <button type="button" className={linkClass} onClick={() => setShowMarkdown((value) => !value)}>
                {showMarkdown ? '조항 원문 보기' : '위키 Markdown 보기'}
              </button>}
              {showMarkdown ? (
                <pre className={`${panelClass} max-h-[42rem] overflow-auto whitespace-pre-wrap break-words text-xs`}>{record.spec.wikiMarkdown}</pre>
              ) : publication ? (
                <EditionSource
                  publication={publication}
                  specs={specs}
                  incomingRelationships={record.spec.incomingRelationships}
                  target={target}
                  onOpen={openSource}
                />
              ) : editorial && (
                <section className={panelClass}>
                  <h2 className="font-semibold">기존 위키 원문 기록</h2>
                  <ul className="my-3 space-y-1 text-sm">{editorial.rawOutline.map((line, index) => <li key={index}>{line}</li>)}</ul>
                  <pre className="whitespace-pre-wrap break-words text-xs">{editorial.rawFileContent || editorial.rawExcerpt || '저장된 원문이 없습니다.'}</pre>
                </section>
              )}
            </>
          )}

          {activeTab === 'correlations' && spec && (
            <div className="space-y-4">
              <EditionRelationships spec={spec} specs={specs} onOpen={openSource} />
              {editorialLinks && (
                <section className={panelClass}>
                  <h2 className="font-semibold">기존 편집 관계</h2>
                  <p className="mt-1 text-sm text-[#c3c6d4]">{spec.editorialRelationships?.note ?? editorial?.correlationNote}</p>
                  <ul className="mt-2 space-y-1">
                    {related.map((linkedId) => byId.has(linkedId) && (
                      <li key={linkedId}><button type="button" className={linkClass} onClick={() => onOpenReader(linkedId, 'correlations')}>
                        {byId.get(linkedId)?.code} · {byId.get(linkedId)?.shortTitle}
                      </button></li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-3">
              <form className={panelClass} onSubmit={(event) => void saveNote(event)}>
                <label htmlFor="learning-note" className="block text-sm font-semibold">학습 메모</label>
                <textarea id="learning-note" value={noteInput} onChange={(event) => setNoteInput(event.target.value)}
                  disabled={savingNote} rows={4} className="mt-2 w-full rounded-lg border border-white/15 bg-[#0b0e14] p-3 text-sm" />
                <button type="submit" disabled={!backendConnected || savingNote || !noteInput.trim()}
                  className="mt-2 rounded-lg bg-[#5b8def] px-3.5 py-2 text-sm font-semibold text-[#0b0e14] disabled:opacity-50">
                  {savingNote ? '저장 중…' : '메모 저장'}
                </button>
              </form>
              {selected.userNotes.map((note, index) => (
                <article className={panelClass} key={index}>
                  <p className="font-mono text-xs text-[#8d909e]">{note.origin === 'user' ? '학습 메모' : '이전 기록'} · {note.timestamp}</p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">{note.content}</p>
                </article>
              ))}
              {docLogs.filter((log) => log.action !== 'note').map((log) => (
                <article className={panelClass} key={log.id}>
                  <p className="font-mono text-xs text-[#8d909e]">{log.timestamp}</p>
                  <p className="mt-2 text-sm font-medium">{log.title}</p>
                  <p className="text-sm text-[#c3c6d4]">{log.detail}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
