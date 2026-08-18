# Changelog

## 0.1.0 — 2026-08-18

Initial release.

- Core engine: profile store with validation, deduped job store with ATS detection and
  URL normalization, synonym-aware scoring (0–100) with hard eligibility gates and
  requirement gap analysis, append-only event ledger with derived pipeline, funnel +
  retrospective analytics.
- CLI: `init`, `profile`, `jobs`, `score`, `record`, `note`, `followup`, `followups`,
  `board`, `stats`, `install`, `where`. Zero runtime dependencies.
- Agent Skill: six workflows (discovery, qualification, tailoring, application, tracking,
  retrospective), hard-pause guardrails, and per-ATS playbooks for Greenhouse, Lever,
  Workday, Ashby, and general/direct sites.
- 21 tests via `node --test`.
