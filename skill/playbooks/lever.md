# Lever playbook

URL shapes: `jobs.lever.co/<company>/<uuid>` — append `/apply` to jump to the form.

## Form anatomy

- Single page: résumé upload at top, then Full name (ONE field, not first/last), email,
  phone, current company, links, then custom questions ("Additional information" often
  doubles as the cover-letter box).
- Uploading a résumé triggers auto-fill of name/email — verify and correct.
- Custom questions frequently include: work authorization, notice period, salary
  expectation → use saved `profile.answers`; hard-pause on anything legal.
- EEO block appears for US companies ("Lever's standard demographic questions") — hard pause.

## Gotchas

- One submission per posting per email: a repeat attempt errors — never resubmit on doubt.
- "Submit application" shows a confirmation banner on the same page; also email from
  `no-reply@hire.lever.co`.
