import { loadEvents, pipeline } from './ledger.mjs';
import { loadJobs } from './jobs.mjs';

/**
 * Funnel + retrospective analytics over the local ledger.
 * Everything computed here stays on the machine.
 */

export function funnel({ events = loadEvents() } = {}) {
  const states = [...pipeline(events).values()];
  const reached = (stage) => states.filter((s) => s.history.some((h) => h.stage === stage)).length;
  const applied = reached('applied');
  const screening = reached('screening');
  const interview = reached('interview');
  const offer = reached('offer');
  const closed = states.filter((s) => s.stage === 'closed');
  const closeReasons = {};
  for (const s of closed) closeReasons[s.closeReason] = (closeReasons[s.closeReason] ?? 0) + 1;
  return {
    tracked: states.length,
    applied, screening, interview, offer,
    responseRate: applied ? +( (screening + interview + offer > 0 ? reachedResponses(states) : 0) / applied).toFixed(2) : null,
    closeReasons,
  };
}

function reachedResponses(states) {
  // a "response" = any movement past applied, or a rejection (they answered)
  return states.filter((s) =>
    s.history.some((h) => ['screening', 'interview', 'offer'].includes(h.stage)) ||
    (s.stage === 'closed' && s.closeReason === 'rejected')
  ).length;
}

/**
 * Retrospective: after every `every` applications, compare outcomes across
 * score bands / sources / ATS and surface targeting suggestions.
 */
export function retrospective({ every = 10, events = loadEvents(), jobs = loadJobs() } = {}) {
  const states = [...pipeline(events).values()];
  const appliedStates = states.filter((s) => s.history.some((h) => h.stage === 'applied'));
  const jobById = new Map(jobs.map((j) => [j.id, j]));

  const dims = { scoreBand: {}, source: {}, ats: {} };
  for (const s of appliedStates) {
    const job = jobById.get(s.jobId) ?? {};
    const responded = s.history.some((h) => ['screening', 'interview', 'offer'].includes(h.stage));
    const band = job.lastScore == null ? 'unscored'
      : job.lastScore >= 75 ? '75+' : job.lastScore >= 55 ? '55-74' : '<55';
    for (const [dim, key] of [['scoreBand', band], ['source', job.source ?? 'unknown'], ['ats', job.ats ?? 'unknown']]) {
      const b = (dims[dim][key] ??= { applied: 0, responses: 0 });
      b.applied += 1;
      if (responded) b.responses += 1;
    }
  }

  const suggestions = [];
  const bands = dims.scoreBand;
  if ((bands['<55']?.applied ?? 0) >= 3 && (bands['<55'].responses / bands['<55'].applied) === 0) {
    suggestions.push('Applications scoring under 55 have zero responses — raise the score floor and spend the time tailoring stronger matches.');
  }
  const bestSource = Object.entries(dims.source)
    .filter(([, v]) => v.applied >= 3)
    .sort((a, b) => b[1].responses / b[1].applied - a[1].responses / a[1].applied)[0];
  if (bestSource && bestSource[1].responses > 0) {
    suggestions.push(`"${bestSource[0]}" is your best-performing source (${bestSource[1].responses}/${bestSource[1].applied} responses) — prioritise it in discovery.`);
  }
  return {
    dueForReview: appliedStates.length > 0 && appliedStates.length % every === 0,
    appliedCount: appliedStates.length,
    dims,
    suggestions,
  };
}
