import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreJob, tokenizeSkills, inferSeniority, canonicalSkill } from '../src/core/scoring.mjs';

const profile = {
  identity: { fullName: 'Test User' },
  eligibility: { workAuthorization: ['UK'], needsSponsorship: true, willingToRelocate: false, remotePreference: 'remote' },
  targeting: {
    titles: ['Frontend Engineer'], seniority: ['mid', 'senior'],
    skills: ['react', 'typescript', 'node', 'graphql'],
    minSalary: 60000, salaryCurrency: 'GBP', locations: ['London'], dealBreakers: ['unpaid trial'],
  },
  evidence: { highlights: [] },
};

test('canonical skill synonyms', () => {
  assert.equal(canonicalSkill('TS'), 'typescript');
  assert.equal(canonicalSkill('nodejs'), 'node');
});

test('tokenizeSkills finds synonyms in text', () => {
  const s = tokenizeSkills('We use React.js, TS and k8s daily');
  assert.ok(s.has('react'));
  assert.ok(s.has('typescript'));
  assert.ok(s.has('kubernetes'));
});

test('strong match scores high', () => {
  const job = {
    title: 'Senior Frontend Engineer', company: 'Acme',
    location: 'Remote (UK)', workMode: 'remote',
    salaryMin: 70000, salaryMax: 85000, currency: 'GBP',
    description: 'Experience with React and TypeScript required.\nKnowledge of Node and GraphQL.\nVisa sponsorship available.',
  };
  const r = scoreJob(job, profile);
  assert.equal(r.gates.length, 0);
  assert.ok(r.score >= 75, `expected >=75, got ${r.score}`);
  assert.equal(r.verdict, 'strong');
  assert.ok(r.matchedSkills.includes('react'));
});

test('no-sponsorship posting is gated to ineligible', () => {
  const job = {
    title: 'Senior Frontend Engineer', company: 'Acme', workMode: 'remote',
    description: 'React role. We are unable to sponsor visas.',
  };
  const r = scoreJob(job, profile);
  assert.equal(r.verdict, 'ineligible');
  assert.equal(r.score, 0);
});

test('deal-breaker gates the job', () => {
  const job = { title: 'Frontend Engineer', company: 'X', workMode: 'remote', description: 'Includes an unpaid trial week. React.' };
  const r = scoreJob(job, profile);
  assert.equal(r.verdict, 'ineligible');
  assert.ok(r.gates.some((g) => g.includes('deal-breaker')));
});

test('onsite vs remote-only preference gates', () => {
  const job = { title: 'Frontend Engineer', company: 'X', workMode: 'onsite', description: 'React and TypeScript.' };
  const r = scoreJob(job, profile);
  assert.equal(r.verdict, 'ineligible');
});

test('gap analysis surfaces unevidenced requirements', () => {
  const job = {
    title: 'Frontend Engineer', company: 'X', workMode: 'remote',
    description: 'Experience with React required.\n5+ years experience with Rust required.',
  };
  const r = scoreJob(job, profile);
  assert.ok(r.gaps.some((g) => g.toLowerCase().includes('rust')));
  assert.ok(!r.gaps.some((g) => g.includes('React') && !g.includes('Rust')));
});

test('seniority inference from title', () => {
  assert.equal(inferSeniority({ title: 'Staff Engineer' }), 'staff');
  assert.equal(inferSeniority({ title: 'Junior Developer' }), 'junior');
  assert.equal(inferSeniority({ title: 'Software Engineer', description: 'senior team' }), 'senior');
});

test('mismatched far seniority scores zero on that dimension', () => {
  const job = { title: 'Engineering Director', company: 'X', workMode: 'remote', description: 'React' };
  const r = scoreJob(job, profile);
  assert.equal(r.breakdown.seniority, 0);
});
