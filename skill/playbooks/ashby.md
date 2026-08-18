# Ashby playbook

URL shapes: `jobs.ashbyhq.com/<company>/<uuid>`; application at `.../application`.

## Form anatomy

- Single page, clean React form: name, email, résumé upload, then custom fields.
- File upload parses the résumé for autofill on some boards — verify parsed values.
- Custom fields use styled comboboxes (not native selects): click, then pick from the
  listbox; type-to-filter works.
- Location questions are often autocomplete fields requiring a selection from the
  dropdown — free-typed text that isn't selected won't validate.
- EEO/demographic surveys appear as a separate optional section — hard pause.

## Gotchas

- Validation is inline and immediate; a field left mid-edit can hold focus-based errors —
  click elsewhere before submitting.
- Confirmation: inline "Application submitted" state + email from `no-reply@ashbyhq.com`.
