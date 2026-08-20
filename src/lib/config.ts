/**
 * The quarter every price query is anchored to. The seed script writes
 * observations for the four quarters ending here; keeping the value in one
 * place means the app and the loader can never drift apart.
 */
export const CURRENT_QUARTER = '2026-Q3';
export const QUARTERS = ['2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3'] as const;
