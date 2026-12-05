import React from 'react';
import { RefreshCw, Search, Layers, BookOpen, FolderSync } from 'lucide-react';

export type AppView = 'overview' | 'reader' | 'wiki';

export interface TopNavProps {
  readonly activeView: AppView;
  readonly onSelectView: (view: AppView) => void;
  readonly totalSpecs: number;
  readonly backendConnected: boolean;
  readonly syncing: boolean;
  readonly onSync: () => void;
  readonly onOpenSearch: () => void;
  readonly activeSpecCode?: string;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onSelectView,
  totalSpecs,
  backendConnected,
  syncing,
  onSync,
  onOpenSearch,
  activeSpecCode,
}) => {
  const navItems: { id: AppView; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Topology & Index', mobileLabel: 'Topology', icon: <Layers className="h-4 w-4" /> },
    { id: 'reader', label: 'Document Reader', mobileLabel: 'Reader', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'wiki', label: 'LLM Wiki & Drop', mobileLabel: 'LLM Wiki', icon: <FolderSync className="h-4 w-4" /> },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#101319]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#5b8def]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#5b8def]/35 bg-[#5b8def]/12 font-mono text-[11px] font-semibold text-[#aec6ff]">
              6G
            </span>
            <span className="whitespace-nowrap font-display text-[15px] font-semibold tracking-tight text-[#e1e2eb]">
              3GPP 6G · AI-RAN Wiki
            </span>
          </button>

          <nav aria-label="Primary sections" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b8def] ${
                    isActive
                      ? 'bg-[#1d2026] text-[#aec6ff] ring-1 ring-white/10'
                      : 'text-[#8d909e] hover:bg-[#191c22] hover:text-[#e1e2eb]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.id === 'reader' && activeSpecCode && (
                    <span className="ml-0.5 hidden rounded bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[11px] text-[#c3c6d4] xl:inline">
                      {activeSpecCode}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#0b0e14] px-3 py-1.5 text-[13px] text-[#8d909e] transition-colors hover:border-white/20 hover:text-[#e1e2eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b8def]"
          >
            <Search className="h-3.5 w-3.5 text-[#8d909e]" />
            <span className="hidden whitespace-nowrap xl:inline">문서·조항·키워드 검색...</span>
            <kbd className="rounded border border-white/10 bg-[#191c22] px-1.5 py-0.5 font-mono text-[10px] text-[#c3c6d4]">
              ⌘K
            </kbd>
          </button>

          <div className="hidden items-center gap-2 rounded-lg border border-white/8 bg-[#151a22] px-3 py-1.5 font-mono text-[11px] text-[#c3c6d4] lg:flex">
            <span
              className={`h-2 w-2 rounded-full ${
                backendConnected ? 'bg-[#5b8def]' : 'bg-[#ffb960]'
              }`}
            />
            <span className="tabular-nums whitespace-nowrap">
              {totalSpecs} Specs · {backendConnected ? 'LLM Wiki Live' : 'Static Snapshot'}
            </span>
          </div>

          <button
            type="button"
            onClick={onSync}
            disabled={syncing || !backendConnected}
            title={backendConnected ? 'Drop 폴더 스캔 및 위키 동기화' : '백엔드 연결 시 동기화 가능'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#191c22] text-[#c3c6d4] transition-colors hover:border-[#5b8def]/40 hover:text-[#aec6ff] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <div className="grid grid-cols-3 gap-1 border-t border-white/6 px-3 py-2 md:hidden">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                isActive ? 'bg-[#1d2026] text-[#aec6ff]' : 'text-[#8d909e]'
              }`}
            >
              {item.icon}
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
