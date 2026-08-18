# Discovery playbook

Goal: a steady stream of *live, deduped, scoreable* roles — not a dump of links.

## Sources, in order of signal quality

1. **Direct career pages** of companies the user names or that match their industries.
2. **ATS boards** — these are structured and reliable:
   - Greenhouse: `https://boards.greenhouse.io/<company>` (JSON: `https://boards-api.greenhouse.io/v1/boards/<company>/jobs?content=true`)
   - Lever: `https://jobs.lever.co/<company>` (JSON: `https://api.lever.co/v0/postings/<company>?mode=json`)
   - Ashby: `https://jobs.ashbyhq.com/<company>`
   - Workday: `https://<company>.wd<N>.myworkdayjobs.com/...`
3. **Job boards** (web search): use queries like
   `site:boards.greenhouse.io "<title>" <location>` and
   `site:jobs.lever.co "<title>" remote` — these surface ATS postings directly.

## Per-role checks before adding

- The posting is open (no "position filled", posting date < 30 days unless evergreen).
- Extract: title, company, url, location, workMode, salary range if shown, and the full
  requirements text into `description` (scoring mines it for skills and gaps).
- Set `source` to where you found it (e.g. "greenhouse-search", "user-suggested",
  "company-list") — retrospectives compare response rates by source.

## Insert format

```bash
echo '[{"title":"...","company":"...","url":"...","location":"...","workMode":"remote","salaryMin":70000,"salaryMax":90000,"currency":"GBP","source":"greenhouse-search","postedAt":"2026-08-01","description":"..."}]' | job-agent-pro jobs add
```

Then `job-agent-pro score --all` and present a shortlist: strong matches first, each with
its one-line breakdown and any gaps worth addressing in the tailoring step.

## Scheduled scans

If the user wants recurring discovery, set up a scheduled task that re-runs this workflow
for their saved company list and search queries, adds new roles, scores them, and reports
only new strong/good matches. Mark stale roles: `job-agent-pro jobs list --stale`, then
`jobs mark <id> closed` after verifying the posting is gone.
