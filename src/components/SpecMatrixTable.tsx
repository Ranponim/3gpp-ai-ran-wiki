import React, { useMemo, useState } from 'react';
import { ExternalLink, FileText, Search } from 'lucide-react';
import { CATEGORY_META } from '../data/catalogLabels';
import type { SpecCategory, SpecDocument } from '../types/spec';

function releasesFor(spec: SpecDocument) {
  if (spec.body !== '3GPP') return [];
  if (spec.edition) return [spec.edition.releaseKey];
  return [...spec.release.matchAll(/Rel-(\d+)/g)].map((match) => match[1]);
}

export interface SpecMatrixTableProps {
  readonly specs: SpecDocument[];
  readonly selectedSpecId: string;
  readonly onSelectSpec: (id: string) => void;
  readonly onOpenReader: (id: string, tab?: 'synthesis' | 'source' | 'correlations' | 'logs') => void;
}

export const SpecMatrixTable: React.FC<SpecMatrixTableProps> = ({
  specs,
  selectedSpecId,
  onSelectSpec,
  onOpenReader,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | SpecCategory>('all');
  const [releaseFilter, setReleaseFilter] = useState('all');

  const [localQuery, setLocalQuery] = useState('');

  const releases = [...new Set(specs.flatMap(releasesFor))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const filteredSpecs = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return specs.filter((spec) => {
      if (activeCategory !== 'all' && spec.category !== activeCategory) return false;
      if (releaseFilter === 'ITU') {
        if (spec.body === '3GPP') return false;
      } else if (releaseFilter !== 'all') {
        if (!releasesFor(spec).includes(releaseFilter)) return false;
      }
      if (q) {
        const hay = `${spec.code} ${spec.shortTitle} ${spec.officialTitle} ${spec.workingGroup} ${spec.subCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeCategory, localQuery, releaseFilter, specs]);

  const statusBadgeStyle = (status: SpecDocument['status']) => {
    switch (status) {
      case 'Draft':
      case 'Under Study':
      case 'Study Report':
        return 'border-[#ffb960]/35 bg-[#ffb960]/10 text-[#ffb960]';
      case 'Withdrawn':
      case 'Superseded':
        return 'border-[#ffb4ab]/35 bg-[#93000a]/30 text-[#ffb4ab]';
      case 'Active':
      case 'Approved':
      case 'In Force':
      case 'Published':
      case 'Ingested':
        return 'border-[#5b8def]/40 bg-[#5b8def]/12 text-[#aec6ff]';
      default:
        return 'border-white/12 bg-[#0b0e14] text-[#c3c6d4]';
    }
  };

  return (
    <section className="rounded-xl border border-white/8 bg-[#151a22] p-5">
      <div className="flex flex-col gap-3 border-b border-white/8 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium tracking-tight text-[#e1e2eb]">
              표준 규격 전체 인덱스 ({filteredSpecs.length} / {specs.length})
            </h2>

          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8d909e]" />
            <input
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="테이블 내 필터 (예: 38.843, 보안)"
              className="w-full rounded-lg border border-white/10 bg-[#0b0e14] py-1.5 pr-3 pl-8 text-xs text-[#e1e2eb] placeholder-[#8d909e] focus:border-[#5b8def] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_META.map((cat) => {
            const count =
              cat.id === 'all'
                ? specs.length
                : specs.filter((s) => s.category === cat.id).length;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id as 'all' | SpecCategory)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#272a31] text-[#aec6ff] ring-1 ring-[#5b8def]/50'
                    : 'bg-[#0b0e14] text-[#8d909e] hover:text-[#e1e2eb]'
                }`}
              >
                <span>{cat.label}</span>
                <span className="ml-1.5 font-mono text-[10px] opacity-75 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Release Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[#8d909e]">
            Release:
          </span>
          {['all', ...releases, 'ITU'].map((rel) => (
            <button
              key={rel}
              type="button"
              onClick={() => setReleaseFilter(rel)}
              className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors ${
                releaseFilter === rel
                  ? 'bg-[#5b8def]/20 text-[#aec6ff] ring-1 ring-[#5b8def]/40'
                  : 'text-[#8d909e] hover:bg-white/5 hover:text-[#c3c6d4]'
              }`}
            >
              {rel === 'all' ? 'All' : rel === 'ITU' ? rel : 'Rel-' + rel}
            </button>
          ))}
        </div>
      </div>

      {/* Specification Table */}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/8 font-mono text-[10px] uppercase tracking-wider text-[#8d909e]">
              <th className="py-3 pr-3 font-medium">Spec ID</th>
              <th className="py-3 pr-4 font-medium">분류 · 공식 제목</th>
              <th className="py-3 pr-3 font-medium">Release / WG</th>
              <th className="py-3 pr-3 font-medium">Status</th>
              <th className="py-3 pr-3 font-medium">Priority</th>
              <th className="py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6 text-xs">
            {filteredSpecs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-sm text-[#8d909e]">
                  선택한 필터와 일치하는 문서가 없습니다.
                </td>
              </tr>
            ) : (
              filteredSpecs.map((spec) => {
                const isSelected = spec.id === selectedSpecId;
                return (
                  <tr
                    key={spec.id}
                    onClick={() => onSelectSpec(spec.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#1b212c]' : 'hover:bg-[#191c22]'
                    }`}
                  >
                    <td className="py-3 pr-3 align-top">
                      <span className="whitespace-nowrap font-mono text-xs font-semibold text-[#aec6ff]">
                        {spec.code}
                      </span>
                      <div className="mt-0.5 font-mono text-[10px] text-[#8d909e]">
                        {spec.body}
                      </div>
                    </td>

                    <td className="max-w-md py-3 pr-4 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#e1e2eb]">{spec.shortTitle}</span>
                        {spec.rawFilePath && (
                          <span className="rounded bg-[#5b8def]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#aec6ff]">
                            RAW ATTACHED
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-[#8d909e]">
                        {spec.officialTitle}
                      </p>
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <span className="whitespace-nowrap font-mono text-[11px] text-[#c3c6d4]">
                        {spec.release}
                      </span>
                      <div className="mt-0.5 font-mono text-[10px] text-[#8d909e]">
                        {spec.workingGroup}
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <span
                        className={`inline-block whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] ${statusBadgeStyle(
                          spec.status
                        )}`}
                      >
                        {spec.status}
                      </span>
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          spec.priority === 'P1'
                            ? 'text-[#ffb960]'
                            : spec.priority === 'P2'
                              ? 'text-[#aec6ff]'
                              : 'text-[#8d909e]'
                        }`}
                      >
                        {spec.priority}
                      </span>
                    </td>

                    <td
                      className="py-3 text-right align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenReader(spec.id, 'synthesis')}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-[#0b0e14] px-2.5 py-1 text-[11px] text-[#e1e2eb] hover:border-[#5b8def]/50 hover:text-[#aec6ff]"
                        >
                          <FileText className="h-3 w-3" />
                          <span>핵심 읽기</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReader(spec.id, 'source')}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-[#0b0e14] px-2.5 py-1 text-[11px] text-[#c3c6d4] hover:border-white/25 hover:text-[#e1e2eb]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>원문</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
