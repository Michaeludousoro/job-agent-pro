# Greenhouse playbook

URL shapes: `boards.greenhouse.io/<company>/jobs/<id>`, `job-boards.greenhouse.io/...`,
or embedded (`<company>.com/careers` iframing Greenhouse — look for `grnhse` in the page).

## Form anatomy

- Single-page form, usually: name, email, phone, résumé upload, then custom questions.
- Résumé upload offers "Attach" / "Dropbox" / "Google Drive" — always use Attach (file upload).
- Some boards auto-parse the résumé into fields after upload; verify parsed values against
  the profile and correct them — parsers mangle names and dates.
- Custom questions render as text inputs, dropdowns (`select`), or radio groups. Dropdowns
  are real `<select>` elements — set by visible option text.
- LinkedIn/website fields: fill from `profile.identity.links`.
- EEO section ("U.S. Equal Employment Opportunity") sits at the bottom — hard pause.

## Gotchas

- The submit button is disabled until required fields validate; if it stays disabled,
  re-check required selects left on the placeholder option.
- Embedded boards submit inside the iframe — confirmation appears there, not the outer page.
- Confirmation: "Thank you for applying" page or email from `no-reply@greenhouse.io`.
