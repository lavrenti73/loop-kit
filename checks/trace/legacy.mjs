// The legacy lists of the trace (vv-method s. 7, rules s. 13). A file here was written before the project adopted the
// trace method: the gates report its findings and do not fail on them. Every other file is traced work, and a finding
// in it fails `npm run check`.
//
// A new project starts with empty lists and keeps them empty. A project that adopts the loop late lists its existing
// specs and check files here once, then only removes entries (the ratchet of checks/trace/gates.mjs and frozen.mjs).

/** Specifications in docs/specs/ without a Requirements table yet. */
export const LEGACY_SPECS = [];

/** Check files with labels that do not start with an ID yet. */
export const LEGACY_CHECKS = [];

/** Decision records whose needs are reported, not gated. */
export const LEGACY_RECORDS = [];

/** The three lists as sets, the shape checks/trace/gates.mjs reads. */
export const legacy = () => ({ specs: new Set(LEGACY_SPECS), checks: new Set(LEGACY_CHECKS), records: new Set(LEGACY_RECORDS) });
