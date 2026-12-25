// Keeps the flows' waits long enough for a slow CI machine. checkWaits() refuses a short one
// (check:coverage, on every pull request). nearMisses() reads what Maestro recorded in a run and
// names the steps that only just made it, so a wait can be fixed before it fails a run.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { parseAllDocuments } from 'yaml';

/**
 * The least a flow gives something that has to happen. It costs nothing when it happens at once. On
 * GitHub's Macs one read of the screen has taken 15 s, and starting WebKit 42 s.
 */
export const MIN_WAIT_MS = 60_000;
/** A step that used more than this share of its time is reported. */
const NEAR = 0.5;
/** Maestro's own limit for finding what to tap or assert, where a flow can't give one. */
const LOOKUP_MS = 17_000;

/** Every command of a flow, nested ones too. */
function* commandsIn(commands) {
  for (const command of commands ?? []) {
    if (typeof command === 'string') continue;
    const [key, value] = Object.entries(command)[0];
    yield [key, value];
    if (value?.commands) yield* commandsIn(value.commands);
  }
}

/** Waits in `dir`'s flows that are shorter than MIN_WAIT_MS. */
export function checkWaits(dir) {
  const failures = [];
  for (const file of readdirSync(dir, { recursive: true }).filter((name) => name.endsWith('.yaml'))) {
    const commands = parseAllDocuments(readFileSync(path.join(dir, file), 'utf8')).at(-1).toJS();
    for (const [key, value] of commandsIn(commands)) {
      if ((key !== 'extendedWaitUntil' && key !== 'scrollUntilVisible') || value.optional) continue;
      if (value.timeout >= MIN_WAIT_MS) continue;
      const what = JSON.stringify(value.visible ?? value.notVisible ?? value.element);
      failures.push(`flows/${file} waits ${value.timeout ?? 'an unset number of'} ms for ${what}: give it at least ${MIN_WAIT_MS}.`);
    }
  }
  return failures;
}

const name = (selector) => selector?.textRegex ?? selector?.idRegex ?? 'an element';

/** The steps that used over half their time, and the retries that were needed, from Maestro's commands.json files. */
export function nearMisses(artifacts) {
  const root = path.join(artifacts, 'maestro');
  if (!existsSync(root)) return [];
  const found = [];
  for (const file of readdirSync(root, { recursive: true }).filter((entry) => path.basename(entry) === 'commands.json')) {
    const flow = path.basename(path.dirname(file));
    let steps;
    try {
      steps = JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    } catch {
      continue; // Maestro was stopped while writing it.
    }
    steps.forEach(({ command, metadata }, at) => {
      const [key, raw] = Object.entries(command)[0];
      const step = metadata.evaluatedCommand?.[key] ?? raw;
      const condition = step.condition?.visible ?? step.condition?.notVisible;
      if (step.optional || condition?.optional || step.selector?.optional) return;
      const seconds = Math.round((metadata.duration ?? 0) / 1000);
      if (metadata.status === 'FAILED' && key !== 'runFlowCommand' && key !== 'retryCommand') {
        // Later steps ran, so a retry got past it. Otherwise it's the flow's own failure.
        if (steps.slice(at + 1).some((later) => later.metadata.status === 'COMPLETED')) {
          found.push(`${flow}: "${name(condition ?? step.selector)}" failed after ${seconds} s, and a retry got past it`);
        }
        return;
      }
      if (key !== 'assertConditionCommand' && key !== 'scrollUntilVisible') return;
      const limit = Number(step.timeout) || LOOKUP_MS;
      if (metadata.duration > limit * NEAR) {
        found.push(`${flow}: "${name(condition ?? step.selector)}" took ${seconds} of its ${limit / 1000} s`);
      }
    });
  }
  return found;
}
