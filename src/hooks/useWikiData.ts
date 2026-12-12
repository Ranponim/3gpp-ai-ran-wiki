import { useCallback, useEffect, useRef, useState } from 'react';
import type { AgentLogEntry, Edition, SpecDocument, WikiSummaryResponse } from '../types/spec';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const docUrl = (id: string) => `/api/wiki/docs/${encodeURIComponent(id)}`;
const postJson = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export function loadSpecDetail(id: string, signal?: AbortSignal) {
  return request<SpecDocument>(docUrl(id), { signal });
}

export function loadEdition(id: string, revisionId: string, signal?: AbortSignal) {
  return request<SpecDocument>(`${docUrl(id)}/versions/${encodeURIComponent(revisionId)}`, { signal });
}

export async function loadVersions(id: string, signal?: AbortSignal) {
  const { versions } = await request<{ versions: Edition[] }>(`${docUrl(id)}/versions`, { signal });
  return versions;
}

export function useWikiData() {
  const [summary, setSummary] = useState<WikiSummaryResponse | null>(null);
  const [connection, setConnection] = useState<'loading' | 'connected' | 'offline'>('loading');
  const [mutationError, setMutationError] = useState<string | null>(null);
  const generation = useRef(0);

  const refreshSummary = useCallback(async (signal?: AbortSignal) => {
    const current = ++generation.current;
    try {
      const data = await request<WikiSummaryResponse>('/api/wiki/summary', { signal });
      if (current !== generation.current || signal?.aborted) return;
      setSummary(data);
      setConnection('connected');
    } catch {
      if (current === generation.current && !signal?.aborted) setConnection('offline');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshSummary(controller.signal);
    const timer = window.setInterval(() => void refreshSummary(controller.signal), 20000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refreshSummary]);

  const toggleCompleted = useCallback(async (id: string, completed: boolean) => {
    setMutationError(null);
    try {
      const result = await request<{ completed: boolean }>(`${docUrl(id)}/reading-state`, postJson({ completed }));
      generation.current += 1;
      setSummary((prev) => prev && ({
        ...prev,
        specs: prev.specs.map((spec) => spec.id === id ? { ...spec, completed: result.completed } : spec),
      }));
    } catch {
      setMutationError('학습 완료 상태를 저장하지 못했습니다.');
    }
  }, []);

  const addNote = useCallback(async (id: string, content: string): Promise<boolean> => {
    const trimmed = content.trim();
    if (!trimmed) return false;
    setMutationError(null);
    try {
      const { spec, log } = await request<{ spec: SpecDocument; log: AgentLogEntry }>(
        `${docUrl(id)}/notes`, postJson({ content: trimmed }),
      );
      generation.current += 1;
      setSummary((prev) => prev && ({
        ...prev,
        specs: prev.specs.map((item) => item.id === id ? { ...item, userNotes: spec.userNotes } : item),
        logs: [log, ...prev.logs.filter(({ id }) => id !== log.id)],
      }));
      return true;
    } catch {
      setMutationError('메모를 저장하지 못했습니다. 연결 상태를 확인한 후 다시 시도하세요.');
      return false;
    }
  }, []);

  return { summary, connection, mutationError, refreshSummary, toggleCompleted, addNote };
}
