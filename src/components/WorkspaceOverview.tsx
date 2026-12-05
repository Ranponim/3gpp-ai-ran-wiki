import React from 'react';
import { Topology3D } from './Topology3D';
import { ReadingPathPanel } from './ReadingPathPanel';
import { SpecMatrixTable } from './SpecMatrixTable';
import { AgentLogFeed } from './AgentLogFeed';
import { DropZoneWidget } from './DropZoneWidget';
import type { AgentLogEntry, SpecDocument } from '../types/spec';

export interface WorkspaceOverviewProps {
  readonly specs: SpecDocument[];
  readonly logs: AgentLogEntry[];
  readonly selectedSpecId: string;
  readonly snapshotDate: string;
  readonly backendConnected: boolean;
  readonly onSelectSpec: (id: string) => void;
  readonly onOpenReader: (id: string, tab?: 'synthesis' | 'source' | 'correlations' | 'logs') => void;
  readonly onToggleCompleted: (id: string) => void;
  readonly onDropFile: (
    file: File,
    targetSpecId?: string
  ) => Promise<{ spec: SpecDocument; log: AgentLogEntry } | null>;
}

export const WorkspaceOverview: React.FC<WorkspaceOverviewProps> = ({
  specs,
  logs,
  selectedSpecId,
  snapshotDate,
  backendConnected,
  onSelectSpec,
  onOpenReader,
  onToggleCompleted,
  onDropFile,
}) => {
  const counts = {
    tr: specs.filter((s) => s.docType === 'TR' && s.category !== 'nwdaf-baseline').length,
    ts: specs.filter((s) => s.category === 'normative-ts').length,
    nwdaf: specs.filter((s) => s.category === 'nwdaf-baseline').length,
    ituR: specs.filter((s) => s.category === 'itu-r').length,
    ituT: specs.filter((s) => s.category === 'itu-t').length,
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Upper Asymmetric Spatial Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          {/* Calm Editorial Brief */}
          <section className="rounded-xl border border-white/8 bg-[#151a22] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded border border-[#5b8def]/35 bg-[#5b8def]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#aec6ff]">
                Portal Baseline · {snapshotDate}
              </span>
              <span className="font-mono text-[11px] text-[#8d909e] tabular-nums">
                Total {specs.length} Documents
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-[#e1e2eb] sm:text-[28px] sm:leading-[1.22]">
              6G · AI-RAN 표준화 지식 체계 &amp; LLM Wiki
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#c3c6d4]">
              ITU-R(IMT-2030 목표) → 3GPP(RAN·코어·보안 연구 및 규범 TS) → ITU-T(ML 파이프라인
              아키텍처)로 이어지는 전체 표준 문서군을 하나의 학습 워크벤치로 통합했습니다.
            </p>

            {/* Quick factual corpus breakdown */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-white/6 bg-[#0b0e14] px-3 py-2">
                <div className="font-mono text-[10px] text-[#8d909e]">3GPP AI/ML TR</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#e1e2eb] tabular-nums">
                  {counts.tr}종
                </div>
              </div>
              <div className="rounded-lg border border-white/6 bg-[#0b0e14] px-3 py-2">
                <div className="font-mono text-[10px] text-[#8d909e]">3GPP 규범 TS</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#e1e2eb] tabular-nums">
                  {counts.ts}종
                </div>
              </div>
              <div className="rounded-lg border border-white/6 bg-[#0b0e14] px-3 py-2">
                <div className="font-mono text-[10px] text-[#8d909e]">NWDAF · ITU</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#e1e2eb] tabular-nums">
                  {counts.nwdaf} + {counts.ituR + counts.ituT}종
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[#ffb960]/25 bg-[#ffb960]/6 px-3.5 py-2.5 text-xs leading-relaxed text-[#ffddb8]">
              <strong className="font-semibold text-[#ffb960]">분류 주의:</strong>{' '}
              <span className="font-mono">ITU-R</span>에는 "AI-RAN" 단일 제목 문서가 없으며,{' '}
              <span className="font-mono">Y.3172 / Y.3061</span>은 ITU-R이 아닌{' '}
              <span className="font-mono">ITU-T</span> 권고입니다.
            </div>
          </section>

          <ReadingPathPanel
            specs={specs}
            selectedSpecId={selectedSpecId}
            onSelectSpec={onSelectSpec}
            onOpenReader={(id) => onOpenReader(id, 'synthesis')}
            onToggleCompleted={onToggleCompleted}
          />
        </div>

        <div className="lg:col-span-7">
          <Topology3D
            specs={specs}
            selectedSpecId={selectedSpecId}
            onSelectSpec={onSelectSpec}
            onOpenReader={(id) => onOpenReader(id, 'synthesis')}
          />
        </div>
      </div>

      {/* Lower Matrix & Incremental Agent Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <SpecMatrixTable
            specs={specs}
            selectedSpecId={selectedSpecId}
            onSelectSpec={onSelectSpec}
            onOpenReader={onOpenReader}
          />
        </div>

        <div className="space-y-6 lg:col-span-4">
          <AgentLogFeed
            logs={logs}
            onOpenSpec={(id) => onOpenReader(id, 'logs')}
            limit={5}
          />
          <DropZoneWidget
            backendConnected={backendConnected}
            onDropFile={onDropFile}
            onOpenSpec={(id) => onOpenReader(id, 'source')}
            compact
          />
        </div>
      </div>
    </div>
  );
};
