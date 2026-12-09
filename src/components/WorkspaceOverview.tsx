import React from 'react';
import { Topology3D } from './Topology3D';
import { ReadingPathPanel } from './ReadingPathPanel';
import { SpecMatrixTable } from './SpecMatrixTable';
import { AgentLogFeed } from './AgentLogFeed';
import type { ReaderTarget } from './PublishedEdition';
import type { ReaderTab } from './DocumentReader';
import type { AgentLogEntry, GraphRelationship, SpecDocument } from '../types/spec';

export interface WorkspaceOverviewProps {
  readonly specs: SpecDocument[];
  readonly relationships: GraphRelationship[];
  readonly logs: AgentLogEntry[];
  readonly selectedSpecId: string;
  readonly snapshotDate: string;
  readonly backendConnected: boolean;
  readonly onSelectSpec: (id: string) => void;
  readonly onOpenReader: (id: string, tab?: ReaderTab, target?: ReaderTarget) => void;
  readonly onToggleCompleted: (id: string) => void;

}

export const WorkspaceOverview: React.FC<WorkspaceOverviewProps> = ({
  specs,
  relationships,
  logs,
  selectedSpecId,
  snapshotDate,
  backendConnected,
  onSelectSpec,
  onOpenReader,
  onToggleCompleted,
}) => {
  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Upper Asymmetric Spatial Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          {/* Calm Editorial Brief */}
          <section className="rounded-xl border border-white/8 bg-[#151a22] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {snapshotDate && <span className="font-mono text-xs text-[#aec6ff]">기존 카탈로그 기준일 · {snapshotDate}</span>}
              <span className="font-mono text-[11px] text-[#8d909e] tabular-nums">
                Total {specs.length} Documents
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-semibold tracking-tight text-[#e1e2eb] sm:text-[28px] sm:leading-[1.22]">
              6G · AI-RAN 표준화 지식 체계 &amp; LLM Wiki
            </h1>
          </section>

          <ReadingPathPanel
            specs={specs}
            selectedSpecId={selectedSpecId}
            onSelectSpec={onSelectSpec}
            onOpenReader={(id) => onOpenReader(id, 'synthesis')}
            onToggleCompleted={backendConnected ? onToggleCompleted : undefined}
          />
        </div>

        <div className="lg:col-span-7">
          <Topology3D
            specs={specs}
            relationships={relationships}
            selectedSpecId={selectedSpecId}
            onSelectSpec={onSelectSpec}
            onOpenReader={onOpenReader}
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

        </div>
      </div>
    </div>
  );
};
