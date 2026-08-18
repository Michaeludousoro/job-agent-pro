import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir, filePath, FILES } from '../core/paths.mjs';
import { EMPTY_PROFILE, loadProfile, saveProfile, validateProfile } from '../core/profile.mjs';
import { loadJobs, addJobs, saveJobs, markJob, staleJobs } from '../core/jobs.mjs';
import { scoreJob } from '../core/scoring.mjs';
import { appendEvent, pipeline, dueFollowups, staleApplications, STAGES } from '../core/ledger.mjs';
import { funnel, retrospective } from '../core/stats.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILL_SRC = path.join(__dirname, '..', '..', 'skill');

export async function main(argv) {
  const [cmd, ...rest] = argv;
  const flags = parseFlags(rest);
  try {
    switch (cmd) {
      case 'init': return cmdInit();
      case 'profile': return cmdProfile(flags._[0]);
      case 'jobs': return cmdJobs(flags._[0], flags);
      case 'score': return cmdScore(flags._[0], flags);
      case 'record': return cmdRecord(flags._[0], flags._[1], flags);
      case 'note': return cmdNote(flags._[0], flags);
      case 'followup': return cmdFollowup(flags._[0], flags);
      case 'followups': return cmdFollowupsDue();
      case 'board': return cmdBoard();
      case 'stats': return cmdStats();
      case 'install': return cmdInstall();
      case 'where': return console.log(dataDir());
      default: return usage();
    }
  } catch (err) {
    console.error(`error: ${err.message}`);
    process.exitCode = 1;
  }
}

function usage() {
  console.log(`job-agent-pro — evidence-based job search agent

  init                         create a profile template to fill in
  profile show|validate|edit   inspect or validate your profile
  jobs add                     add jobs (reads JSON array from stdin)
  jobs list [--stale]          list discovered jobs
  jobs mark <id> <status>      open | closed | ineligible
  score <id> | score --all     score jobs against your profile
  record <id> <stage>          ${STAGES.join(' | ')}
                               (--reason for closed, --note optional)
  note <id> --note "..."       attach a note
  followup <id> --due ISO      schedule a follow-up (--note optional)
  followups                    list due follow-ups + silent applications
  board                        pipeline board
  stats                        funnel + retrospective
  install                      install the Agent Skill into ~/.claude/skills and ~/.agents/skills
  where                        print the local data directory`);
}

function cmdInit() {
  const p = filePath(FILES.profile);
  if (fs.existsSync(p)) return console.log(`Profile already exists: ${p}`);
  fs.writeFileSync(p, JSON.stringify(EMPTY_PROFILE, null, 2) + '\n', { mode: 0o600 });
  console.log(`Created profile template: ${p}\nFill in identity, eligibility, targeting, and evidence, then run: job-agent-pro profile validate`);
}

function cmdProfile(sub) {
  const profile = loadProfile();
  if (!profile) return console.log('No profile yet — run: job-agent-pro init');
  if (sub === 'validate') {
    const errors = validateProfile(profile);
    if (errors.length) { console.log('Profile issues:'); for (const e of errors) console.log(`  - ${e}`); process.exitCode = 1; }
    else console.log('Profile is valid.');
    return;
  }
  if (sub === 'edit') return console.log(filePath(FILES.profile));
  console.log(JSON.stringify(profile, null, 2));
}

async function cmdJobs(sub, flags) {
  if (sub === 'add') {
    const input = await readStdin();
    const parsed = JSON.parse(input);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const { added, duplicates } = addJobs(list);
    console.log(`Added ${added.length} job(s), skipped ${duplicates.length} duplicate(s).`);
    for (const j of added) console.log(`  ${j.id}  ${j.company} — ${j.title} [${j.ats}]`);
    return;
  }
  if (sub === 'mark') return void markAndPrint(flags._[1], flags._[2]);
  const jobs = loadJobs();
  const show = flags.stale ? staleJobs(jobs) : jobs;
  if (!show.length) return console.log(flags.stale ? 'No stale jobs.' : 'No jobs yet — run: job-agent-pro jobs add');
  for (const j of show) {
    const score = j.lastScore != null ? ` score=${j.lastScore}` : '';
    console.log(`${j.id}  [${j.status}]${score}  ${j.company} — ${j.title}  (${j.ats}${j.location ? ', ' + j.location : ''})`);
  }
}

function markAndPrint(id, status) {
  const job = markJob(id, status);
  console.log(`${job.id} → ${status}`);
}

function cmdScore(id, flags) {
  const profile = loadProfile();
  if (!profile) throw new Error('no profile — run: job-agent-pro init');
  const jobs = loadJobs();
  const targets = flags.all ? jobs.filter((j) => j.status === 'open')
    : jobs.filter((j) => j.id === id || j.id.startsWith(id ?? ''));
  if (!targets.length) throw new Error('no matching jobs');
  for (const job of targets) {
    const r = scoreJob(job, profile);
    job.lastScore = r.score;
    job.lastVerdict = r.verdict;
    console.log(`\n${job.company} — ${job.title}   ${r.score}/100 (${r.verdict})`);
    console.log(`  breakdown: ${Object.entries(r.breakdown).map(([k, v]) => `${k}=${v}`).join('  ')}`);
    if (r.matchedSkills.length) console.log(`  matched skills: ${r.matchedSkills.join(', ')}`);
    for (const g of r.gates) console.log(`  ✗ gate: ${g}`);
    for (const gap of r.gaps.slice(0, 5)) console.log(`  ? gap: ${gap}`);
  }
  saveJobs(jobs);
}

function cmdRecord(id, stage, flags) {
  const job = resolveJob(id);
  const e = appendEvent({ type: 'stage', jobId: job.id, stage, closeReason: flags.reason, note: flags.note });
  console.log(`${job.company} — ${job.title} → ${stage}${flags.reason ? ` (${flags.reason})` : ''}  [${e.at}]`);
}

function cmdNote(id, flags) {
  const job = resolveJob(id);
  if (!flags.note) throw new Error('--note is required');
  appendEvent({ type: 'note', jobId: job.id, note: flags.note });
  console.log('noted.');
}

function cmdFollowup(id, flags) {
  const job = resolveJob(id);
  if (!flags.due) throw new Error('--due ISO date is required (e.g. --due 2026-08-25)');
  const dueAt = new Date(flags.due).toISOString();
  appendEvent({ type: 'followup', jobId: job.id, dueAt, note: flags.note });
  console.log(`follow-up for ${job.company} due ${dueAt}`);
}

function cmdFollowupsDue() {
  const jobs = new Map(loadJobs().map((j) => [j.id, j]));
  const due = dueFollowups();
  const silent = staleApplications();
  if (!due.length && !silent.length) return console.log('Nothing due. 🎯');
  for (const f of due) {
    const j = jobs.get(f.jobId);
    console.log(`DUE  ${j ? `${j.company} — ${j.title}` : f.jobId}${f.note ? `  (${f.note})` : ''}`);
  }
  for (const s of silent) {
    const j = jobs.get(s.jobId);
    console.log(`SILENT ${s.daysSilent}d  ${j ? `${j.company} — ${j.title}` : s.jobId}  — consider a nudge or closing as ghosted`);
  }
}

function cmdBoard() {
  const jobs = new Map(loadJobs().map((j) => [j.id, j]));
  const states = [...pipeline().values()];
  if (!states.length) return console.log('Pipeline is empty.');
  for (const stage of STAGES) {
    const inStage = states.filter((s) => s.stage === stage);
    if (!inStage.length) continue;
    console.log(`\n■ ${stage.toUpperCase()} (${inStage.length})`);
    for (const s of inStage) {
      const j = jobs.get(s.jobId);
      const label = j ? `${j.company} — ${j.title}` : s.jobId;
      console.log(`  ${label}${s.closeReason ? `  [${s.closeReason}]` : ''}`);
    }
  }
}

function cmdStats() {
  const f = funnel();
  console.log(`tracked=${f.tracked}  applied=${f.applied}  screening=${f.screening}  interview=${f.interview}  offer=${f.offer}`);
  if (f.responseRate != null) console.log(`response rate: ${Math.round(f.responseRate * 100)}%`);
  if (Object.keys(f.closeReasons).length) console.log(`closed: ${Object.entries(f.closeReasons).map(([k, v]) => `${k}=${v}`).join('  ')}`);
  const r = retrospective();
  if (r.dueForReview) console.log(`\n⏸  ${r.appliedCount} applications reached — retrospective due.`);
  for (const s of r.suggestions) console.log(`💡 ${s}`);
}

function cmdInstall() {
  const targets = [
    path.join(os.homedir(), '.claude', 'skills', 'job-agent-pro'),
    path.join(os.homedir(), '.agents', 'skills', 'job-agent-pro'),
  ];
  for (const dest of targets) {
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(SKILL_SRC, dest, { recursive: true });
    console.log(`Installed skill → ${dest}`);
  }
  console.log('\nRestart your agent, then try: "search jobs for me" or "score the jobs I found".');
}

function resolveJob(id) {
  if (!id) throw new Error('job id required');
  const job = loadJobs().find((j) => j.id === id || j.id.startsWith(id));
  if (!job) throw new Error(`no job with id ${id}`);
  return job;
}

function parseFlags(args) {
  const flags = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('--')) { flags[key] = next; i++; }
      else flags[key] = true;
    } else flags._.push(a);
  }
  return flags;
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (data += c));
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });
}
