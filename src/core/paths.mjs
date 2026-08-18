import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

/** Resolve the local data directory. Overridable for tests via JOB_AGENT_PRO_HOME. */
export function dataDir() {
  const override = process.env.JOB_AGENT_PRO_HOME;
  const dir = override || path.join(os.homedir(), '.job-agent-pro');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

export function filePath(name) {
  return path.join(dataDir(), name);
}

export const FILES = {
  profile: 'profile.json',
  jobs: 'jobs.json',
  ledger: 'ledger.jsonl',
  config: 'config.json',
};
