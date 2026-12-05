import React, { useRef, useState } from 'react';
import { UploadCloud, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import type { AgentLogEntry, SpecDocument } from '../types/spec';

export interface DropZoneWidgetProps {
  readonly backendConnected: boolean;
  readonly targetSpecId?: string;
  readonly targetSpecCode?: string;
  readonly onDropFile: (
    file: File,
    targetSpecId?: string
  ) => Promise<{ spec: SpecDocument; log: AgentLogEntry } | null>;
  readonly onOpenSpec?: (id: string) => void;
  readonly compact?: boolean;
}

export const DropZoneWidget: React.FC<DropZoneWidgetProps> = ({
  backendConnected,
  targetSpecId,
  targetSpecCode,
  onDropFile,
  onOpenSpec,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    specId?: string;
  } | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!backendConnected) {
      setFeedback({
        type: 'error',
        message: 'LLM Wiki 백엔드 서버(port 3001)가 실행 중일 때 파일 파싱이 가능합니다.',
      });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      let lastSpecId: string | undefined;
      for (const file of Array.from(files)) {
        const result = await onDropFile(file, targetSpecId);
        if (result) lastSpecId = result.spec.id;
      }
      setFeedback({
        type: 'success',
        message: `${files.length}개 문서 파싱 완료 → LLM Wiki 마크다운 및 상관관계에 반영됨`,
        specId: lastSpecId,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : '파일 파싱 중 오류가 발생했습니다.',
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border border-dashed transition-colors ${
        dragging
          ? 'border-[#5b8def] bg-[#5b8def]/10'
          : 'border-white/15 bg-[#101319] hover:border-white/25'
      } ${compact ? 'p-4' : 'p-6'}`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".md,.txt,.json,.html,.htm,.docx,.zip,.pdf"
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <div className="flex flex-col items-center text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#191c22] text-[#aec6ff]">
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </div>
        <p className="mt-3 text-sm font-medium text-[#e1e2eb]">
          {targetSpecCode
            ? `${targetSpecCode} 원문 또는 추가 자료 드랍`
            : '3GPP ZIP / DOCX / PDF / MD 문서 드랍'}
        </p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#8d909e]">
          파일을 끌어다 놓으면 에이전트가 조항·상관관계를 자동 추출해{' '}
          <code className="font-mono text-[#c3c6d4]">wiki/docs/</code>에 반영합니다.
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="mt-3 rounded-lg border border-white/12 bg-[#1d2026] px-3.5 py-1.5 text-xs font-medium text-[#e1e2eb] transition-colors hover:border-[#5b8def]/50 hover:text-[#aec6ff] disabled:opacity-50"
        >
          {uploading ? '파싱 및 위키 반영 중...' : '파일 선택하기'}
        </button>
      </div>

      {feedback && (
        <div
          className={`mt-3 flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.type === 'success'
              ? 'border-[#5b8def]/35 bg-[#5b8def]/10 text-[#aec6ff]'
              : 'border-[#ffb4ab]/35 bg-[#93000a]/25 text-[#ffb4ab]'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          {feedback.specId && onOpenSpec && (
            <button
              type="button"
              onClick={() => onOpenSpec(feedback.specId!)}
              className="shrink-0 font-mono underline hover:text-white"
            >
              열기
            </button>
          )}
        </div>
      )}
    </div>
  );
};
