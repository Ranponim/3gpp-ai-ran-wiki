import React from 'react';
import { Check, ArrowRight } from 'lucide-react';
import type { SpecDocument } from '../types/spec';

export interface ReadingPathPanelProps {
  readonly specs: SpecDocument[];
  readonly selectedSpecId: string;
  readonly onSelectSpec: (id: string) => void;
  readonly onOpenReader: (id: string) => void;
  readonly onToggleCompleted?: (id: string) => void;
}

export const ReadingPathPanel: React.FC<ReadingPathPanelProps> = ({
  specs,
  selectedSpecId,
  onSelectSpec,
  onOpenReader,
  onToggleCompleted,
}) => {
  const orderedSpecs = specs
    .filter((s) => typeof s.readingOrder === 'number')
    .sort((a, b) => (a.readingOrder || 99) - (b.readingOrder || 99));

  const completedCount = orderedSpecs.filter((s) => s.completed).length;

  return (
    <section className="rounded-xl border border-white/8 bg-[#151a22] p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-medium tracking-tight text-[#e1e2eb]">
            권장 표준 학습 순서
          </h2>
          <p className="mt-0.5 text-xs text-[#8d909e]">
            ITU-R 목표 → 3GPP 무선·NG-RAN → ITU-T ML 아키텍처
          </p>
        </div>
        <span className="rounded-md border border-white/10 bg-[#0b0e14] px-2.5 py-1 font-mono text-[11px] text-[#aec6ff] tabular-nums">
          {completedCount} / {orderedSpecs.length} 완료
        </span>
      </div>

      <div className="mt-4 space-y-2">
        {orderedSpecs.map((spec) => {
          const isSelected = spec.id === selectedSpecId;
          return (
            <div
              key={spec.id}
              className={`group flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                isSelected
                  ? 'border-[#5b8def]/60 bg-[#1b212c]'
                  : 'border-white/6 bg-[#101319] hover:border-white/15 hover:bg-[#191c22]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  aria-label={`${spec.code} 학습 완료 토글`}
                  disabled={!onToggleCompleted}
                  aria-pressed={Boolean(spec.completed)}
                  onClick={() => onToggleCompleted?.(spec.id)}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                    spec.completed
                      ? 'border-[#5b8def] bg-[#5b8def] text-[#0b0e14]'
                      : 'border-white/25 bg-[#0b0e14] text-transparent hover:border-[#aec6ff]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectSpec(spec.id)}
                  className="min-w-0 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#8d909e] tabular-nums">
                      0{spec.readingOrder}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#aec6ff]">
                      {spec.code}
                    </span>
                    <span className="hidden rounded bg-[#191c22] px-1.5 py-0.5 font-mono text-[10px] text-[#c3c6d4] sm:inline">
                      {spec.release}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#c3c6d4]">
                    {spec.shortTitle}
                  </p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenReader(spec.id)}
                title={`${spec.code} 문서 열기`}
                className="shrink-0 rounded-md p-1.5 text-[#8d909e] transition-colors hover:bg-white/5 hover:text-[#aec6ff]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
