import React from 'react';
import { Sparkles } from 'lucide-react';
import type { AgentLogEntry } from '../types/spec';

export interface AgentLogFeedProps {
  readonly logs: AgentLogEntry[];
  readonly onOpenSpec: (id: string) => void;
  readonly limit?: number;
}

export const AgentLogFeed: React.FC<AgentLogFeedProps> = ({
  logs,
  onOpenSpec,
  limit = 6,
}) => {
  const visible = logs.slice(0, limit);

  return (
    <section className="rounded-xl border border-white/8 bg-[#151a22] p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#aec6ff]" />
          <h2 className="font-display text-base font-medium tracking-tight text-[#e1e2eb]">
            Incremental Agent Wiki Log
          </h2>
        </div>
        <span className="h-2 w-2 rounded-full bg-[#5b8def]" />
      </div>

      <div className="mt-4 space-y-2.5">
        {visible.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => onOpenSpec(entry.specId)}
            className="block w-full rounded-lg border border-white/6 bg-[#101319] p-3 text-left transition-colors hover:border-white/15 hover:bg-[#191c22]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium uppercase text-[#ffb960]">
                {entry.action} · {entry.specId}
              </span>
              <span className="font-mono text-[10px] text-[#8d909e] tabular-nums">
                {entry.timestamp.slice(0, 10)}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#e1e2eb]">{entry.title}</p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#8d909e]">
              {entry.detail}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
};
