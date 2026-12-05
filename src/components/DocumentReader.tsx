import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileCode2,
  FolderArchive,
  GitBranch,
  History,
  Lightbulb,
  Loader2,
  RefreshCw,
  Send,
} from 'lucide-react';
import { CATEGORY_META } from '../data/seedCatalog';
import { DropZoneWidget } from './DropZoneWidget';
import type { AgentLogEntry, SpecDocument } from '../types/spec';

export type ReaderTab = 'synthesis' | 'source' | 'correlations' | 'logs';

export interface DocumentReaderProps {
  readonly specs: SpecDocument[];
  readonly logs: AgentLogEntry[];
  readonly selectedSpecId: string;
  readonly activeTab: ReaderTab;
  readonly backendConnected: boolean;
  readonly onChangeTab: (tab: ReaderTab) => void;
  readonly onSelectSpec: (id: string) => void;
  readonly onLoadSpecDetail: (id: string) => Promise<SpecDocument | null>;
  readonly onToggleCompleted: (id: string) => void;
  readonly onAddNote: (id: string, content: string) => Promise<boolean>;
  readonly onDropFile: (
    file: File,
    targetSpecId?: string
  ) => Promise<{ spec: SpecDocument; log: AgentLogEntry } | null>;
  readonly onSyncOfficial: (
    id: string
  ) => Promise<{ ok: boolean; latestZip?: string; error?: string }>;
}

export const DocumentReader: React.FC<DocumentReaderProps> = ({
  specs,
  logs,
  selectedSpecId,
  activeTab,
  backendConnected,
  onChangeTab,
  onSelectSpec,
  onLoadSpecDetail,
  onToggleCompleted,
  onAddNote,
  onDropFile,
  onSyncOfficial,
}) => {
  const [treeFilter, setTreeFilter] = useState<'All' | 'Rel-18' | 'Rel-19' | 'Rel-20' | 'ITU-R' | 'ITU-T'>('All');
  const [expandedClauses, setExpandedClauses] = useState<Record<string, boolean>>({});
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [showRawWikiMd, setShowRawWikiMd] = useState(false);
  const [officialSyncState, setOfficialSyncState] = useState<{
    loading: boolean;
    message: string | null;
    isError: boolean;
  }>({ loading: false, message: null, isError: false });

  const spec = useMemo(
    () => specs.find((s) => s.id === selectedSpecId) || specs[0],
    [specs, selectedSpecId]
  );

  useEffect(() => {
    if (spec?.id && backendConnected) {
      void onLoadSpecDetail(spec.id);
    }
    setOfficialSyncState({ loading: false, message: null, isError: false });
    if (spec?.clauses?.length) {
      setExpandedClauses({ [spec.clauses[0].section]: true });
    }
  }, [spec?.id, backendConnected, onLoadSpecDetail]);

  const filteredTreeSpecs = useMemo(() => {
    return specs.filter((s) => {
      if (treeFilter === 'All') return true;
      if (treeFilter === 'ITU-R') return s.body === 'ITU-R';
      if (treeFilter === 'ITU-T') return s.body === 'ITU-T';
      return s.release.includes(treeFilter);
    });
  }, [specs, treeFilter]);

  const specById = useMemo(() => {
    const map = new Map<string, SpecDocument>();
    specs.forEach((s) => map.set(s.id, s));
    return map;
  }, [specs]);

  const upstreamSpecs = useMemo(
    () => spec.upstream.map((id) => specById.get(id)).filter(Boolean) as SpecDocument[],
    [spec.upstream, specById]
  );
  const downstreamSpecs = useMemo(
    () => spec.downstream.map((id) => specById.get(id)).filter(Boolean) as SpecDocument[],
    [spec.downstream, specById]
  );
  const relatedSpecs = useMemo(
    () => spec.related.map((id) => specById.get(id)).filter(Boolean) as SpecDocument[],
    [spec.related, specById]
  );

  const docLogs = useMemo(
    () => logs.filter((l) => l.specId === spec.id),
    [logs, spec.id]
  );

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSavingNote(true);
    const ok = await onAddNote(spec.id, noteInput);
    setSavingNote(false);
    if (ok) setNoteInput('');
  };

  const handleOfficialFetch = async () => {
    setOfficialSyncState({ loading: true, message: null, isError: false });
    const res = await onSyncOfficial(spec.id);
    if (res.ok) {
      setOfficialSyncState({
        loading: false,
        message: res.latestZip
          ? `공식 아카이브 확인 완료: ${res.latestZip}`
          : '공식 문서 페이지 응답 확인 완료',
        isError: false,
      });
    } else {
      setOfficialSyncState({
        loading: false,
        message: res.error || '원격 동기화 실패',
        isError: true,
      });
    }
  };

  const toggleClause = (section: string) => {
    setExpandedClauses((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const tabs: { id: ReaderTab; label: string; icon: React.ReactNode }[] = [
    { id: 'synthesis', label: '핵심 요약 · 주요 항목', icon: <BookOpen className="h-3.5 w-3.5" /> },
    { id: 'source', label: '원문 뷰어', icon: <FileCode2 className="h-3.5 w-3.5" /> },
    { id: 'correlations', label: '상관관계 · 계보', icon: <GitBranch className="h-3.5 w-3.5" /> },
    { id: 'logs', label: '점진적 로그', icon: <History className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Specification Tree Rail */}
        <aside className="lg:col-span-3">
          <div className="sticky top-20 rounded-xl border border-white/8 bg-[#151a22] p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                Specification Tree
              </h2>
              <span className="font-mono text-[11px] text-[#c3c6d4] tabular-nums">
                {filteredTreeSpecs.length} Specs
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {(['All', 'Rel-18', 'Rel-19', 'Rel-20', 'ITU-R', 'ITU-T'] as const).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setTreeFilter(chip)}
                  className={`rounded px-2 py-0.5 font-mono text-[10px] transition-colors ${
                    treeFilter === chip
                      ? 'bg-[#5b8def] font-semibold text-[#0b0e14]'
                      : 'border border-white/8 bg-[#0b0e14] text-[#8d909e] hover:text-[#e1e2eb]'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-[68vh] space-y-4 overflow-y-auto pr-1">
              {CATEGORY_META.filter((c) => c.id !== 'all').map((cat) => {
                const groupItems = filteredTreeSpecs.filter((s) => s.category === cat.id);
                if (groupItems.length === 0) return null;
                return (
                  <div key={cat.id}>
                    <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-wider text-[#8d909e]">
                      <span>{cat.label}</span>
                      <span className="tabular-nums">{groupItems.length}</span>
                    </div>
                    <div className="space-y-1">
                      {groupItems.map((item) => {
                        const isActive = item.id === spec.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectSpec(item.id)}
                            className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors ${
                              isActive
                                ? 'border-[#5b8def]/60 bg-[#1b212c]'
                                : 'border-transparent bg-[#101319] hover:border-white/10 hover:bg-[#191c22]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`font-mono text-xs font-semibold ${
                                  isActive ? 'text-[#aec6ff]' : 'text-[#e1e2eb]'
                                }`}
                              >
                                {item.code}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                  item.priority === 'P1'
                                    ? 'bg-[#ffb960]/12 text-[#ffb960]'
                                    : 'bg-[#0b0e14] text-[#8d909e]'
                                }`}
                              >
                                {item.priority}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#8d909e]">
                              {item.shortTitle}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Center Deep-Study Reading Canvas */}
        <main className="lg:col-span-6">
          <div className="rounded-xl border border-white/8 bg-[#151a22]">
            {/* Tab Header Strip */}
            <div className="flex items-center gap-1 overflow-x-auto border-b border-white/8 px-4 pt-3">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeTab(tab.id)}
                    className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-[#5b8def] text-[#aec6ff]'
                        : 'border-transparent text-[#8d909e] hover:text-[#e1e2eb]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-6">
              {/* Document Metadata Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-[#5b8def]/40 bg-[#5b8def]/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#aec6ff]">
                    {spec.code}
                  </span>
                  <span className="rounded border border-white/10 bg-[#0b0e14] px-2 py-0.5 font-mono text-[11px] text-[#c3c6d4]">
                    {spec.workingGroup}
                  </span>
                  <span className="rounded border border-white/10 bg-[#0b0e14] px-2 py-0.5 font-mono text-[11px] text-[#c3c6d4]">
                    {spec.release}
                  </span>
                  <span className="rounded border border-[#ffb960]/35 bg-[#ffb960]/10 px-2 py-0.5 font-mono text-[11px] text-[#ffb960]">
                    {spec.status}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleCompleted(spec.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    spec.completed
                      ? 'border-[#5b8def] bg-[#5b8def]/15 text-[#aec6ff]'
                      : 'border-white/12 bg-[#0b0e14] text-[#8d909e] hover:text-[#e1e2eb]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{spec.completed ? '학습 완료됨' : '학습 완료 표시'}</span>
                </button>
              </div>

              <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-[#e1e2eb] sm:text-[26px] sm:leading-[1.25]">
                {spec.officialTitle}
              </h1>
              <p className="mt-1.5 text-sm text-[#c3c6d4]">
                {spec.shortTitle} · <span className="font-mono text-xs text-[#8d909e]">{spec.subCategory}</span>
              </p>

              {/* Official External Links */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-white/8 pb-5">
                <a
                  href={spec.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-1.5 text-xs font-medium text-[#e1e2eb] hover:border-[#5b8def]/50 hover:text-[#aec6ff]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{spec.body === '3GPP' ? '3GPP Portal 열기' : `${spec.body} 공식 페이지`}</span>
                </a>
                {spec.archiveUrl && (
                  <a
                    href={spec.archiveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5b8def] px-3 py-1.5 text-xs font-semibold text-[#0b0e14] hover:bg-[#729ef4]"
                  >
                    <FolderArchive className="h-3.5 w-3.5" />
                    <span>{spec.body === '3GPP' ? '공식 ZIP 아카이브' : '공식 문서 버전'}</span>
                  </a>
                )}
              </div>

              {/* TAB 1: Key Clauses & Synthesis */}
              {activeTab === 'synthesis' && (
                <div className="mt-6 space-y-6">
                  {/* Executive Summary */}
                  <div className="rounded-xl border border-white/10 bg-[#1b212c] p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-semibold text-[#e1e2eb]">
                        핵심 요약 (Executive Summary)
                      </h2>
                      <span className="font-mono text-[10px] text-[#8d909e]">
                        LLM Wiki Synthesis
                      </span>
                    </div>
                    <p className="mt-2.5 max-w-[68ch] text-sm leading-[1.7] text-[#e1e2eb]">
                      {spec.summary}
                    </p>
                    <div className="mt-3.5 rounded-lg border border-white/8 bg-[#101319] p-3.5 text-xs leading-relaxed text-[#c3c6d4]">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#aec6ff]">
                        Why It Matters ·{' '}
                      </span>
                      {spec.whyItMatters}
                    </div>
                  </div>

                  {/* Key Technical Pillars 2x2 Grid */}
                  <div>
                    <h2 className="font-display text-base font-medium text-[#e1e2eb]">
                      주요 기술 기둥 (Key Technical Pillars)
                    </h2>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {spec.keyPillars.map((pillar) => (
                        <div
                          key={pillar.title}
                          className="rounded-xl border border-white/8 bg-[#101319] p-4"
                        >
                          <h3 className="font-mono text-xs font-semibold text-[#aec6ff]">
                            {pillar.title}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#c3c6d4]">
                            {pillar.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Clause-by-Clause Breakdown */}
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-base font-medium text-[#e1e2eb]">
                        주요 조항 및 섹션 분석 (Clause Breakdown)
                      </h2>
                      <span className="font-mono text-[11px] text-[#8d909e] tabular-nums">
                        {spec.clauses.length} Clauses
                      </span>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {spec.clauses.map((clause) => {
                        const isOpen = !!expandedClauses[clause.section];
                        return (
                          <div
                            key={`${clause.section}-${clause.title}`}
                            className="overflow-hidden rounded-xl border border-white/8 bg-[#101319]"
                          >
                            <button
                              type="button"
                              onClick={() => toggleClause(clause.section)}
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#191c22]"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="rounded bg-[#1d2026] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#aec6ff]">
                                  {clause.section}
                                </span>
                                <span className="truncate text-sm font-medium text-[#e1e2eb]">
                                  {clause.title}
                                </span>
                              </div>
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 shrink-0 text-[#8d909e]" />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0 text-[#8d909e]" />
                              )}
                            </button>

                            {isOpen && (
                              <div className="border-t border-white/6 px-4 py-3.5 text-xs leading-relaxed text-[#c3c6d4]">
                                <p>{clause.summary}</p>
                                {clause.highlight && (
                                  <div className="mt-3 rounded-lg border border-[#ffb960]/30 bg-[#ffb960]/8 p-3 text-[#ffddb8]">
                                    <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#ffb960]">
                                      <Lightbulb className="h-3.5 w-3.5" />
                                      <span>Expert Study Highlight</span>
                                    </div>
                                    <p className="mt-1 leading-relaxed">{clause.highlight}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Expert Takeaways */}
                  <div className="rounded-xl border border-white/8 bg-[#101319] p-5">
                    <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                      3GPP 전문가가 반드시 기억해야 할 핵심
                    </h2>
                    <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#e1e2eb]">
                      {spec.keyTakeaways.map((tip, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5b8def]" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* TAB 2: Original Source Viewer */}
              {activeTab === 'source' && (
                <div className="mt-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#101319] p-4">
                    <div>
                      <h2 className="text-sm font-medium text-[#e1e2eb]">
                        원문 구조 · 파싱 원본 및 공식 아카이브 동기화
                      </h2>
                      <p className="mt-0.5 text-xs text-[#8d909e]">
                        로컬에 받은 3GPP ZIP/DOCX/PDF 원문을 아래에 드랍하거나 공식 아카이브를 조회할 수 있습니다.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRawWikiMd((v) => !v)}
                        className="rounded-lg border border-white/12 bg-[#1d2026] px-3 py-1.5 font-mono text-[11px] text-[#e1e2eb] hover:border-[#5b8def]/50"
                      >
                        {showRawWikiMd ? '구조화 원문 보기' : 'wiki/docs Markdown 보기'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleOfficialFetch()}
                        disabled={officialSyncState.loading || !backendConnected}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#5b8def] px-3 py-1.5 text-xs font-semibold text-[#0b0e14] hover:bg-[#729ef4] disabled:opacity-50"
                      >
                        {officialSyncState.loading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span>공식 아카이브 확인</span>
                      </button>
                    </div>
                  </div>

                  {officialSyncState.message && (
                    <div
                      className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                        officialSyncState.isError
                          ? 'border-[#ffb4ab]/35 bg-[#93000a]/25 text-[#ffb4ab]'
                          : 'border-[#5b8def]/35 bg-[#5b8def]/10 text-[#aec6ff]'
                      }`}
                    >
                      {officialSyncState.message}
                    </div>
                  )}

                  {showRawWikiMd ? (
                    <div className="rounded-xl border border-white/10 bg-[#0b0e14] p-4">
                      <div className="mb-2 font-mono text-[11px] text-[#8d909e]">
                        wiki/docs/{spec.id}.md
                      </div>
                      <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#c3c6d4]">
                        {spec.wikiMarkdown || '백엔드 연결 시 실시간 마크다운 원문을 표시합니다.'}
                      </pre>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-white/8 bg-[#101319] p-5">
                        <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                          Specification Table of Contents / Outline
                        </h3>
                        <ul className="mt-3 space-y-1.5 font-mono text-xs text-[#c3c6d4]">
                          {spec.rawOutline.map((line, i) => (
                            <li
                              key={i}
                              className="rounded border border-white/5 bg-[#0b0e14] px-3 py-1.5"
                            >
                              {line}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl border border-white/8 bg-[#0b0e14] p-5">
                        <div className="flex items-center justify-between">
                          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                            {spec.rawFilePath
                              ? `Attached Raw Source (${spec.rawFilePath})`
                              : 'Official Scope & Raw Excerpt'}
                          </h3>
                        </div>
                        <pre className="mt-3 max-h-[480px] overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#e1e2eb]">
                          {spec.rawFileContent || spec.rawExcerpt}
                        </pre>
                      </div>
                    </>
                  )}

                  <DropZoneWidget
                    backendConnected={backendConnected}
                    targetSpecId={spec.id}
                    targetSpecCode={spec.code}
                    onDropFile={onDropFile}
                    compact
                  />
                </div>
              )}

              {/* TAB 3: Correlations & Lineage */}
              {activeTab === 'correlations' && (
                <div className="mt-6 space-y-5">
                  <div className="rounded-xl border border-white/10 bg-[#1b212c] p-5">
                    <h2 className="font-display text-sm font-semibold text-[#e1e2eb]">
                      문서 간 상관관계 및 계보 분석
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#c3c6d4]">
                      {spec.correlationNote}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/8 bg-[#101319] p-4">
                      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#ffb960]">
                        Upstream Basis ({upstreamSpecs.length})
                      </h3>
                      <div className="mt-3 space-y-2">
                        {upstreamSpecs.length === 0 ? (
                          <p className="text-xs text-[#8d909e]">최상위 루트 / 독립 기준 문서</p>
                        ) : (
                          upstreamSpecs.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => onSelectSpec(u.id)}
                              className="flex w-full items-center justify-between rounded-lg border border-white/8 bg-[#151a22] p-2.5 text-left hover:border-[#ffb960]/50"
                            >
                              <div className="min-w-0">
                                <div className="font-mono text-xs font-semibold text-[#ffb960]">
                                  {u.code}
                                </div>
                                <div className="truncate text-[11px] text-[#c3c6d4]">
                                  {u.shortTitle}
                                </div>
                              </div>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8d909e]" />
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/8 bg-[#101319] p-4">
                      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#aec6ff]">
                        Downstream Evolution ({downstreamSpecs.length})
                      </h3>
                      <div className="mt-3 space-y-2">
                        {downstreamSpecs.length === 0 ? (
                          <p className="text-xs text-[#8d909e]">후속 하위 규격 없음 (말단 규격)</p>
                        ) : (
                          downstreamSpecs.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => onSelectSpec(d.id)}
                              className="flex w-full items-center justify-between rounded-lg border border-white/8 bg-[#151a22] p-2.5 text-left hover:border-[#5b8def]/50"
                            >
                              <div className="min-w-0">
                                <div className="font-mono text-xs font-semibold text-[#aec6ff]">
                                  {d.code}
                                </div>
                                <div className="truncate text-[11px] text-[#c3c6d4]">
                                  {d.shortTitle}
                                </div>
                              </div>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8d909e]" />
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/8 bg-[#101319] p-4">
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                      Cross-WG Related Specs ({relatedSpecs.length})
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {relatedSpecs.length === 0 ? (
                        <p className="text-xs text-[#8d909e]">연결된 교차 작업반 문서 없음</p>
                      ) : (
                        relatedSpecs.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => onSelectSpec(r.id)}
                            className="flex items-center justify-between rounded-lg border border-white/8 bg-[#151a22] p-2.5 text-left hover:border-white/20"
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-xs font-semibold text-[#e1e2eb]">
                                {r.code}
                              </div>
                              <div className="truncate text-[11px] text-[#8d909e]">
                                {r.shortTitle}
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8d909e]" />
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Incremental Agent Logs & Notes */}
              {activeTab === 'logs' && (
                <div className="mt-6 space-y-5">
                  <form
                    onSubmit={(e) => void handleSubmitNote(e)}
                    className="rounded-xl border border-white/10 bg-[#101319] p-4"
                  >
                    <label
                      htmlFor="doc-note-main"
                      className="block font-mono text-[11px] uppercase tracking-wider text-[#8d909e]"
                    >
                      점진적 학습 메모 / 위키 추가 기록 ({spec.code})
                    </label>
                    <textarea
                      id="doc-note-main"
                      rows={3}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="예: §5.2 Two-sided CSI 압축 모델에서 UE-gNB 간 joint training 시그널링 오버헤드 확인 필요..."
                      className="mt-2 w-full rounded-lg border border-white/10 bg-[#0b0e14] p-3 text-xs text-[#e1e2eb] placeholder-[#8d909e] focus:border-[#5b8def] focus:outline-none"
                    />
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="submit"
                        disabled={savingNote || !noteInput.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#5b8def] px-3.5 py-1.5 text-xs font-semibold text-[#0b0e14] hover:bg-[#729ef4] disabled:opacity-45"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{savingNote ? '저장 중...' : 'LLM Wiki에 반영'}</span>
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2.5">
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                      문서별 누적 메모 &amp; 파싱 이력
                    </h3>
                    {spec.userNotes.length === 0 && docLogs.length === 0 ? (
                      <div className="rounded-xl border border-white/6 bg-[#101319] p-5 text-center text-xs text-[#8d909e]">
                        아직 추가 메모가 없습니다. 위 입력창에 노트를 남기거나 원문 파일을 드랍해보세요.
                      </div>
                    ) : (
                      <>
                        {spec.userNotes.map((n, idx) => (
                          <div
                            key={`note-${idx}`}
                            className="rounded-lg border border-[#5b8def]/25 bg-[#101319] p-3.5"
                          >
                            <div className="font-mono text-[10px] text-[#aec6ff] tabular-nums">
                              {n.timestamp}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#e1e2eb]">
                              {n.content}
                            </p>
                          </div>
                        ))}
                        {docLogs.map((l) => (
                          <div
                            key={l.id}
                            className="rounded-lg border border-white/6 bg-[#101319] p-3.5"
                          >
                            <div className="flex items-center justify-between font-mono text-[10px] text-[#8d909e]">
                              <span className="uppercase text-[#ffb960]">{l.action}</span>
                              <span className="tabular-nums">{l.timestamp}</span>
                            </div>
                            <p className="mt-1 text-xs font-medium text-[#e1e2eb]">{l.title}</p>
                            <p className="mt-0.5 text-xs text-[#8d909e]">{l.detail}</p>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Right Contextual Correlation & Wiki Rail */}
        <aside className="space-y-5 lg:col-span-3">
          <div className="rounded-xl border border-white/8 bg-[#151a22] p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                Upstream Normative
              </h2>
              <span className="font-mono text-[11px] text-[#8d909e] tabular-nums">
                {upstreamSpecs.length}
              </span>
            </div>
            <div className="mt-2.5 space-y-2">
              {upstreamSpecs.length === 0 ? (
                <p className="text-xs text-[#8d909e]">상위 기준 문서 없음 (루트 규격)</p>
              ) : (
                upstreamSpecs.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onSelectSpec(u.id)}
                    className="flex w-full items-center justify-between rounded-lg border border-white/6 bg-[#101319] p-2.5 text-left hover:border-[#ffb960]/40"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-[#ffb960]">
                        {u.code}
                      </div>
                      <p className="truncate text-[11px] text-[#c3c6d4]">{u.shortTitle}</p>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8d909e]" />
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-[#151a22] p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                Downstream &amp; Related
              </h2>
              <span className="font-mono text-[11px] text-[#8d909e] tabular-nums">
                {downstreamSpecs.length + relatedSpecs.length}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {[...downstreamSpecs, ...relatedSpecs].slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSpec(item.id)}
                  className="rounded-lg border border-white/6 bg-[#101319] p-2.5 text-left hover:border-[#5b8def]/50"
                >
                  <div className="truncate font-mono text-[11px] font-semibold text-[#aec6ff]">
                    {item.code}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-[#8d909e]">
                    {item.release}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Neighborhood Subgraph Mini Card */}
          <div className="rounded-xl border border-white/8 bg-[#151a22] p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                Neighborhood Subgraph
              </h2>
              <span className="font-mono text-[10px] text-[#aec6ff]">{spec.code}</span>
            </div>
            <div className="mt-3 rounded-lg border border-white/6 bg-[#0b0e14] p-3">
              <div className="flex justify-center gap-2">
                {upstreamSpecs.slice(0, 2).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onSelectSpec(u.id)}
                    className="rounded border border-[#ffb960]/40 bg-[#151a22] px-2 py-1 font-mono text-[10px] text-[#ffb960]"
                  >
                    {u.code}
                  </button>
                ))}
              </div>
              <div className="my-2 flex justify-center">
                <span className="h-4 w-px bg-white/15" />
              </div>
              <div className="flex justify-center">
                <span className="rounded-md bg-[#5b8def] px-3 py-1 font-mono text-xs font-semibold text-[#0b0e14]">
                  {spec.code}
                </span>
              </div>
              <div className="my-2 flex justify-center">
                <span className="h-4 w-px bg-white/15" />
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {downstreamSpecs.slice(0, 3).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectSpec(d.id)}
                    className="rounded border border-white/15 bg-[#151a22] px-2 py-1 font-mono text-[10px] text-[#c3c6d4] hover:border-[#5b8def]/50"
                  >
                    {d.code}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Commit to LLM Wiki */}
          <form
            onSubmit={(e) => void handleSubmitNote(e)}
            className="rounded-xl border border-white/8 bg-[#151a22] p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8d909e]">
                Drop Source Addendum
              </h2>
              <span className="font-mono text-[10px] text-[#8d909e]">Markdown</span>
            </div>
            <textarea
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={`${spec.code} 관련 조항 메모 또는 에이전트 추가 지시...`}
              className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#0b0e14] p-2.5 text-xs text-[#e1e2eb] placeholder-[#8d909e] focus:border-[#5b8def] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingNote || !noteInput.trim()}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#5b8def] py-2 text-xs font-semibold text-[#0b0e14] hover:bg-[#729ef4] disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Commit to LLM Wiki</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
