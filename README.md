# job-agent-pro

A privacy-first **Agent Skill + CLI** for running a disciplined, evidence-based job search:
multi-source discovery with dedupe, semantic job↔profile scoring with hard eligibility
gates and gap analysis, résumé/answer tailoring rules that forbid invention, ATS-specific
application playbooks with human-approval guardrails, a full pipeline tracker with
follow-up reminders, and retrospectives every 10 applications.

Inspired by [job-application-agent](https://www.npmjs.com/package/job-application-agent);
rebuilt with a deeper scoring engine, an append-only event ledger, and per-ATS playbooks.

## Install

```bash
npm install -g job-agent-pro    # or: npx job-agent-pro <command>
job-agent-pro install           # installs the Agent Skill into ~/.claude/skills and ~/.agents/skills
job-agent-pro init              # creates your profile template
job-agent-pro profile validate
```

Requires Node 20+. Zero runtime dependencies.

## How it fits together

- **The skill** (`skill/`) teaches any Agent Skills–compatible agent (Claude Code, Cowork, …)
  six workflows: discovery, qualification, tailoring, application, tracking, retrospective —
  with hard pauses it may never skip (auth walls, CAPTCHA, EEO/demographics, legal
  attestations, unverifiable claims, final submit in review-each mode).
- **The CLI** owns all local state in `~/.job-agent-pro` (override with `JOB_AGENT_PRO_HOME`):
  - `profile.json` — the single source of truth the agent may draw on
  - `jobs.json` — deduped discovered roles with ATS detection and freshness
  - `ledger.jsonl` — append-only events; pipeline state is a fold over them

## CLI at a glance

```bash
echo '[{"title":"...","company":"...","url":"...","description":"..."}]' | job-agent-pro jobs add
job-agent-pro score --all        # 0–100 with breakdown, matched skills, gates, gaps
job-agent-pro record <id> applied
job-agent-pro followup <id> --due 2026-08-28 --note "nudge recruiter"
job-agent-pro board              # pipeline board
job-agent-pro followups          # what's due + silent applications
job-agent-pro stats              # funnel, response rate, retrospective suggestions
```

### Scoring model

35 pts skills (synonym-aware token match against title+description), 20 title, 15
seniority (inferred from title/description when unstated), 15 location/work-mode, 15
salary vs your floor. **Hard gates zero the score**: sponsorship exclusions, work-mode
conflicts, missing work authorization, your own deal-breakers. Requirement lines your
profile can't evidence are surfaced as *gaps* for the tailoring step — or for an honest
pass.

### Pipeline stages

`qualified → tailored → applied → screening → interview → offer → closed`
(close reasons: accepted / rejected / withdrawn / ghosted / expired). Applications silent
for 14+ days are flagged for a nudge or a ghosted-close, and every 10th application
triggers a retrospective comparing response rates by score band, source, and ATS.

## Privacy model

Everything lives on your machine with `0600`/`0700` permissions. No telemetry, no network
calls from the CLI at all. The skill instructs the agent to never paste profile or résumé
content anywhere except the application being completed, and to never touch credentials.

## Development

```bash
npm test        # node --test, no dependencies
npm run check   # syntax-check every module
```

MIT.
