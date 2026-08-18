import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.JOB_AGENT_PRO_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'jap-ledger-'));

const { appendEvent, loadEvents, pipeline, dueFollowups, staleApplications } = await import('../src/core/ledger.mjs');

test('append + fold to pipeline', () => {
  appendEvent({ type: 'stage', jobId: 'a1', stage: 'qualified' });
  appendEvent({ type: 'stage', jobId: 'a1', stage: 'tailored' });
  appendEvent({ type: 'stage', jobId: 'a1', stage: 'applied' });
  appendEvent({ type: 'note', jobId: 'a1', note: 'referred by Sam' });
  const p = pipeline(loadEvents());
  const s = p.get('a1');
  assert.equal(s.stage, 'applied');
  assert.equal(s.history.length, 3);
  assert.equal(s.notes[0].note, 'referred by Sam');
});

test('closed stage carries reason', () => {
  appendEvent({ type: 'stage', jobId: 'a2', stage: 'applied' });
  appendEvent({ type: 'stage', jobId: 'a2', stage: 'closed', closeReason: 'rejected' });
  const s = pipeline(loadEvents()).get('a2');
  assert.equal(s.stage, 'closed');
  assert.equal(s.closeReason, 'rejected');
});

test('invalid stage rejected', () => {
  assert.throws(() => appendEvent({ type: 'stage', jobId: 'x', stage: 'nope' }));
});

test('due followups exclude closed jobs and future dates', () => {
  const past = new Date(Date.now() - 86400_000).toISOString();
  const future = new Date(Date.now() + 7 * 86400_000).toISOString();
  appendEvent({ type: 'stage', jobId: 'f1', stage: 'applied' });
  appendEvent({ type: 'followup', jobId: 'f1', dueAt: past });
  appendEvent({ type: 'followup', jobId: 'f1', dueAt: future });
  appendEvent({ type: 'stage', jobId: 'f2', stage: 'applied' });
  appendEvent({ type: 'followup', jobId: 'f2', dueAt: past });
  appendEvent({ type: 'stage', jobId: 'f2', stage: 'closed', closeReason: 'withdrawn' });
  const due = dueFollowups();
  assert.ok(due.some((d) => d.jobId === 'f1'));
  assert.ok(!due.some((d) => d.jobId === 'f2'));
  assert.equal(due.filter((d) => d.jobId === 'f1').length, 1);
});

test('stale applications detected after N silent days', () => {
  const old = new Date(Date.now() - 20 * 86400_000);
  appendEvent({ type: 'stage', jobId: 's1', stage: 'applied' }, { now: old });
  const stale = staleApplications({ days: 14 });
  const hit = stale.find((s) => s.jobId === 's1');
  assert.ok(hit);
  assert.ok(hit.daysSilent >= 19);
});
