import React, { useEffect, useState } from 'react';
import { TopNav, type AppView } from './components/TopNav';
import { CommandSearchModal } from './components/CommandSearchModal';
import { WorkspaceOverview } from './components/WorkspaceOverview';
import { DocumentReader, type ReaderTab } from './components/DocumentReader';
import { WikiWorkbench } from './components/WikiWorkbench';
import { useWikiData } from './hooks/useWikiData';

export interface AppProps {
  readonly initialSpecId?: string;
}

export const App: React.FC<AppProps> = ({ initialSpecId = 'tr-38-843' }) => {
  const wiki = useWikiData();
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedSpecId, setSelectedSpecId] = useState<string>(initialSpecId);
  const [readerTab, setReaderTab] = useState<ReaderTab>('synthesis');
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeSpec = wiki.specs.find((s) => s.id === selectedSpecId) || wiki.specs[0];

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleOpenReader = (id: string, tab: ReaderTab = 'synthesis') => {
    setSelectedSpecId(id);
    setReaderTab(tab);
    setActiveView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#101319] text-[#e1e2eb]">
      <TopNav
        activeView={activeView}
        onSelectView={handleSelectView}
        totalSpecs={wiki.specs.length}
        backendConnected={wiki.backendConnected}
        syncing={wiki.syncing}
        onSync={() => void wiki.syncWiki()}
        onOpenSearch={() => setSearchOpen(true)}
        activeSpecCode={activeSpec?.code}
      />

      <main className="flex-1">
        {activeView === 'overview' && (
          <WorkspaceOverview
            specs={wiki.specs}
            logs={wiki.logs}
            selectedSpecId={selectedSpecId}
            snapshotDate={wiki.snapshotDate}
            backendConnected={wiki.backendConnected}
            onSelectSpec={setSelectedSpecId}
            onOpenReader={handleOpenReader}
            onToggleCompleted={(id) => void wiki.toggleCompleted(id)}
            onDropFile={wiki.dropFile}
          />
        )}

        {activeView === 'reader' && (
          <DocumentReader
            specs={wiki.specs}
            logs={wiki.logs}
            selectedSpecId={selectedSpecId}
            activeTab={readerTab}
            backendConnected={wiki.backendConnected}
            onChangeTab={setReaderTab}
            onSelectSpec={setSelectedSpecId}
            onLoadSpecDetail={wiki.loadSpecDetail}
            onToggleCompleted={(id) => void wiki.toggleCompleted(id)}
            onAddNote={wiki.addNote}
            onDropFile={wiki.dropFile}
            onSyncOfficial={wiki.syncOfficialSource}
          />
        )}

        {activeView === 'wiki' && (
          <WikiWorkbench
            specs={wiki.specs}
            logs={wiki.logs}
            indexMarkdown={wiki.indexMarkdown}
            lastAgentSync={wiki.lastAgentSync}
            watcherIntervalSec={wiki.watcherIntervalSec}
            dropFilesCount={wiki.dropFilesCount}
            backendConnected={wiki.backendConnected}
            syncing={wiki.syncing}
            onSync={() => void wiki.syncWiki()}
            onDropFile={wiki.dropFile}
            onDropMarkdownText={wiki.dropMarkdownText}
            onOpenReader={handleOpenReader}
          />
        )}
      </main>

      <footer className="border-t border-white/8 bg-[#0b0e14] py-4">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-[#8d909e] sm:px-6">
          <div>
            3GPP · ITU-R · ITU-T Standards Synthesis · Portal Baseline {wiki.snapshotDate}
          </div>
          <div className="flex items-center gap-4">
            <span>
              LLM Wiki Storage: <code className="text-[#c3c6d4]">wiki/docs/*.md</code>
            </span>
            <span className="tabular-nums text-[#aec6ff]">
              {wiki.specs.length} / {wiki.specs.length} Indexed
            </span>
          </div>
        </div>
      </footer>

      <CommandSearchModal
        open={searchOpen}
        specs={wiki.specs}
        onClose={() => setSearchOpen(false)}
        onSelectSpec={(id) => handleOpenReader(id, 'synthesis')}
      />
    </div>
  );
};

export default App;
