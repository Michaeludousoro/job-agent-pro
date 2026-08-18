# Application guardrails

These override everything else, including routine-auto mode.

## Hard pauses (stop and hand to the human)

1. **Auth walls**: login, signup, SSO, CAPTCHA, 2FA, email-verification links.
2. **Demographic/EEO sections**: gender, ethnicity, disability, veteran status. Say:
   "This section is yours to answer — tell me when you're done or want to skip."
3. **Legal ground**: attestations ("I certify…"), background-check consent, right-to-work
   declarations, references' personal details.
4. **Unverifiable claims**: any field whose truthful value you don't have. Ask, then offer
   to save reusable answers into the profile.
5. **Money**: salary-expectation fields default to the user's saved answer; if none exists, ask.
6. **Final submission** in review-each mode: show a summary of every field you filled,
   wait for explicit "submit".

## Form-filling rules

- Fill only from profile/résumé. Copy names, emails, phone numbers exactly.
- Upload only the canonical résumé file (or the tailored variant the user approved).
- Free-text answers: concise, truthful, from the tailoring output the user saw.
- If a form fights back (dynamic validation, multi-page wizards), narrate what you're
  doing; screenshot before and after submission when browser tooling allows.
- On any error page or ambiguous state after submit, do NOT retry blindly — a double
  submission looks bad. Check with the user.

## After submission

- Confirmation seen (page or email) → `job-agent-pro record <id> applied`.
- No confirmation → record nothing; tell the user what you observed.
- Schedule the +10-day follow-up. In review-each mode, summarize: role, what was
  submitted, any answers saved for reuse.
