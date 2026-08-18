import fs from 'node:fs';
import crypto from 'node:crypto';
import { filePath, FILES } from './paths.mjs';

/**
 * Job store: every discovered role, deduped, with freshness metadata.
 * Jobs are facts about the outside world; pipeline state lives in the ledger.
 */

export function loadJobs() {
  const p = filePath(FILES.jobs);
  if (!fs.existsSync(p)) return [];
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function saveJobs(jobs) {
  fs.writeFileSync(filePath(FILES.jobs), JSON.stringify(jobs, null, 2) + '\n', { mode: 0o600 });
}

/** Stable id from normalized URL if present, else company+title. */
export function jobId(job) {
  const key = job.url ? normalizeUrl(job.url) : `${norm(job.company)}::${norm(job.title)}`;
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 12);
}

export function normalizeUrl(url) {
  try {
    const u = new URL(url);
    u.hash = '';
    // Strip tracking params that make the same posting look new.
    const junk = [...u.searchParams.keys()].filter((k) =>
      /^(utm_|ref|gh_src|lever-|source$|src$)/i.test(k)
    );
    for (const k of junk) u.searchParams.delete(k);
    u.hostname = u.hostname.toLowerCase();
    return u.toString().replace(/\/$/, '');
  } catch {
    return url.trim().toLowerCase();
  }
}

function norm(s) {
  return (s ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Detect the ATS from a job URL so the skill can pick the right playbook. */
export function detectAts(url) {
  if (!url) return 'unknown';
  const h = (() => { try { return new URL(url).hostname.toLowerCase(); } catch { return url.toLowerCase(); } })();
  if (h.includes('greenhouse.io')) return 'greenhouse';
  if (h.includes('lever.co')) return 'lever';
  if (h.includes('myworkdayjobs.com') || h.includes('workday')) return 'workday';
  if (h.includes('ashbyhq.com')) return 'ashby';
  if (h.includes('smartrecruiters.com')) return 'smartrecruiters';
  if (h.includes('workable.com')) return 'workable';
  if (h.includes('bamboohr.com')) return 'bamboohr';
  if (h.includes('icims.com')) return 'icims';
  if (h.includes('linkedin.com')) return 'linkedin';
  return 'direct';
}

/**
 * Add jobs with dedupe. Returns { added, duplicates }.
 * Each job: { title, company, url?, location?, workMode?, seniority?, salaryMin?, salaryMax?,
 *             currency?, description?, source?, postedAt? }
 */
export function addJobs(newJobs, { now = new Date() } = {}) {
  const jobs = loadJobs();
  const existing = new Set(jobs.map((j) => j.id));
  const added = [];
  const duplicates = [];
  for (const raw of newJobs) {
    const job = { ...raw };
    job.id = jobId(job);
    if (existing.has(job.id)) {
      duplicates.push(job);
      continue;
    }
    job.ats = detectAts(job.url);
    job.discoveredAt = now.toISOString();
    job.status = 'open'; // 'open' | 'closed' | 'ineligible'
    jobs.push(job);
    existing.add(job.id);
    added.push(job);
  }
  saveJobs(jobs);
  return { added, duplicates };
}

/** Freshness: postings older than maxAgeDays (by postedAt or discovery) get flagged stale. */
export function staleJobs(jobs, { maxAgeDays = 30, now = new Date() } = {}) {
  const cutoff = now.getTime() - maxAgeDays * 86400_000;
  return jobs.filter((j) => {
    const t = Date.parse(j.postedAt ?? j.discoveredAt ?? '');
    return Number.isFinite(t) && t < cutoff;
  });
}

export function markJob(id, status) {
  const jobs = loadJobs();
  const job = jobs.find((j) => j.id === id || j.id.startsWith(id));
  if (!job) throw new Error(`No job with id ${id}`);
  job.status = status;
  saveJobs(jobs);
  return job;
}
