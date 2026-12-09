import { useCallback, useEffect, useState } from 'react';
import { TopNav, type AppView } from './components/TopNav';
import { CommandSearchModal } from './components/CommandSearchModal';
import { WorkspaceOverview } from './components/WorkspaceOverview';
import { DocumentReader, type ReaderTab } from './components/DocumentReader';
import { WikiWorkbench } from './components/WikiWorkbench';
import type { ReaderTarget } from './components/PublishedEdition';
import { useWikiData } from './hooks/useWikiData';

export interface AppProps {
  readonly initialSpecId?: string;
}

export function App({ initialSpecId = 'tr-38-843' }: AppProps) {
  const wiki = useWikiData();
  const { summary, connection } = wiki;
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedSpecId, setSelectedSpecId] = useState(initialSpecId);
  const [readerTab, setReaderTab] = useState<ReaderTab>('synthesis');
  const [target, setTarget] = useState<ReaderTarget>({});
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const specs = summary?.specs ?? [];
  const activeSpec = specs.find(({ id }) => id === selectedSpecId) ?? specs[0];
  const connected = connection === 'connected';

  const openReader = useCallback((id: string, tab: ReaderTab = 'synthesis', next: ReaderTarget = {}) => {
    setSelectedSpecId(id);
    setReaderTab(tab);
    setTarget(next);
    setActiveView('reader');
    if (!next.sectionId) window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const selectOverviewSpec = useCallback((id: string) => { setSelectedSpecId(id); setTarget({}); }, []);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#101319] text-[#e1e2eb]">
      <TopNav activeView={activeView} onSelectView={(view) => {
        setActiveView(view);
        if (view === 'reader' && target.sectionId) setTarget({ revisionId: target.revisionId });
        window.scrollTo({ top: 0, behavior: 'instant' });
      }} totalSpecs={specs.length} connection={connection} activeSpecCode={activeSpec?.code}
        onOpenSearch={() => setSearchOpen(true)} />

      <main className="flex-1">
        {connection !== 'connected' && (
          <div role="status" className="mx-auto mt-6 flex max-w-[1392px] flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-[#151a22] px-4 py-3 text-sm">
            {connection === 'loading' ? '서버에서 규격 목록을 불러오는 중입니다.'
              : summary ? '서버와 연결이 끊겼습니다. 마지막으로 받은 목록을 표시합니다.'
              : '서버에 연결할 수 없습니다. 규격 목록을 불러오지 못했습니다.'}
            {connection === 'offline' && <button type="button" className="text-[#aec6ff] underline" onClick={() => void wiki.refreshSummary()}>다시 연결</button>}
          </div>
        )}
        {wiki.mutationError && <p role="alert" className="mx-auto mt-3 max-w-[1392px] px-4 text-sm text-[#ffb960]">{wiki.mutationError}</p>}
        {summary && !specs.length && (
          <p className="mx-auto max-w-[1440px] px-5 py-8 text-sm text-[#c3c6d4]">조회할 수 있는 규격이 아직 없습니다.</p>
        )}
        {summary && activeSpec && activeView === 'overview' && (
          <WorkspaceOverview specs={specs} relationships={summary.relationships} logs={summary.logs}
            selectedSpecId={activeSpec.id} snapshotDate={summary.snapshotDate} backendConnected={connected}
            onSelectSpec={selectOverviewSpec}
            onOpenReader={openReader}
            onToggleCompleted={(id) => {
              const spec = specs.find((item) => item.id === id);
              if (connected && spec) void wiki.toggleCompleted(id, !spec.completed);
            }} />
        )}
        {summary && activeSpec && activeView === 'reader' && (
          <DocumentReader key={activeSpec.id} specs={specs} logs={summary.logs} selected={activeSpec}
            activeTab={readerTab} target={target} projectionGeneration={summary.operations.projection.generation} backendConnected={connected}
            onChangeTab={setReaderTab} onOpenReader={openReader} onToggleCompleted={wiki.toggleCompleted} onAddNote={wiki.addNote} />
        )}
        {summary && activeView === 'wiki' && <WikiWorkbench summary={summary} onOpenReader={openReader} />}
      </main>

      <footer className="border-t border-white/8 bg-[#0b0e14] py-4">
        <div className="mx-auto flex max-w-[1440px] justify-between gap-3 px-4 font-mono text-[11px] text-[#8d909e] sm:px-6">
          <span>3GPP · ITU-R · ITU-T</span>
          {summary && <span>{specs.length}개 규격</span>}
        </div>
      </footer>

      <CommandSearchModal open={searchOpen} specs={specs} onClose={() => setSearchOpen(false)} onSelectSpec={openReader} />
    </div>
  );
}

export default App;
