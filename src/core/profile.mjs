import fs from 'node:fs';
import { filePath, FILES } from './paths.mjs';

/**
 * Candidate profile — the single source of truth the agent may draw on.
 * Everything the agent writes into an application must trace back to a field here
 * (or to the résumé file it points at). Nothing else is ever invented.
 */
export const EMPTY_PROFILE = {
  version: 1,
  identity: {
    fullName: '',
    email: '',
    phone: '',
    location: '',        // e.g. "London, UK"
    links: {},           // { linkedin, github, portfolio, ... }
  },
  eligibility: {
    workAuthorization: [],   // e.g. ["UK", "EU"] — regions with right to work
    needsSponsorship: null,  // true | false | null (unknown)
    willingToRelocate: false,
    remotePreference: 'any', // 'remote' | 'hybrid' | 'onsite' | 'any'
  },
  targeting: {
    titles: [],           // desired titles, e.g. ["Frontend Engineer", "Full-Stack Engineer"]
    seniority: [],        // e.g. ["mid", "senior"]
    skills: [],           // canonical skills, e.g. ["react", "typescript", "node"]
    industries: [],       // optional
    minSalary: null,      // number, annual, in salaryCurrency
    salaryCurrency: 'GBP',
    locations: [],        // acceptable job locations, e.g. ["London", "Remote (UK)"]
    dealBreakers: [],     // free text, e.g. ["100% onsite", "unpaid trial project"]
  },
  evidence: {
    resumePath: '',       // canonical résumé file — the only document uploaded
    yearsExperience: null,
    highlights: [],       // verified, quantified achievements the agent may cite verbatim
  },
  answers: {
    // Pre-approved answers to common screener questions, keyed by intent.
    // e.g. { "why-company": "...", "notice-period": "1 month", "salary-expectation": "..." }
  },
};

const SENIORITY_ORDER = ['intern', 'junior', 'mid', 'senior', 'staff', 'principal', 'director'];

export function loadProfile() {
  const p = filePath(FILES.profile);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function saveProfile(profile) {
  const errors = validateProfile(profile);
  if (errors.length) {
    const err = new Error(`Invalid profile: ${errors.join('; ')}`);
    err.errors = errors;
    throw err;
  }
  fs.writeFileSync(filePath(FILES.profile), JSON.stringify(profile, null, 2) + '\n', { mode: 0o600 });
  return profile;
}

export function validateProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') return ['profile must be an object'];
  if (!profile.identity?.fullName) errors.push('identity.fullName is required');
  if (!profile.targeting?.titles?.length) errors.push('targeting.titles needs at least one title');
  if (!profile.targeting?.skills?.length) errors.push('targeting.skills needs at least one skill');
  for (const s of profile.targeting?.seniority ?? []) {
    if (!SENIORITY_ORDER.includes(s)) errors.push(`unknown seniority "${s}" (use one of ${SENIORITY_ORDER.join(', ')})`);
  }
  if (profile.evidence?.resumePath && !fs.existsSync(profile.evidence.resumePath)) {
    errors.push(`evidence.resumePath does not exist: ${profile.evidence.resumePath}`);
  }
  return errors;
}

export { SENIORITY_ORDER };
