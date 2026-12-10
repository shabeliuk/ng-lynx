/**
 * Using the A2UI basic catalog, not only drawing it: tapping a CheckBox and a Slider,
 * filtering a ChoicePicker, opening and closing a Modal, picking a date and a time,
 * the LineChart's curve variants, and the surface's own inputs.
 *
 * Run with: `npm run verify:genui-a2ui-interactions`.
 */
import '@angular/compiler';

import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core';

import type { MessageStore } from '@lynx-js/genui/a2ui/store';
import { createMessageStore } from '@lynx-js/genui/a2ui/store';
import { bootstrapLynxApplication } from 'ng-lynx';
import { A2UI_BASIC_CATALOG, A2UI_DEFAULT_CATALOG_ID, A2uiSurface, defineA2uiCatalog } from 'ng-lynx/genui';
import { publishEvent } from 'ng-lynx/internal/runtime';
import 'ng-lynx/main-thread';

import { assert, findAllByClass, findByClass, getPage, installMockPapi, tick, type MockEl } from './mock-papi.js';

const V = '1.0' as const;

const Root = Component({
  selector: 'app-root',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  imports: [A2uiSurface],
  template: `
    <a2ui-surface #surface [messageStore]="store()" [catalog]="catalog" [catalogId]="catalogId" />
    <text class="own">{{ surface.catalogId }} {{ surface.messageStore === store() }} {{ surface.componentsByName.size > 0 }}</text>
  `,
})(
  class {
    readonly store = signal<MessageStore>(createMessageStore());
    // The CheckBox with a schema for its value, which is what has the value coerced.
    readonly catalog = defineA2uiCatalog(
      A2UI_BASIC_CATALOG.map((entry) =>
        'name' in entry && entry.name === 'CheckBox'
          ? { ...entry, schema: { properties: { value: { $ref: '#/$defs/DynamicBoolean' } } } }
          : entry,
      ),
    );
    readonly catalogId = A2UI_DEFAULT_CATALOG_ID;
  },
);

async function settle(): Promise<void> {
  await tick();
  await tick();
}

const text = (el: MockEl): string => `${el.text ?? ''}${el.children.map(text).join('')}`;
const byClass = (name: string): MockEl => {
  const el = findByClass(getPage(), name);
  assert(!!el, `.${name} is on screen`);
  return el!;
};
const shown = (name: string): string => text(byClass(name)).trim();

async function tap(el: MockEl | undefined, event: object = {}): Promise<void> {
  const sign = el?.events['tap']?.sign;
  if (typeof sign !== 'string') throw new Error('nothing to tap there');
  publishEvent(sign, { type: 'tap', ...event });
  await settle();
}

/** The innermost tappable element that shows exactly `label`. */
function button(label: string, el: MockEl = getPage()): MockEl | undefined {
  for (const child of el.children) {
    const found = button(label, child);
    if (found) return found;
  }
  return el.events['tap'] && text(el).trim() === label ? el : undefined;
}

async function main(): Promise<void> {
  installMockPapi();
  (globalThis as unknown as { renderPage(data: object): void }).renderPage({});
  const app = await bootstrapLynxApplication(Root);
  const instance = app.components[0].instance as InstanceType<typeof Root>;
  await settle();

  const bound = (path: string) => ({ '@path': path });
  const value = (id: string, path: string) => ({ id, component: 'Text', text: bound(path) });
  const components = [
    {
      id: 'root',
      component: 'Column',
      children: ['check', 'slider', 'picker', 'modal', 'when', 'line', 'step', 'level', 'empty', 'early'],
    },
    { id: 'check', component: 'CheckBox', label: 'Done', value: bound('/done') },
    { id: 'slider', component: 'Slider', label: 'Level', min: 0, max: 10, step: 4, value: bound('/level') },
    value('level', '/level'),
    {
      id: 'picker',
      component: 'ChoicePicker',
      variant: 'multipleSelection',
      filterable: true,
      value: bound('/picks'),
      options: [
        { label: 'Apple', value: 'apple' },
        { label: 'Banana', value: 'banana' },
      ],
    },
    { id: 'modal', component: 'Modal', trigger: 'open', content: 'inside' },
    { id: 'open', component: 'Text', text: 'Open the dialog' },
    { id: 'inside', component: 'Text', text: 'Inside the dialog' },
    { id: 'when', component: 'DateTimeInput', enableDate: true, enableTime: true, value: bound('/when') },
    { id: 'empty', component: 'DateTimeInput', enableTime: false },
    { id: 'early', component: 'DateTimeInput', enableTime: false, value: '2026-01-01', min: '2026-02-01', max: '2026-03-01' },
    { id: 'line', component: 'LineChart', variant: 'linear', labels: ['a', 'b', 'c'], series: [{ name: 's', values: [1, 3, 2] }] },
    { id: 'step', component: 'LineChart', variant: 'step', labels: ['a', 'b', 'c'], series: [{ name: 's', values: [1, 3, 2] }] },
  ];
  instance.store().push([
    {
      version: V,
      createSurface: {
        surfaceId: 's',
        catalogId: A2UI_DEFAULT_CATALOG_ID,
        components,
        // A boolean that arrives as a string, as agents sometimes send it.
        dataModel: { done: 'false', level: 4, picks: [], when: '2026-03-15T10:30:00' },
      },
    },
  ] as never[]);
  await settle();

  console.log('\n=== The surface ===');
  assert(shown('own') === `${A2UI_DEFAULT_CATALOG_ID} true true`, 'reads back its catalog id, store and components');

  console.log('\n=== CheckBox ===');
  assert(!findByClass(getPage(), 'checkbox-mark'), 'with its schema, the string "false" is unchecked');
  await tap(byClass('checkbox'));
  assert(!!findByClass(getPage(), 'checkbox-mark'), 'a tap checks it');
  await tap(byClass('checkbox'));
  assert(!findByClass(getPage(), 'checkbox-mark'), 'another unchecks it');

  console.log('\n=== Slider ===');
  assert(shown('slider-value') === '4', 'shows the bound value');
  await tap(byClass('slider-increment'));
  assert(shown('slider-value') === '8', 'one step up');
  await tap(byClass('slider-increment'));
  assert(shown('slider-value') === '10', 'and stops at max');
  await tap(byClass('slider-decrement'));
  await tap(byClass('slider-decrement'));
  await tap(byClass('slider-decrement'));
  assert(shown('slider-value') === '0', 'down to min');

  console.log('\n=== ChoicePicker ===');
  const options = () => findAllByClass(getPage(), 'choice-picker-option').map((el) => text(el).trim());
  assert(options().join() === 'Apple,Banana', 'both options');
  const filter = byClass('choice-picker-filter');
  publishEvent(filter.events['input']!.sign as string, { detail: { value: 'ban' } });
  await settle();
  assert(options().join() === 'Banana', 'typing filters them');
  await tap(findByClass(getPage(), 'choice-picker-option'));
  assert(options().join() === '✓Banana', 'a tap selects');

  console.log('\n=== Modal ===');
  assert(!findByClass(getPage(), 'modal-backdrop'), 'closed at first');
  await tap(byClass('modal-trigger'));
  assert(text(byClass('modal-content')).includes('Inside the dialog'), 'the trigger opens it');
  await tap(byClass('modal-backdrop'), { target: { uid: 2 }, currentTarget: { uid: 1 } });
  assert(!!findByClass(getPage(), 'modal-backdrop'), 'a tap inside the dialog leaves it open');
  await tap(byClass('modal-backdrop'), { target: { uid: 1 }, currentTarget: { uid: 1 } });
  assert(!findByClass(getPage(), 'modal-backdrop'), 'a tap on the backdrop closes it');

  console.log('\n=== DateTimeInput ===');
  const before = shown('datetime-input-value');
  await tap(byClass('datetime-input-control'));
  assert(shown('datetime-calendar-caption').endsWith('2026'), 'the calendar opens');
  const month = shown('datetime-calendar-caption');
  await tap(button('›'));
  assert(shown('datetime-calendar-caption') !== month, 'next month');
  await tap(button('‹'));
  assert(shown('datetime-calendar-caption') === month, 'and back');
  const time = () => findAllByClass(getPage(), 'datetime-time-value').map((el) => text(el).trim()).join(':');
  assert(time() === '10:30', 'the time of the value');
  const [hourUp, hourDown, minuteUp, minuteDown] = [
    ...findAllByClass(getPage(), 'datetime-time')[0]!.children.filter((el) => el.events['tap']),
  ];
  await tap(hourUp);
  await tap(minuteDown);
  assert(time() === '11:29', 'the hour steps up and the minute down');
  await tap(hourDown);
  await tap(minuteUp);
  assert(time() === '10:30', 'and the other way');
  await tap(button('20', byClass('datetime-month')));
  await tap(button('Cancel', byClass('datetime-dialog-actions')));
  assert(shown('datetime-input-value') === before, 'Cancel keeps the value');
  await tap(byClass('datetime-input-control'));
  await tap(button('20', byClass('datetime-month')));
  await tap(button('Done', byClass('datetime-dialog-actions')));
  assert(!findByClass(getPage(), 'datetime-dialog-backdrop'), 'Done closes the dialog');
  const after = shown('datetime-input-value');
  assert(after !== before && after.includes('20'), `Done writes the new date (${after})`);

  console.log('\n=== DateTimeInput without a value, and out of range ===');
  const values = findAllByClass(getPage(), 'datetime-input-value').map((el) => text(el).trim());
  assert(values.includes('Select date'), 'an empty one shows its placeholder');
  assert(shown('datetime-input-error') === 'Date is out of range', 'a value before min says so');
  await tap(findAllByClass(getPage(), 'datetime-input-control')[2]);
  await tap(button('Done', byClass('datetime-dialog-actions')));
  assert(!!findByClass(getPage(), 'datetime-dialog-backdrop'), 'Done refuses a date out of range');
  await tap(button('Cancel', byClass('datetime-dialog-actions')));

  console.log('\n=== LineChart variants ===');
  const markup: string[] = [];
  const collect = (el: MockEl): void => {
    if (el.type === 'svg') markup.push(String(el.attrs['content']));
    el.children.forEach(collect);
  };
  collect(getPage());
  assert(markup.length === 2 && markup.every((svg) => svg.includes('<path')), 'both draw a path');
  assert(markup[0] !== markup[1], 'and a step curve is not a straight one');

  console.log('\n=== Destroying the surface ===');
  app.destroy();
  instance.store().push([{ version: V, updateDataModel: { surfaceId: 's', path: '/level', value: 1 } }] as never[]);
  await settle();
  assert(app.destroyed, 'a push after it is gone does nothing');

  console.log('\n✅ All A2UI interaction assertions passed.\n');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
