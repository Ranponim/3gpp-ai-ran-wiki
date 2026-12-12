import React, { useEffect, useMemo, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import type { SpecDocument } from '../types/spec';

export interface CommandSearchModalProps {
  readonly open: boolean;
  readonly specs: SpecDocument[];
  readonly onClose: () => void;
  readonly onSelectSpec: (id: string) => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  open,
  specs,
  onClose,
  onSelectSpec,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return specs.slice(0, 12);
    return specs
      .filter((s) => {
        const text = [
          s.code,
          s.shortTitle,
          s.officialTitle,
          s.release,
          s.edition?.version,
          s.edition?.ranLayers?.join(' '),
          s.workingGroup,
          s.summary,
          ...s.clauses.map((c) => `${c.section} ${c.title} ${c.summary}`),
        ]
          .join(' ')
          .toLowerCase();
        return text.includes(q);
      })
      .slice(0, 18);
  }, [query, specs]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0b0e14]/80 px-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Specification search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-white/12 bg-[#151a22] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/8 px-4 py-3">
          <Search className="h-4 w-4 text-[#8d909e]" />
          <input
            autoFocus
            aria-label="검색어"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="규격 번호 (38.843, M.2160, Y.3172), 키워드(LCM, VFL, LTM), 작업반(RAN1, SA3) 검색..."
            className="w-full bg-transparent text-sm text-[#e1e2eb] placeholder-[#8d909e] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#8d909e] hover:bg-white/5 hover:text-[#e1e2eb]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#8d909e]">
              일치하는 표준 문서나 조항이 없습니다.
            </div>
          ) : (
            results.map((spec) => (
              <button
                key={spec.id}
                type="button"
                onClick={() => {
                  onSelectSpec(spec.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-[#1d2026]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#aec6ff]">
                      {spec.code}
                    </span>
                    <span className="rounded bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px] text-[#8d909e]">
                      {spec.release}
                    </span>
                    <span className="rounded bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px] text-[#c3c6d4]">
                      {spec.workingGroup}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-medium text-[#e1e2eb]">
                    {spec.shortTitle}
                  </p>
                  <p className="truncate text-xs text-[#8d909e]">{spec.officialTitle}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#8d909e]" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
