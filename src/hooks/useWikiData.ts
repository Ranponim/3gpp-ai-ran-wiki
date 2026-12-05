import { useCallback, useEffect, useState } from 'react';
import { SEED_LOGS, SEED_SPECS, SNAPSHOT_DATE } from '../data/seedCatalog';
import type { AgentLogEntry, SpecDocument, WikiSummaryResponse } from '../types/spec';

export interface WikiState {
  specs: SpecDocument[];
  logs: AgentLogEntry[];
  snapshotDate: string;
  lastAgentSync: string;
  watcherIntervalSec: number;
  indexMarkdown: string;
  dropFilesCount: number;
  backendConnected: boolean;
  loading: boolean;
  syncing: boolean;
  error: string | null;
}

export function useWikiData() {
  const [state, setState] = useState<WikiState>({
    specs: SEED_SPECS,
    logs: SEED_LOGS,
    snapshotDate: SNAPSHOT_DATE,
    lastAgentSync: `${SNAPSHOT_DATE}T09:10:00Z`,
    watcherIntervalSec: 15,
    indexMarkdown: '',
    dropFilesCount: 0,
    backendConnected: false,
    loading: true,
    syncing: false,
    error: null,
  });

  const refreshSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/wiki/summary');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: WikiSummaryResponse = await res.json();
      setState((prev) => ({
        ...prev,
        specs: data.specs,
        logs: data.logs,
        snapshotDate: data.snapshotDate,
        lastAgentSync: data.lastAgentSync,
        watcherIntervalSec: data.watcherIntervalSec,
        indexMarkdown: data.indexMarkdown,
        dropFilesCount: data.dropFilesCount,
        backendConnected: true,
        loading: false,
        error: null,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        backendConnected: false,
        loading: false,
      }));
    }
  }, []);

  useEffect(() => {
    void refreshSummary();
    const timer = window.setInterval(() => {
      void refreshSummary();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [refreshSummary]);

  const loadSpecDetail = useCallback(async (id: string): Promise<SpecDocument | null> => {
    try {
      const res = await fetch(`/api/wiki/docs/${encodeURIComponent(id)}`);
      if (!res.ok) return null;
      const doc: SpecDocument = await res.json();
      setState((prev) => ({
        ...prev,
        specs: prev.specs.map((s) => (s.id === id ? { ...s, ...doc } : s)),
      }));
      return doc;
    } catch {
      return null;
    }
  }, []);

  const syncWiki = useCallback(async () => {
    setState((prev) => ({ ...prev, syncing: true, error: null }));
    try {
      const res = await fetch('/api/wiki/sync', { method: 'POST' });
      if (!res.ok) throw new Error(`Sync failed (${res.status})`);
      await refreshSummary();
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : '동기화 중 오류가 발생했습니다.',
      }));
    } finally {
      setState((prev) => ({ ...prev, syncing: false }));
    }
  }, [refreshSummary]);

  const toggleCompleted = useCallback(
    async (id: string) => {
      const target = state.specs.find((s) => s.id === id);
      if (!target) return;
      const nextVal = !target.completed;

      setState((prev) => ({
        ...prev,
        specs: prev.specs.map((s) => (s.id === id ? { ...s, completed: nextVal } : s)),
      }));

      try {
        await fetch(`/api/wiki/docs/${encodeURIComponent(id)}/reading-state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ completed: nextVal }),
        });
      } catch {
        // Optimistic state kept if offline
      }
    },
    [state.specs]
  );

  const addNote = useCallback(
    async (id: string, content: string): Promise<boolean> => {
      const trimmed = content.trim();
      if (!trimmed) return false;
      try {
        const res = await fetch(`/api/wiki/docs/${encodeURIComponent(id)}/notes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: trimmed }),
        });
        if (!res.ok) throw new Error('노트 저장 실패');
        await refreshSummary();
        await loadSpecDetail(id);
        return true;
      } catch {
        const now = new Date().toISOString();
        setState((prev) => ({
          ...prev,
          specs: prev.specs.map((s) =>
            s.id === id
              ? {
                  ...s,
                  userNotes: [{ timestamp: now, content: trimmed }, ...s.userNotes],
                  updatedAt: now,
                }
              : s
          ),
        }));
        return true;
      }
    },
    [loadSpecDetail, refreshSummary]
  );

  const dropFile = useCallback(
    async (file: File, targetSpecId?: string): Promise<{ spec: SpecDocument; log: AgentLogEntry } | null> => {
      const formData = new FormData();
      formData.append('file', file);
      if (targetSpecId) {
        formData.append('targetSpecId', targetSpecId);
      }

      const res = await fetch('/api/wiki/drop', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `문서 파싱 실패 (${res.status})`);
      }
      const result = await res.json();
      await refreshSummary();
      return result;
    },
    [refreshSummary]
  );

  const dropMarkdownText = useCallback(
    async (
      filename: string,
      content: string,
      targetSpecId?: string
    ): Promise<{ spec: SpecDocument; log: AgentLogEntry } | null> => {
      const res = await fetch('/api/wiki/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, content, targetSpecId }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `마크다운 파싱 실패 (${res.status})`);
      }
      const result = await res.json();
      await refreshSummary();
      return result;
    },
    [refreshSummary]
  );

  const syncOfficialSource = useCallback(
    async (id: string): Promise<{ ok: boolean; latestZip?: string; error?: string }> => {
      try {
        const res = await fetch(`/api/wiki/fetch-official/${encodeURIComponent(id)}`, {
          method: 'POST',
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || '원격 동기화 실패' };
        }
        await refreshSummary();
        await loadSpecDetail(id);
        return { ok: true, latestZip: data.latestZip };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : '원격 아카이브 연결 실패',
        };
      }
    },
    [loadSpecDetail, refreshSummary]
  );

  return {
    ...state,
    refreshSummary,
    loadSpecDetail,
    syncWiki,
    toggleCompleted,
    addNote,
    dropFile,
    dropMarkdownText,
    syncOfficialSource,
  };
}
