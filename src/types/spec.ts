export type StandardsBody = '3GPP' | 'ITU-R' | 'ITU-T';

export type SpecCategory =
  | 'ai-ran-tr'
  | 'service-5gc-tr'
  | 'normative-ts'
  | 'nwdaf-baseline'
  | 'itu-r'
  | 'itu-t';

export type StratumLayer =
  | 'itu-r-vision'
  | 'itu-t-ml'
  | '3gpp-core-service'
  | '3gpp-ai-ran'
  | 'nwdaf-security';

export type SpecStatus =
  | 'Published'
  | 'Active'
  | 'Draft'
  | 'Withdrawn'
  | 'In Force'
  | 'Ingested';

export type PriorityLevel = 'P1' | 'P2' | 'P3';

export interface SpecClause {
  section: string;
  title: string;
  summary: string;
  highlight?: string;
}

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  specId: string;
  action: 'seed' | 'ingest' | 'correlate' | 'note' | 'official-sync';
  title: string;
  detail: string;
}

export interface SpecDocument {
  id: string;
  code: string;
  shortTitle: string;
  officialTitle: string;
  body: StandardsBody;
  docType: 'TR' | 'TS' | 'Recommendation' | 'Report' | 'Custom';
  category: SpecCategory;
  subCategory: string;
  stratum: StratumLayer;
  release: string;
  workingGroup: string;
  status: SpecStatus;
  priority: PriorityLevel;
  readingOrder?: number;
  summary: string;
  whyItMatters: string;
  keyPillars: { title: string; detail: string }[];
  clauses: SpecClause[];
  keyTakeaways: string[];
  upstream: string[];
  downstream: string[];
  related: string[];
  correlationNote: string;
  portalUrl: string;
  archiveUrl?: string;
  rawOutline: string[];
  rawExcerpt: string;
  rawFilePath?: string;
  rawFileContent?: string;
  wikiMarkdown?: string;
  userNotes: { timestamp: string; content: string }[];
  completed?: boolean;
  updatedAt: string;
}

export interface WikiSummaryResponse {
  snapshotDate: string;
  lastAgentSync: string;
  watcherIntervalSec: number;
  totalSpecs: number;
  specs: SpecDocument[];
  logs: AgentLogEntry[];
  indexMarkdown: string;
  dropFilesCount: number;
  backendConnected: boolean;
}
