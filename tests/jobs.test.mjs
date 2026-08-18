import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.JOB_AGENT_PRO_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'jap-jobs-'));

const { addJobs, loadJobs, normalizeUrl, detectAts, staleJobs, markJob } = await import('../src/core/jobs.mjs');

test('url normalization strips tracking params and case', () => {
  const a = normalizeUrl('https://Boards.Greenhouse.io/acme/jobs/123?utm_source=x&gh_src=abc#top');
  const b = normalizeUrl('https://boards.greenhouse.io/acme/jobs/123');
  assert.equal(a, b);
});

test('ATS detection', () => {
  assert.equal(detectAts('https://boards.greenhouse.io/acme/jobs/1'), 'greenhouse');
  assert.equal(detectAts('https://jobs.lever.co/acme/uuid'), 'lever');
  assert.equal(detectAts('https://acme.wd5.myworkdayjobs.com/en-US/careers/job/x'), 'workday');
  assert.equal(detectAts('https://jobs.ashbyhq.com/acme/uuid'), 'ashby');
  assert.equal(detectAts('https://acme.com/careers/1'), 'direct');
});

test('dedupe on add', () => {
  const j = { title: 'Engineer', company: 'Acme', url: 'https://boards.greenhouse.io/acme/jobs/9?utm_source=x' };
  const first = addJobs([j]);
  assert.equal(first.added.length, 1);
  const second = addJobs([{ ...j, url: 'https://boards.greenhouse.io/acme/jobs/9' }]);
  assert.equal(second.added.length, 0);
  assert.equal(second.duplicates.length, 1);
  assert.equal(loadJobs().length, 1);
});

test('stale detection and marking', () => {
  const { added } = addJobs([{ title: 'Old role', company: 'X', postedAt: '2026-06-01' }]);
  const stale = staleJobs(loadJobs(), { maxAgeDays: 30, now: new Date('2026-08-18') });
  assert.ok(stale.some((s) => s.id === added[0].id));
  markJob(added[0].id.slice(0, 6), 'closed');
  assert.equal(loadJobs().find((j) => j.id === added[0].id).status, 'closed');
});
