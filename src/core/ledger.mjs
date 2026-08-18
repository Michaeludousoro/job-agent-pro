import fs from 'node:fs';
import crypto from 'node:crypto';
import { filePath, FILES } from './paths.mjs';

/**
 * Append-only event ledger + derived pipeline.
 *
 * Every fact about an application is an immutable event; current pipeline state
 * is a pure fold over the events. This gives audit history for free and makes
 * the retrospective analytics trustworthy.
 */

export const STAGES = [
  'qualified',    // scored + human said "worth applying"
  'tailored',     // résumé summary / answers prepared for this role
  'applied',      // submission confirmed by the human or a confirmation page
  'screening',    // recruiter call / async screen
  'interview',    // any interview loop stage
  'offer',
  'closed',       // terminal; closeReason: accepted | rejected | withdrawn | ghosted | expired
];

const EVENT_TYPES = new Set([
  'stage',        // { jobId, stage, closeReason?, note? }
  'note',         // { jobId, note }
  'followup',     // { jobId, dueAt, note }  — reminder to chase
  'feedback',     // { jobId, note }         — interview/rejection feedback
]);

export function appendEvent(event, { now = new Date() } = {}) {
  if (!EVENT_TYPES.has(event.type)) throw new Error(`Unknown event type: ${event.type}`);
  if (!event.jobId) throw new Error('event.jobId is required');
  if (event.type === 'stage' && !STAGES.includes(event.stage)) {
    throw new Error(`Unknown stage "${event.stage}" (use: ${STAGES.join(', ')})`);
  }
  const record = { id: crypto.randomUUID(), at: now.toISOString(), ...event };
  fs.appendFileSync(filePath(FILES.ledger), JSON.stringify(record) + '\n', { mode: 0o600 });
  return record;
}

export function loadEvents() {
  const p = filePath(FILES.ledger);
  if (!fs.existsSync(p)) return [];
  return fs.readFileSync(p, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

/** Fold events into current per-job pipeline state. */
export function pipeline(events = loadEvents()) {
  const byJob = new Map();
  for (const e of events) {
    let s = byJob.get(e.jobId);
    if (!s) {
      s = { jobId: e.jobId, stage: null, closeReason: null, notes: [], followups: [], feedback: [], history: [] };
      byJob.set(e.jobId, s);
    }
    if (e.type === 'stage') {
      s.stage = e.stage;
      s.closeReason = e.stage === 'closed' ? (e.closeReason ?? 'unspecified') : null;
      s.history.push({ at: e.at, stage: e.stage, closeReason: e.closeReason ?? null, note: e.note ?? null });
    } else if (e.type === 'note') s.notes.push({ at: e.at, note: e.note });
    else if (e.type === 'followup') s.followups.push({ at: e.at, dueAt: e.dueAt, note: e.note ?? null });
    else if (e.type === 'feedback') s.feedback.push({ at: e.at, note: e.note });
  }
  return byJob;
}

/** Follow-ups due now: latest followup per job, not superseded by later stage movement. */
export function dueFollowups({ now = new Date(), events = loadEvents() } = {}) {
  const due = [];
  for (const s of pipeline(events).values()) {
    if (s.stage === 'closed') continue;
    for (const f of s.followups) {
      const lastMove = s.history.at(-1);
      const superseded = lastMove && Date.parse(lastMove.at) > Date.parse(f.at);
      if (!superseded && Date.parse(f.dueAt) <= now.getTime()) due.push({ jobId: s.jobId, ...f });
    }
  }
  return due;
}

/** Jobs applied with no response for `days` → candidates for a nudge or ghosted-close. */
export function staleApplications({ days = 14, now = new Date(), events = loadEvents() } = {}) {
  const out = [];
  for (const s of pipeline(events).values()) {
    if (s.stage !== 'applied') continue;
    const appliedAt = s.history.findLast((h) => h.stage === 'applied')?.at;
    if (appliedAt && now.getTime() - Date.parse(appliedAt) > days * 86400_000) {
      out.push({ jobId: s.jobId, appliedAt, daysSilent: Math.floor((now.getTime() - Date.parse(appliedAt)) / 86400_000) });
    }
  }
  return out;
}
