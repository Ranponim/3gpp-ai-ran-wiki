import {
  ALL_SPECS,
  CATEGORY_META as RAW_CATEGORY_META,
  SNAPSHOT_DATE,
  STRATUM_META as RAW_STRATUM_META,
} from '../../shared/specs-catalog.mjs';
import type { AgentLogEntry, SpecCategory, SpecDocument, StratumLayer } from '../types/spec';

export { SNAPSHOT_DATE };

export interface CategoryMetaItem {
  id: 'all' | SpecCategory;
  label: string;
  count: number;
}

export interface StratumMetaItem {
  id: StratumLayer;
  label: string;
  y: number;
  color: string;
}

export const CATEGORY_META: CategoryMetaItem[] = RAW_CATEGORY_META as CategoryMetaItem[];
export const STRATUM_META: StratumMetaItem[] = RAW_STRATUM_META as StratumMetaItem[];

export const SEED_SPECS: SpecDocument[] = (ALL_SPECS as Omit<SpecDocument, 'userNotes' | 'updatedAt'>[]).map(
  (spec) => ({
    ...spec,
    userNotes: [],
    completed: false,
    updatedAt: `${SNAPSHOT_DATE}T00:00:00Z`,
  })
);

export const SEED_LOGS: AgentLogEntry[] = [
  {
    id: 'log-seed-1',
    timestamp: `${SNAPSHOT_DATE}T09:00:00Z`,
    specId: 'itu-r-m2160',
    action: 'seed',
    title: '3GPP / ITU-R / ITU-T 45개 기준 규격 일괄 인덱싱 완료',
    detail:
      '3GPP Portal(2026-09-28) 기준 AI/ML TR 25종, TS 5종, NWDAF 6종, ITU-R 7종, ITU-T 2종 마크다운 위키 및 3D 상관관계 그래프 초기화.',
  },
  {
    id: 'log-seed-2',
    timestamp: `${SNAPSHOT_DATE}T09:05:00Z`,
    specId: 'tr-38-843',
    action: 'correlate',
    title: 'AI-RAN 계층별 읽기 경로 및 상관관계 링크 구축',
    detail:
      'ITU-R M.2160 → M.2516 → TR 38.843 → 38.743 → 38.744 → 38.745 → ITU-T Y.3172 계보 및 Cross-WG 의존성 연결.',
  },
  {
    id: 'log-seed-3',
    timestamp: `${SNAPSHOT_DATE}T09:10:00Z`,
    specId: 'tr-29-832',
    action: 'correlate',
    title: 'Rel-20 6G 프로토콜 및 코어/보안 Phase 2 추적 설정',
    detail:
      'Draft 문서(TR 29.832, TR 33.852) 및 Rel-20 Active 항목 변경 감시 등록.',
  },
];
