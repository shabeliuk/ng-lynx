/**
 * Dogfood harness for the public `ng-lynx/testing` API.
 *
 * Every other harness drives the runtime through the low-level mock directly;
 * this one goes through `renderLynxComponent()` exactly the way a user's
 * Vitest/Jest test would, and asserts the fixture surface:
 *
 *  - render → tree queries (`findText` / `findByClass` / `tree`)
 *  - `fire()` delivers an event through the real sign registry and waits for
 *    the re-render
 *  - `fire()` on an element with no listener throws (instead of silently
 *    passing a test that never ran its handler), and bubbles to the nearest
 *    ancestor that has one
 *  - `getByText` / `queryByText` / `getAllByText` (string, RegExp, substring,
 *    innermost match, errors with the tree) and `within()`
 *  - direct state mutation + `stable()` re-renders
 *  - `destroy()` then a second `renderLynxComponent()` in the same process
 *    works (the documented sequential-test pattern)
 *
 * Run with: `npm run verify:testing`.
 */
import '@angular/compiler';

import { Component, inject, Injectable, NO_ERRORS_SCHEMA, signal } from '@angular/core';

import 'ng-lynx/main-thread';
import { assert, renderLynxComponent, renderLynxHook, screen, textContent, within } from 'ng-lynx/testing';

@Component({
  selector: 'app-shop',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <view class="shop">
      @for (item of items; track item.name) {
        <view class="card">
          <text class="name">{{ item.name }}</text>
          <view class="buy" (tap)="bought.set(item.name)">
            <text>Buy</text>
          </view>
        </view>
      }
      <text class="total">Total: <inline-text>{{ bought() || 'nothing' }}</inline-text></text>
    </view>
  `,
})
export class ShopComponent {
  readonly items = [{ name: 'Apple' }, { name: 'Pear' }];
  readonly bought = signal('');
}

@Component({
  selector: 'app-root',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <view class="app">
      <view class="btn" (tap)="inc()">
        <text class="count">Count: {{ count() }}</text>
      </view>
      <view class="idle"></view>
    </view>
  `,
})
export class CounterComponent {
  readonly count = signal(0);
  inc(): void {
    this.count.update((n) => n + 1);
  }
}

@Component({
  selector: 'app-form',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <view class="form">
      <text accessibility-traits="header">Sign in</text>
      <input data-testid="email" placeholder="Email address" [value]="email()" />
      <textarea placeholder="Notes" value="hello there"></textarea>
      <view accessibility-traits="button" accessibility-label="Send the form" data-testid="send" (tap)="sent.set(true)">
        <text>Go</text>
      </view>
      <view accessibility-traits="button" accessibility-element="false"><text>Hidden one</text></view>
      <image src="a.png" accessibility-label="Profile photo" />
      <list class="results"></list>
      @if (sent()) {
        <text class="done">Sent!</text>
      }
      @if (later()) {
        <text class="later">Arrived late</text>
      }
    </view>
  `,
})
export class FormComponent {
  readonly email = signal('ada@example.com');
  readonly sent = signal(false);
  readonly later = signal(false);
  constructor() {
    setTimeout(() => this.later.set(true), 120);
  }
}

@Injectable({ providedIn: 'root' })
class Counter {
  readonly n = signal(1);
}

@Component({
  selector: 'app-root',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  template: `<view class="second"><text>Second app</text></view>`,
})
export class SecondComponent {}

async function main(): Promise<void> {
  console.log('\n=== renderLynxComponent + queries ===');
  const fixture = await renderLynxComponent(CounterComponent);
  assert(fixture.findText('Count: 0') != null, 'initial render queried via findText');
  assert(fixture.findByClass('btn') != null, 'findByClass finds the element');
  assert(fixture.tree().includes('<view .btn'), 'tree() prints the native tree');

  console.log('\n=== fire() delivers events and settles ===');
  await fixture.fire(fixture.findByClass('btn'), 'tap', { detail: { x: 1, y: 1 } });
  assert(fixture.findText('Count: 1') != null, 'tap handler ran and view updated');

  console.log('\n=== fire() on an unbound element throws ===');
  let threw = false;
  try {
    await fixture.fire(fixture.findByClass('idle'), 'tap');
  } catch {
    threw = true;
  }
  assert(threw, "fire() rejected for an element with no 'tap' listener");

  console.log('\n=== direct state mutation + stable() ===');
  fixture.instance.count.set(41);
  await fixture.stable();
  assert(fixture.findText('Count: 41') != null, 'signal write re-rendered after stable()');

  console.log('\n=== text queries, within(), and fire() bubbling ===');
  fixture.destroy();
  const shop = await renderLynxComponent(ShopComponent);
  assert(shop.getByText('Apple').type === 'text', 'getByText returns the <text> element');
  assert(shop.getAllByText('Buy').length === 2, 'getAllByText finds both buttons');
  assert(shop.queryByText('Banana') === null, 'queryByText is null when nothing matches');
  assert(shop.getByText(/^Pea/).type === 'text', 'getByText takes a RegExp');
  assert(shop.getByText('appl', { exact: false }) != null, 'exact: false matches a case-insensitive substring');
  assert(shop.getByText('nothing').type === 'inline-text', 'the innermost element matches, not the <text> around it');
  assert(textContent(shop.findByClass('total')!) === 'Total: nothing', 'textContent joins nested text');
  let threwOnTwo = '';
  try {
    shop.getByText('Buy');
  } catch (err) {
    threwOnTwo = (err as Error).message;
  }
  assert(threwOnTwo.includes('2 elements show "Buy"') && threwOnTwo.includes('<view'), 'getByText throws on two matches, with the tree');
  let threwOnNone = '';
  try {
    shop.getByText('Banana');
  } catch (err) {
    threwOnNone = (err as Error).message;
  }
  assert(threwOnNone.includes('no element shows "Banana"'), 'getByText throws when nothing matches');
  const pear = shop.findAllByClass('card')[1]!;
  await shop.fire(within(pear).getByText('Buy'), 'tap');
  assert(textContent(shop.findByClass('total')!) === 'Total: Pear', 'fire() on the <text> bubbled to its button, scoped by within()');
  assert(shop.getAllByText('Pear').length === 2, 'both "Pear"s are found now: the card and the total');
  shop.destroy();

  console.log('\n=== role, label, placeholder, value and test id queries ===');
  const form = await renderLynxComponent(FormComponent);
  assert(form.getByRole('heading').type === 'text', 'getByRole: `header` is a heading');
  assert(form.getAllByRole('textbox').length === 2, 'getAllByRole: <input> and <textarea> are textboxes');
  assert(form.getByRole('button', { name: 'Send the form' }).type === 'view', 'getByRole with a name: the accessibility-label wins over the text');
  assert(form.getByRole('button', { name: 'FORM', exact: false }).dataset?.['testid'] === 'send', 'a name can match as a case-insensitive substring');
  assert(form.getAllByRole('button').length === 1, 'only the visible button counts');
  assert(form.queryByRole('button', { name: 'Hidden one' }) === null, 'getByRole skips accessibility-element="false"');
  assert(form.getByRole('button', { name: 'Hidden one', hidden: true }).type === 'view', 'hidden: true finds it');
  assert(form.getByRole('img').attrs['accessibility-label'] === 'Profile photo', 'getByRole: <image> is an img');
  assert(form.getByRole('list').type === 'list', 'getByRole: <list> is a list');
  assert(form.getByLabelText('Profile photo').type === 'image', 'getByLabelText reads accessibility-label');
  assert(form.getByLabelText(/photo/i).type === 'image', 'getByLabelText takes a RegExp');
  assert(form.getByPlaceholderText('Email address').type === 'input', 'getByPlaceholderText');
  assert(form.getByPlaceholderText('notes', { exact: false }).type === 'textarea', 'getByPlaceholderText: a substring, any case');
  assert(form.getByDisplayValue('ada@example.com').dataset?.['testid'] === 'email', 'getByDisplayValue: <input>');
  assert(form.getByDisplayValue('hello there').type === 'textarea', 'getByDisplayValue: <textarea>');
  assert(form.getByTestId('email').type === 'input', 'getByTestId reads data-testid');
  assert(form.queryByTestId('nope') === null, 'queryByTestId is null when nothing matches');
  let noRole = '';
  try {
    form.getByRole('slider');
  } catch (err) {
    noRole = (err as Error).message;
  }
  assert(noRole.includes('no element has the role "slider"') && noRole.includes('<view'), 'getByRole throws with the tree');
  form.instance.email.set('grace@example.com');
  await form.stable();
  assert(form.getByDisplayValue('grace@example.com').dataset?.['testid'] === 'email', 'the value follows a signal');

  console.log('\n=== findBy, waitFor, screen, debug ===');
  assert(form.queryByText('Arrived late') === null, 'the late text is not there yet');
  assert((await form.findByText('Arrived late')).type === 'text', 'findByText waits for it');
  let timedOut = '';
  try {
    await form.findByText('Never', { timeout: 150, interval: 20 });
  } catch (err) {
    timedOut = (err as Error).message;
  }
  assert(timedOut.includes('no element shows "Never"'), 'findByText rejects with the query error after the timeout');
  await form.fire(form.getByTestId('send'), 'tap');
  assert((await screen.findByText('Sent!')).type === 'text', 'screen follows the rendered page');
  assert(screen.getByRole('heading').type === 'text', 'screen has the sync queries too');
  const waited = await form.waitFor(() => {
    if (!form.instance.sent()) throw new Error('not yet');
    return 42;
  });
  assert(waited === 42, 'waitFor returns what the callback returned');
  const logged: string[] = [];
  const realLog = console.log;
  console.log = (...args: unknown[]) => void logged.push(args.join(' '));
  form.debug(form.getByTestId('send'));
  console.log = realLog;
  assert(logged.join('\n').includes('<view'), 'debug() prints the tree');
  form.destroy();

  console.log('\n=== renderLynxHook ===');
  const hook = await renderLynxHook(() => inject(Counter), { providers: [Counter] });
  assert(hook.result.n() === 1, 'the hook ran in an injection context and returned the service');
  hook.result.n.set(5);
  await hook.stable();
  assert(hook.run(() => inject(Counter)).n() === 5, 'run() reaches the same injector');
  hook.destroy();

  console.log('\n=== destroy + second render in one process ===');
  const second = await renderLynxComponent(SecondComponent);
  assert(second.findText('Second app') != null, 'sequential render works after destroy()');
  second.destroy();

  console.log('\n✅ All testing-package assertions passed — ng-lynx/testing works.\n');
}

main().catch((err) => {
  console.error('\n❌ Testing-package verification failed:\n', err);
  process.exit(1);
});
