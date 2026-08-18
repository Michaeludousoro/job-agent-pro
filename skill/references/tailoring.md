# Tailoring playbook

The point of tailoring is *selection and ordering* of true material — never invention.

## Inputs

- The scored job (`job-agent-pro score <id>`): matched skills, gaps, requirements.
- `profile.evidence.highlights` — pre-verified achievements, quotable verbatim.
- The canonical résumé at `profile.evidence.resumePath`.

## Résumé tailoring (keep one canonical résumé; tailor the summary + ordering)

1. Rewrite the professional summary to mirror the role's own language for skills the
   candidate actually has (use the matched-skills list, not the full requirements).
2. Reorder bullet points so the most role-relevant achievements come first.
3. For each gap the scorer surfaced, check whether the résumé actually covers it under a
   synonym; if genuinely missing, do NOT paper over it — flag it to the user. They may have
   unlisted experience to add to `evidence.highlights`, or accept the gap.
4. Never change: employers, titles, dates, metrics, credentials.

## Cover letters / "why us" answers

- 3 short paragraphs max: why this role (specific to the posting), 2–3 evidence-backed
  achievements matched to their top requirements, and a plain closing.
- No superlatives about the candidate that a highlight can't back up.
- Reuse the user's saved `profile.answers` where an intent matches (notice period,
  salary expectation, relocation, start date).

## Screener questions

- Years-of-experience questions: answer from `evidence.yearsExperience` or the résumé
  dates — compute, don't estimate up.
- "Do you have experience with X?": yes only if X (or a canonical synonym) appears in
  profile skills or résumé. Otherwise answer honestly, optionally noting adjacent
  experience that IS evidenced.

When finished: `job-agent-pro record <id> tailored --note "summary + letter prepared"`.
