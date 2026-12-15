// The frozen snapshot of the legacy lists (the ratchet, rules s. 13): legacy only shrinks. A project that lists legacy
// files in checks/trace/legacy.mjs copies the same lists here on that day, with the count of unlabelled labels per
// check file. A new project keeps all three empty.

/** Specs that were legacy on the day the trace started. */
export const FROZEN_SPECS = [];
/** Legacy check files and their count of labels without an ID on that day: { 'checks/x.test.mjs': 3 }. */
export const FROZEN_UNLABELLED = {};
/** NF rows that said "Test: not traced yet" on that day. */
export const FROZEN_NOT_TRACED = [];
