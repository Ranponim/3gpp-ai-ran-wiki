import { aiRanAndTsAndNwdafSpecs } from './catalog-ai-ran.mjs';
import { coreServiceTrSpecs } from './catalog-core-service.mjs';
import { ituSpecs } from './catalog-itu.mjs';

export const SNAPSHOT_DATE = '2026-09-28';

export const ALL_SPECS = [
  ...aiRanAndTsAndNwdafSpecs,
  ...coreServiceTrSpecs,
  ...ituSpecs,
];

export const CATEGORY_META = [
  { id: 'all', label: '전체 문서', count: ALL_SPECS.length },
  {
    id: 'ai-ran-tr',
    label: 'AI-RAN TR',
    count: ALL_SPECS.filter((s) => s.category === 'ai-ran-tr').length,
  },
  {
    id: 'service-5gc-tr',
    label: 'Service · 5GC TR',
    count: ALL_SPECS.filter((s) => s.category === 'service-5gc-tr').length,
  },
  {
    id: 'normative-ts',
    label: '규범 TS',
    count: ALL_SPECS.filter((s) => s.category === 'normative-ts').length,
  },
  {
    id: 'nwdaf-baseline',
    label: 'NWDAF 기반',
    count: ALL_SPECS.filter((s) => s.category === 'nwdaf-baseline').length,
  },
  {
    id: 'itu-r',
    label: 'ITU-R',
    count: ALL_SPECS.filter((s) => s.category === 'itu-r').length,
  },
  {
    id: 'itu-t',
    label: 'ITU-T',
    count: ALL_SPECS.filter((s) => s.category === 'itu-t').length,
  },
];

export const STRATUM_META = [
  { id: 'itu-r-vision', label: 'ITU-R Vision & IMT-2030', y: 4.2, color: '#ffb960' },
  { id: 'itu-t-ml', label: 'ITU-T ML Framework', y: 2.1, color: '#d7a96f' },
  { id: '3gpp-core-service', label: '3GPP Core & Service Layer', y: 0.0, color: '#8baef5' },
  { id: '3gpp-ai-ran', label: '3GPP AI-RAN & Air Interface', y: -2.1, color: '#5b8def' },
  { id: 'nwdaf-security', label: 'NWDAF, OAM & Security', y: -4.2, color: '#6ea8a9' },
];
