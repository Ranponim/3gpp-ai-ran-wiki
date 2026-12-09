import type { SpecCategory, StratumLayer } from '../types/spec';

export const CATEGORY_META: { id: 'all' | SpecCategory; label: string }[] = [
  { id: 'all', label: '전체 문서' },
  { id: 'six-g', label: '3GPP 6G' },
  { id: 'ran', label: 'RAN 프로토콜' },
  { id: 'ai-ran-tr', label: 'AI-RAN TR' },
  { id: 'service-5gc-tr', label: 'Service · 5GC TR' },
  { id: 'normative-ts', label: '규범 TS' },
  { id: 'nwdaf-baseline', label: 'NWDAF 기반' },
  { id: 'itu-r', label: 'ITU-R' },
  { id: 'itu-t', label: 'ITU-T' },
];

export const STRATUM_META: { id: StratumLayer; label: string; y: number; color: string }[] = [
  { id: 'itu-r-vision', label: 'ITU-R Vision & IMT-2030', y: 4.2, color: '#ffb960' },
  { id: 'itu-t-ml', label: 'ITU-T ML Framework', y: 2.1, color: '#d7a96f' },
  { id: '3gpp-core-service', label: '3GPP Core & Service Layer', y: 0, color: '#8baef5' },
  { id: '3gpp-6g', label: '3GPP 6G', y: -1.05, color: '#b4a5ff' },
  { id: '3gpp-ai-ran', label: '3GPP AI-RAN & Air Interface', y: -2.1, color: '#5b8def' },
  { id: '3gpp-ran', label: '3GPP RAN Protocols', y: -3.15, color: '#7bdcca' },
  { id: 'nwdaf-security', label: 'NWDAF, OAM & Security', y: -4.2, color: '#6ea8a9' },
];
