# Workday playbook

URL shape: `<company>.wd<N>.myworkdayjobs.com/<locale>/<board>/job/<location>/<slug>`.
Workday is the highest-friction ATS: multi-page wizard behind an account wall.

## Flow

1. "Apply" → account wall: **hard pause** (user signs in or creates an account; never
   handle their password).
2. "Autofill with Resume" step: upload the résumé, then EXPECT parsing errors — Workday's
   parser splits jobs/education wrong constantly. Walk every parsed section and fix it
   against the profile before advancing.
3. Wizard pages, in the usual order: My Information → My Experience → Application
   Questions → Voluntary Disclosures (**hard pause** — EEO) → Self-Identify
   (**hard pause** — disability) → Review.
4. Each page's "Save and Continue" validates; errors render as red banners at top —
   scroll up to read them.

## Gotchas

- Sessions time out (~20 min idle) and lose unsaved pages — work one page at a time and
  save promptly.
- Date fields require MM/YYYY typed in their split inputs; paste often fails — type.
- "Country" changes the subsequent field layout; set it first.
- The Review page is the real submit; confirmation is "You've successfully applied" +
  email from `<company>@myworkday.com`. Application status is trackable under the
  account's "My Applications" — useful for the tracking workflow.
