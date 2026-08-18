import { SENIORITY_ORDER } from './profile.mjs';

/**
 * Evidence-based job↔profile matching.
 *
 * Produces a 0–100 score with a full per-dimension breakdown, a gap analysis
 * (requirements in the posting the profile can't evidence), and hard-gate
 * verdicts (eligibility failures zero the score rather than merely lowering it).
 */

const SKILL_SYNONYMS = {
  js: 'javascript', ts: 'typescript', 'node.js': 'node', nodejs: 'node',
  reactjs: 'react', 'react.js': 'react', 'vue.js': 'vue', vuejs: 'vue',
  postgres: 'postgresql', k8s: 'kubernetes', gcloud: 'gcp',
  'golang': 'go', 'c sharp': 'csharp', 'c#': 'csharp', '.net': 'dotnet',
  'ci/cd': 'cicd', 'ml': 'machine learning', 'ai': 'machine learning',
};

const SENIORITY_HINTS = [
  [/\b(intern|internship)\b/i, 'intern'],
  [/\b(junior|graduate|entry[- ]level|early[- ]career)\b/i, 'junior'],
  [/\b(staff)\b/i, 'staff'],
  [/\b(principal)\b/i, 'principal'],
  [/\b(director|head of)\b/i, 'director'],
  [/\b(senior|sr\.?)\b/i, 'senior'],
  [/\b(mid[- ]level|intermediate)\b/i, 'mid'],
];

export function canonicalSkill(s) {
  const t = s.toLowerCase().trim();
  return SKILL_SYNONYMS[t] ?? t;
}

export function tokenizeSkills(text) {
  if (!text) return new Set();
  const found = new Set();
  const lower = ` ${text.toLowerCase()} `;
  // match known multiword synonyms first
  for (const [alias, canon] of Object.entries(SKILL_SYNONYMS)) {
    if (lower.includes(` ${alias} `) || lower.includes(`${alias},`) || lower.includes(`(${alias})`)) {
      found.add(canon);
    }
  }
  for (let tok of lower.split(/[^a-z0-9.#+/-]+/)) {
    tok = tok.replace(/\.+$/, ''); // strip sentence punctuation ("Node." → "node", ".net" untouched)
    if (tok.length >= 2) found.add(canonicalSkill(tok));
  }
  return found;
}

export function inferSeniority(job) {
  if (job.seniority && SENIORITY_ORDER.includes(job.seniority)) return job.seniority;
  const text = `${job.title ?? ''} ${job.description ?? ''}`;
  for (const [re, level] of SENIORITY_HINTS) {
    if (re.test(job.title ?? '')) return level;
  }
  for (const [re, level] of SENIORITY_HINTS) {
    if (re.test(text)) return level;
  }
  return null;
}

const WEIGHTS = { skills: 35, title: 20, seniority: 15, location: 15, salary: 15 };

/**
 * Score a job against a profile.
 * Returns { score, verdict, gates, breakdown, matchedSkills, gaps }.
 * verdict: 'strong' (>=75) | 'good' (>=55) | 'weak' (>=35) | 'poor' | 'ineligible'
 */
export function scoreJob(job, profile) {
  const gates = hardGates(job, profile);
  const breakdown = {};

  // --- skills (35) ---
  const profileSkills = new Set((profile.targeting?.skills ?? []).map(canonicalSkill));
  const jobSkills = tokenizeSkills(`${job.title ?? ''} ${job.description ?? ''}`);
  const required = extractRequirements(job.description ?? '');
  const matchedSkills = [...profileSkills].filter((s) => jobSkills.has(s));
  const skillRatio = profileSkills.size ? matchedSkills.length / Math.min(profileSkills.size, 8) : 0;
  breakdown.skills = Math.round(WEIGHTS.skills * Math.min(1, skillRatio));

  // gap analysis: required lines that mention no profile skill
  const gaps = required.filter((line) => {
    const lineSkills = tokenizeSkills(line);
    return ![...profileSkills].some((s) => lineSkills.has(s));
  });

  // --- title (20) ---
  const titles = (profile.targeting?.titles ?? []).map((t) => t.toLowerCase());
  const jt = (job.title ?? '').toLowerCase();
  const titleScore = titles.some((t) => jt.includes(t) || t.includes(jt)) ? 1
    : titles.some((t) => overlapWords(t, jt) >= 1) ? 0.5 : 0;
  breakdown.title = Math.round(WEIGHTS.title * titleScore);

  // --- seniority (15) ---
  const jobLevel = inferSeniority(job);
  const wanted = profile.targeting?.seniority ?? [];
  let senScore = 0.5; // unknown → neutral
  if (jobLevel && wanted.length) {
    if (wanted.includes(jobLevel)) senScore = 1;
    else {
      const dist = Math.min(...wanted.map((w) =>
        Math.abs(SENIORITY_ORDER.indexOf(w) - SENIORITY_ORDER.indexOf(jobLevel))));
      senScore = dist === 1 ? 0.5 : 0;
    }
  }
  breakdown.seniority = Math.round(WEIGHTS.seniority * senScore);

  // --- location / work mode (15) ---
  breakdown.location = Math.round(WEIGHTS.location * locationScore(job, profile));

  // --- salary (15) ---
  breakdown.salary = Math.round(WEIGHTS.salary * salaryScore(job, profile));

  let score = Object.values(breakdown).reduce((a, b) => a + b, 0);
  let verdict;
  if (gates.length) { score = 0; verdict = 'ineligible'; }
  else verdict = score >= 75 ? 'strong' : score >= 55 ? 'good' : score >= 35 ? 'weak' : 'poor';

  return { score, verdict, gates, breakdown, matchedSkills, gaps };
}

function hardGates(job, profile) {
  const gates = [];
  const text = `${job.description ?? ''}`.toLowerCase();
  const auth = profile.eligibility?.workAuthorization ?? [];
  if (profile.eligibility?.needsSponsorship === true &&
      /(no sponsorship|unable to sponsor|cannot sponsor|not able to sponsor|without sponsorship)/.test(text)) {
    gates.push('posting excludes sponsorship and profile needs it');
  }
  if (job.workMode === 'onsite' && profile.eligibility?.remotePreference === 'remote' &&
      !profile.eligibility?.willingToRelocate) {
    gates.push('onsite role conflicts with remote-only preference');
  }
  if (auth.length && job.location) {
    // only gate when the posting names a region and profile clearly lacks it
    const loc = job.location.toLowerCase();
    const REGION_HINTS = { us: ['united states', 'usa', ', us', 'u.s.'], uk: ['united kingdom', 'london', ', uk'], eu: ['germany', 'france', 'netherlands', 'berlin', 'amsterdam', 'paris'] };
    for (const [region, hints] of Object.entries(REGION_HINTS)) {
      const namesRegion = hints.some((h) => loc.includes(h));
      const hasAuth = auth.map((a) => a.toLowerCase()).includes(region);
      const isRemoteAnywhere = /remote/.test(loc) && !hints.some((h) => loc.includes(h));
      if (namesRegion && !hasAuth && !isRemoteAnywhere && job.workMode !== 'remote') {
        gates.push(`no stated work authorization for ${region.toUpperCase()} role`);
        break;
      }
    }
  }
  for (const db of profile.targeting?.dealBreakers ?? []) {
    if (db && text.includes(db.toLowerCase())) gates.push(`deal-breaker matched: "${db}"`);
  }
  return gates;
}

function locationScore(job, profile) {
  const pref = profile.eligibility?.remotePreference ?? 'any';
  const mode = job.workMode ?? inferWorkMode(job);
  if (pref === 'any' || !mode) return 0.75;
  if (mode === pref) return 1;
  if (mode === 'remote') return 1; // remote satisfies everyone
  if (mode === 'hybrid' && pref !== 'onsite') {
    const locs = (profile.targeting?.locations ?? []).map((l) => l.toLowerCase());
    const jl = (job.location ?? '').toLowerCase();
    return locs.some((l) => jl.includes(l.split(' ')[0])) ? 0.75 : 0.25;
  }
  return profile.eligibility?.willingToRelocate ? 0.5 : 0;
}

function inferWorkMode(job) {
  const text = `${job.title ?? ''} ${job.location ?? ''} ${job.description ?? ''}`.toLowerCase();
  if (/\bremote\b/.test(text) && !/\bhybrid\b/.test(text)) return 'remote';
  if (/\bhybrid\b/.test(text)) return 'hybrid';
  if (/\b(on-?site|in[- ]office|office[- ]based)\b/.test(text)) return 'onsite';
  return null;
}

function salaryScore(job, profile) {
  const min = profile.targeting?.minSalary;
  if (!min) return 0.75;                       // no requirement → mostly neutral
  const jobMax = job.salaryMax ?? job.salaryMin;
  if (!jobMax) return 0.5;                     // undisclosed → uncertain
  if (job.currency && profile.targeting?.salaryCurrency &&
      job.currency !== profile.targeting.salaryCurrency) return 0.5; // can't compare
  if (jobMax >= min * 1.1) return 1;
  if (jobMax >= min) return 0.75;
  if (jobMax >= min * 0.9) return 0.25;
  return 0;
}

function extractRequirements(description) {
  return description
    .split(/\n+/)
    .map((l) => l.replace(/^[\s•\-*·]+/, '').trim())
    .filter((l) => l.length > 8 && l.length < 220)
    .filter((l) => /(experience (with|in|of)|proficien|familiar|knowledge of|must have|required|expertise|strong .* skills|\d\+? ?years)/i.test(l));
}

function overlapWords(a, b) {
  const STOP = new Set(['engineer', 'developer', 'the', 'and', 'of', 'a']);
  const wa = new Set(a.split(/\W+/).filter((w) => w && !STOP.has(w)));
  return b.split(/\W+/).filter((w) => wa.has(w)).length;
}
