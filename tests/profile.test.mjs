import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.JOB_AGENT_PRO_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'jap-profile-'));

const { EMPTY_PROFILE, saveProfile, loadProfile, validateProfile } = await import('../src/core/profile.mjs');

test('empty profile fails validation with useful messages', () => {
  const errors = validateProfile(structuredClone(EMPTY_PROFILE));
  assert.ok(errors.some((e) => e.includes('fullName')));
  assert.ok(errors.some((e) => e.includes('titles')));
});

test('valid profile round-trips', () => {
  const p = structuredClone(EMPTY_PROFILE);
  p.identity.fullName = 'Ada Example';
  p.targeting.titles = ['Engineer'];
  p.targeting.skills = ['react'];
  p.targeting.seniority = ['senior'];
  saveProfile(p);
  assert.equal(loadProfile().identity.fullName, 'Ada Example');
});

test('bad seniority and missing resume path rejected', () => {
  const p = structuredClone(EMPTY_PROFILE);
  p.identity.fullName = 'A';
  p.targeting.titles = ['x'];
  p.targeting.skills = ['y'];
  p.targeting.seniority = ['wizard'];
  p.evidence.resumePath = '/definitely/not/here.pdf';
  const errors = validateProfile(p);
  assert.ok(errors.some((e) => e.includes('wizard')));
  assert.ok(errors.some((e) => e.includes('resumePath')));
  assert.throws(() => saveProfile(p));
});
