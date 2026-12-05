import React, { useState } from 'react';
import { FileCode2, FolderInput, RefreshCw, Send, Sparkles } from 'lucide-react';
import { DropZoneWidget } from './DropZoneWidget';
import { AgentLogFeed } from './AgentLogFeed';
import type { AgentLogEntry, SpecDocument } from '../types/spec';

export interface WikiWorkbenchProps {
  readonly specs: SpecDocument[];
  readonly logs: AgentLogEntry[];
  readonly indexMarkdown: string;
  readonly lastAgentSync: string;
  readonly watcherIntervalSec: number;
  readonly dropFilesCount: number;
  readonly backendConnected: boolean;
  readonly syncing: boolean;
  readonly onSync: () => void;
  readonly onDropFile: (
    file: File,
    targetSpecId?: string
  ) => Promise<{ spec: SpecDocument; log: AgentLogEntry } | null>;
  readonly onDropMarkdownText: (
    filename: string,
    content: string,
    targetSpecId?: string
  ) => Promise<{ spec: SpecDocument; log: AgentLogEntry } | null>;
  readonly onOpenReader: (id: string, tab?: 'synthesis' | 'source' | 'correlations' | 'logs') => void;
}

export const WikiWorkbench: React.FC<WikiWorkbenchProps> = ({
  specs,
  logs,
  indexMarkdown,
  lastAgentSync,
  watcherIntervalSec,
  dropFilesCount,
  backendConnected,
  syncing,
  onSync,
  onDropFile,
  onDropMarkdownText,
  onOpenReader,
}) => {
  const [pasteFilename, setPasteFilename] = useState('TR_38.xxx_study_note.md');
  const [pasteTargetId, setPasteTargetId] = useState('');
  const [pasteContent, setPasteContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteContent.trim()) return;
    setSubmitting(true);
    setPasteFeedback(null);
    try {
      const res = await onDropMarkdownText(
        pasteFilename.trim() || `note-${Date.now()}.md`,
        pasteContent,
        pasteTargetId || undefined
      );
      if (res) {
        setPasteFeedback(`${res.spec.code} 문서로 파싱·반영되었습니다.`);
        setPasteContent('');
      }
    } catch (err) {
      setPasteFeedback(err instanceof Error ? err.message : '반영 중 오류 발생');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Architecture Status Header */}
      <section className="rounded-xl border border-white/8 bg-[#151a22] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#aec6ff]" />
              <h1 className="font-display text-xl font-semibold tracking-tight text-[#e1e2eb]">
                LLM Wiki Backend &amp; Document Drop Ingestion
              </h1>
            </div>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#c3c6d4]">
              <code className="font-mono text-[#aec6ff]">wiki/drop/</code> 폴더나 아래 드랍존에
              3GPP ZIP, DOCX, PDF, Markdown 문서를 넣으면 백엔드 파싱 에이전트가{' '}
              <span className="font-mono text-[#e1e2eb]">{watcherIntervalSec}초</span> 주기로 감지하여
              조항·상관관계를 추출하고 <code className="font-mono text-[#aec6ff]">wiki/docs/*.md</code>,{' '}
              <code className="font-mono text-[#aec6ff]">wiki/index.md</code>,{' '}
              <code className="font-mono text-[#aec6ff]">wiki/log.md</code>를 자동 갱신합니다.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-white/10 bg-[#0b0e14] px-3 py-2 text-right font-mono text-[11px]">
              <div className="whitespace-nowrap text-[#8d909e]">Last Agent Sync</div>
              <div className="whitespace-nowrap text-[#aec6ff] tabular-nums">{lastAgentSync.slice(0, 19)}</div>
            </div>
            <button
              type="button"
              onClick={onSync}
              disabled={syncing || !backendConnected}
              className="inline-flex items-center gap-2 rounded-lg bg-[#5b8def] px-4 py-2.5 text-xs font-semibold text-[#0b0e14] hover:bg-[#729ef4] disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Drop 폴더 즉시 스캔 ({dropFilesCount})</span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-white/6 bg-[#0b0e14] p-3">
            <div className="font-mono text-[10px] text-[#8d909e]">wiki/docs/*.md</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#e1e2eb] tabular-nums">
              {specs.length} Pages
            </div>
          </div>
          <div className="rounded-lg border border-white/6 bg-[#0b0e14] p-3">
            <div className="font-mono text-[10px] text-[#8d909e]">wiki/raw/ (Attached)</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#e1e2eb] tabular-nums">
              {specs.filter((s) => s.rawFilePath).length} Files
            </div>
          </div>
          <div className="rounded-lg border border-white/6 bg-[#0b0e14] p-3">
            <div className="font-mono text-[10px] text-[#8d909e]">Agent Logs</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#e1e2eb] tabular-nums">
              {logs.length} Events
            </div>
          </div>
          <div className="rounded-lg border border-white/6 bg-[#0b0e14] p-3">
            <div className="font-mono text-[10px] text-[#8d909e]">Backend Watcher</div>
            <div className="mt-1 font-mono text-base font-semibold text-[#aec6ff]">
              {backendConnected ? `Active (${watcherIntervalSec}s)` : 'Offline'}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Drop & Paste Ingestion Column */}
        <div className="space-y-6 lg:col-span-5">
          <DropZoneWidget
            backendConnected={backendConnected}
            onDropFile={onDropFile}
            onOpenSpec={(id) => onOpenReader(id, 'source')}
          />

          <form
            onSubmit={(e) => void handlePasteSubmit(e)}
            className="rounded-xl border border-white/8 bg-[#151a22] p-5"
          >
            <div className="flex items-center gap-2">
              <FolderInput className="h-4 w-4 text-[#aec6ff]" />
              <h2 className="font-display text-base font-medium text-[#e1e2eb]">
                텍스트 / 마크다운 직접 파싱 투입
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#8d909e]">
              회의록(Tdoc), AI 요약본, 혹은 신규 3GPP 문서 초안을 붙여넣으면 자동 분류됩니다.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#8d909e]">
                  Filename
                </label>
                <input
                  value={pasteFilename}
                  onChange={(e) => setPasteFilename(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0b0e14] px-3 py-1.5 font-mono text-xs text-[#e1e2eb] focus:border-[#5b8def] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#8d909e]">
                  Target Spec (선택 시 병합)
                </label>
                <select
                  value={pasteTargetId}
                  onChange={(e) => setPasteTargetId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-[#e1e2eb] focus:border-[#5b8def] focus:outline-none"
                >
                  <option value="">자동 판별 (신규 생성 또는 매칭)</option>
                  {specs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={7}
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder="# R1-2601234 AI/ML CSI Compression Note&#10;## 5.2 Joint Training Overhead&#10;TR 38.843 및 TR 38.743 연계를 위한 최신 기고문 요약..."
              className="mt-3 w-full rounded-lg border border-white/10 bg-[#0b0e14] p-3 font-mono text-xs leading-relaxed text-[#e1e2eb] placeholder-[#8d909e] focus:border-[#5b8def] focus:outline-none"
            />

            {pasteFeedback && (
              <p className="mt-2 text-xs text-[#aec6ff]">{pasteFeedback}</p>
            )}

            <button
              type="submit"
              disabled={submitting || !backendConnected || !pasteContent.trim()}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#5b8def] py-2 text-xs font-semibold text-[#0b0e14] hover:bg-[#729ef4] disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? '에이전트 파싱 중...' : '파싱 및 LLM Wiki에 추가'}</span>
            </button>
          </form>
        </div>

        {/* Master Index & Incremental Log */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-xl border border-white/8 bg-[#151a22] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-[#aec6ff]" />
                <h2 className="font-display text-base font-medium text-[#e1e2eb]">
                  wiki/index.md (LLM Wiki 마스터 인덱스)
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#8d909e]">
                Auto-maintained
              </span>
            </div>
            <pre className="mt-3 max-h-[340px] overflow-auto whitespace-pre-wrap rounded-lg border border-white/8 bg-[#0b0e14] p-4 font-mono text-xs leading-relaxed text-[#c3c6d4]">
              {indexMarkdown || '백엔드 서버 연결 시 wiki/index.md 전체 내용이 표시됩니다.'}
            </pre>
          </div>

          <AgentLogFeed
            logs={logs}
            onOpenSpec={(id) => onOpenReader(id, 'logs')}
            limit={12}
          />
        </div>
      </div>
    </div>
  );
};
