export type StandardsBody = '3GPP' | 'ITU-R' | 'ITU-T';

export type SpecCategory =
  | 'ai-ran-tr'
  | 'service-5gc-tr'
  | 'normative-ts'
  | 'six-g'
  | 'ran'
  | 'nwdaf-baseline'
  | 'itu-r'
  | 'itu-t';

export type StratumLayer =
  | 'itu-r-vision'
  | 'itu-t-ml'
  | '3gpp-core-service'
  | '3gpp-ai-ran'
  | '3gpp-6g'
  | '3gpp-ran'
  | 'nwdaf-security';

export type SpecStatus =
  | 'Published'
  | 'Active'
  | 'Approved'
  | 'Draft'
  | 'Withdrawn'
  | 'In Force'
  | 'Under Study'
  | 'Study Report'
  | 'Superseded'
  | 'Unknown'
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
  origin?: string;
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
  userNotes: { timestamp: string; content: string; origin?: string }[];
  completed?: boolean;
  updatedAt: string;
  origin?: 'official-publication' | 'editorial-seed' | 'legacy-document';
  edition?: Revision | null;
  stale?: boolean;
  processingStatus?: string | null;
  coverage?: Coverage | null;
  publication?: Publication | null;
  incomingRelationships?: Relationship[];
  editorialRelationships?: {
    origin?: string;
    upstream: string[];
    downstream: string[];
    related: string[];
    note: string;
  };
  editorialDocument?: SpecDocument;
}

export interface Revision {
  revisionId: string;
  documentId: string;
  code: string;
  version: string;
  releaseKey: string;
  officialStatus: string;
  sourceUrl: string;
  finalUrl: string;
  originalUrl: string;
  filename: string;
  format: string;
  language: string;
  sha256: string;
  retrievedAt: string;
  ranLayers?: string[];
}

export interface Edition {
  revision: Revision;
  currentOfficialStatus: string;
  baselineRevisionId: string | null;
  publishedAt: string;
}

export type OriginalLocation = {
  sourceStart: number;
  sourceEnd: number;
} & ({ kind: 'pdf'; page: number; item: number } | { kind: 'docx'; part: string; paragraph: number });

export interface Evidence {
  documentId: string;
  revisionId: string;
  sectionId: string;
  quote: string;
  location: { start: number; end: number; anchors: OriginalLocation[] };
}

export type RelationshipType = 'explicit-citation' | 'functional-dependency' | 'complements' | 'revises-replaces';

interface RelationshipLink {
  type: RelationshipType;
  inferred: boolean;
  description: string | null;
  sourceDocumentId: string;
  targetDocumentId: string;
  sourceRevisionId: string;
  targetRevisionId: string;
}

export interface Relationship extends RelationshipLink {
  sourceEvidence: Evidence;
  targetEvidence: Evidence | null;
}

export interface GraphRelationship extends RelationshipLink {
  sourceSectionId: string;
  sourceRange: { start: number; end: number };
  targetSectionId: string | null;
  targetRange: { start: number; end: number } | null;
}

export interface Coverage {
  totalSections: number;
  processedSections: number;
  scopeExcludedSections?: number;
  relationshipRequestBudgetExhausted?: boolean;
  relationshipBatchesOverBudget?: number;
  relationshipSourceSectionsExcluded?: number;
  relationshipTargetSectionsExcluded?: number;
  omitted: Record<string, number>;
}

export interface Publication extends Edition {
  sections: { id: string; number: string | null; title: string; text: string }[];
  analysis: {
    concepts: { name: string; summary: string; evidence: Evidence }[];
    requirements: { classification: string; normative: boolean; summary: string; evidence: Evidence }[];
    relationships: Relationship[];
    unresolvedReferences: { documentId: string; code: string; evidence: Evidence }[];
    coverage: Coverage;
  };
  diff: Record<'added' | 'removed' | 'modified', { sectionId: string }[]> | null;
}

export interface WikiSummaryResponse {
  snapshotDate: string;
  lastAgentSync: string;
  watcherIntervalSec: number;
  totalSpecs: number;
  specs: SpecDocument[];
  logs: AgentLogEntry[];
  indexMarkdown: string;
  relationships: GraphRelationship[];
  operations: {
    phase2Enabled: boolean;
    lastRun: { startedAt: string } | null;
    projection: { generation: number };
  };
}
