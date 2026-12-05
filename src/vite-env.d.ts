/// <reference types="vite/client" />

declare module '*specs-catalog.mjs' {
  export const SNAPSHOT_DATE: string;
  export const ALL_SPECS: unknown[];
  export const CATEGORY_META: { id: string; label: string; count: number }[];
  export const STRATUM_META: { id: string; label: string; y: number; color: string }[];
}
