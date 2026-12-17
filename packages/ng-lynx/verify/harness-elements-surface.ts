/**
 * Every input and output of every typed element, against a committed snapshot.
 *
 * One template binds all of them, on all of `LYNX_ELEMENTS` and the native elements a
 * host app ships (`LynxAnimaxView`). For each it records what
 * reached the native element (attribute name, or event type and name) and compares that
 * with `elements-surface.json`. So an upgrade that renames, drops or reroutes one fails
 * here, with the line that changed.
 *
 * It also checks, for every one of them, that clearing an input removes what it set, and
 * that an event's handler runs exactly once with the payload.
 *
 * Run with: `npm run verify:elements-surface`. After a deliberate change, regenerate the
 * snapshot with `UPDATE_SURFACE=true npm run verify:elements-surface` and review its diff.
 */
import '@angular/compiler';

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { Component, signal } from '@angular/core';

import { bootstrapLynxApplication } from 'ng-lynx';
import { publishEvent } from 'ng-lynx/internal/runtime';
import { LYNX_ELEMENTS, LynxAnimaxView } from 'ng-lynx/elements';
import 'ng-lynx/main-thread';

import { assert, findByClass, getPage, installMockPapi, tick, type MockEl } from './mock-papi.js';

interface Element {
  tag: string;
  inputs: string[];
  outputs: string[];
}

/** Typed, but not in `LYNX_ELEMENTS`: the host app has to ship them. */
const NATIVE_ELEMENTS = [LynxAnimaxView] as const;
const DIRECTIVES = [...LYNX_ELEMENTS, ...NATIVE_ELEMENTS];

const elements: Element[] = DIRECTIVES.map((directive) => {
  const definition = (directive as unknown as { ɵdir: { selectors: string[][]; inputs: object; outputs: object } }).ɵdir;
  return {
    tag: definition.selectors[0][0],
    inputs: Object.keys(definition.inputs).sort(),
    outputs: Object.keys(definition.outputs).sort(),
  };
});

/** Not set on the element: its `<list>` takes it for the list info (verify:list-info). */
const READ_BY_THE_LIST = new Set(['<list-item> [recyclable]']);

const value = signal<'set' | 'cleared'>('set');
const received: string[] = [];

const template = elements
  .map(({ tag, inputs, outputs }) => {
    const bound = [
      ...inputs.map((name) => `[${name}]="get('${name}')"`),
      ...outputs.map((name) => `(${name})="on('${tag}', '${name}', $event)"`),
    ];
    // `<input>` is HTML's void element, which has no end tag; the others must have one.
    return `<${tag} class="under-test-${tag}" ${bound.join(' ')}>${tag === 'input' ? '' : `</${tag}>`}`;
  })
  .join('\n');

const Root = Component({
  selector: 'app-root',
  standalone: true,
  imports: [LYNX_ELEMENTS, NATIVE_ELEMENTS],
  template: `<view>${template}</view>`,
})(
  class {
    get(name: string): never {
      return (value() === 'set' ? `value of ${name}` : undefined) as never;
    }
    on(tag: string, name: string, event: { detail: string }): void {
      received.push(`${tag} ${name} ${event.detail}`);
    }
  },
);

/** What the element holds besides what every element has. */
function state(el: MockEl): { attrs: Record<string, unknown>; events: Record<string, string>; id?: unknown } {
  const events = Object.fromEntries(Object.entries(el.events).map(([name, { type }]) => [name, type]));
  const id = (el as unknown as { id?: unknown }).id;
  return { attrs: { ...el.attrs }, events, ...(id === undefined ? {} : { id }) };
}

async function main(): Promise<void> {
  installMockPapi();
  (globalThis as Record<string, unknown> & { renderPage(d: unknown): void }).renderPage({});
  await bootstrapLynxApplication(Root);
  await tick();
  await tick();

  const find = (tag: string): MockEl => {
    const el = findByClass(getPage(), `under-test-${tag}`);
    assert(!!el, `<${tag}> rendered`);
    return el as MockEl;
  };

  console.log('\n=== Every input reaches the native element ===');
  const surface: Record<string, { inputs: Record<string, string>; outputs: Record<string, string> }> = {};
  const unset: string[] = [];
  const before = new Map(elements.map(({ tag }) => [tag, state(find(tag))]));
  for (const { tag, inputs } of elements) {
    const { attrs, id } = before.get(tag)!;
    surface[tag] = { inputs: {}, outputs: {} };
    for (const name of inputs) {
      const sentinel = `value of ${name}`;
      const attribute = Object.keys(attrs).find((key) => attrs[key] === sentinel);
      if (attribute) surface[tag].inputs[name] = `attribute ${attribute}`;
      else if (id === sentinel) surface[tag].inputs[name] = 'id';
      else if (READ_BY_THE_LIST.has(`<${tag}> [${name}]`)) surface[tag].inputs[name] = 'read by its <list>';
      else unset.push(`<${tag}> [${name}]`);
    }
  }
  assert(unset.length === 0, `no input is swallowed (${unset.join(', ') || 'none'})`);

  console.log('\n=== Every output registers a native listener and delivers once ===');
  const silent: string[] = [];
  for (const { tag, outputs } of elements) {
    const el = find(tag);
    for (const name of outputs) {
      const bare = name.replace(/^catch/, '');
      // `(tap)` and `(catchtap)` share the element's one `tap` slot: the last one bound wins.
      const registered = el.events[name] ?? el.events[bare];
      if (!registered || typeof registered.sign !== 'string') {
        silent.push(`<${tag}> (${name})`);
        continue;
      }
      surface[tag].outputs[name] = `${registered.type} ${el.events[name] ? name : bare}`;
    }
  }
  assert(silent.length === 0, `every bound output has a listener (${silent.join(', ') || 'none'})`);

  const wrong: string[] = [];
  for (const { tag, outputs } of elements) {
    for (const [name, { sign }] of Object.entries(find(tag).events)) {
      received.length = 0;
      publishEvent(sign as string, { detail: 'payload' });
      const expected = outputs.filter((output) => output === name || output === `catch${name}`);
      const ok = received.length === 1 && expected.some((output) => received[0] === `${tag} ${output} payload`);
      if (!ok) wrong.push(`<${tag}> ${name} -> [${received.join('; ')}]`);
    }
  }
  assert(wrong.length === 0, `each native event reaches its handler once (${wrong.join(', ') || 'none'})`);

  console.log('\n=== The snapshot ===');
  const snapshot = fileURLToPath(new URL('./elements-surface.json', import.meta.url));
  const actual = `${JSON.stringify(surface, null, 2)}\n`;
  if (process.env['UPDATE_SURFACE'] === 'true') writeFileSync(snapshot, actual);
  const expected = JSON.parse(readFileSync(snapshot, 'utf8')) as typeof surface;
  const flat = (tree: typeof surface): Set<string> =>
    new Set(
      Object.entries(tree).flatMap(([tag, { inputs, outputs }]) => [
        `<${tag}>`,
        ...Object.entries(inputs).map(([name, to]) => `<${tag}> [${name}] -> ${to}`),
        ...Object.entries(outputs).map(([name, to]) => `<${tag}> (${name}) -> ${to}`),
      ]),
    );
  const now = flat(surface);
  const then = flat(expected);
  const changes = [
    ...[...then].filter((line) => !now.has(line)).map((line) => `gone: ${line}`),
    ...[...now].filter((line) => !then.has(line)).map((line) => `new: ${line}`),
  ];
  assert(changes.length === 0, `matches elements-surface.json (${changes.join('; ') || 'no change'})`);
  console.log(`  ${elements.length} elements, ${now.size - elements.length} inputs and outputs`);

  console.log('\n=== Clearing an input removes what it set ===');
  value.set('cleared');
  await tick();
  await tick();
  const stuck: string[] = [];
  for (const { tag } of elements) {
    const { attrs } = state(find(tag));
    for (const [name, to] of Object.entries(surface[tag].inputs)) {
      const attribute = to.startsWith('attribute ') ? to.slice('attribute '.length) : undefined;
      if (attribute && attrs[attribute] === `value of ${name}`) stuck.push(`<${tag}> [${name}]`);
    }
  }
  assert(stuck.length === 0, `no attribute stays behind (${stuck.join(', ') || 'none'})`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
