import { AgentLogFeed } from './AgentLogFeed';
import type { WikiSummaryResponse } from '../types/spec';
import type { ReaderTab } from './DocumentReader';
import { panelClass } from './PublishedEdition';

export function WikiWorkbench({ summary, onOpenReader }: {
  summary: WikiSummaryResponse;
  onOpenReader: (id: string, tab?: ReaderTab) => void;
}) {
  const { indexMarkdown, lastAgentSync, logs, operations } = summary;
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6">
      <header className={panelClass}>
        <h1 className="font-display text-2xl font-semibold">LLM Wiki</h1>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#c3c6d4]">
          {lastAgentSync && <div><dt>최근 위키 업데이트</dt><dd className="font-mono text-[#aec6ff]">{lastAgentSync}</dd></div>}
          {operations.lastRun && <div><dt>최근 수집 실행</dt><dd className="font-mono text-[#aec6ff]">{operations.lastRun.startedAt}</dd></div>}
          <div><dt>RAN 프로토콜 수집</dt><dd className="text-[#aec6ff]">{operations.phase2Enabled ? '사용 중' : '꺼짐'}</dd></div>
        </dl>
      </header>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <section className={`${panelClass} min-w-0`}>
          <h2 className="font-semibold">위키 인덱스</h2>
          <pre className="mt-3 max-h-[70vh] overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-[#c3c6d4]">{indexMarkdown}</pre>
        </section>
        <AgentLogFeed logs={logs} onOpenSpec={(id) => onOpenReader(id, 'logs')} limit={12} />
      </div>
    </div>
  );
}
