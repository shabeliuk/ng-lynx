import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

type Handle = { play(): void; pause(): void; cancel(): void };

/**
 * angular.dev "Programmatic control": `Element.getAnimations()` then
 * `pause()` / `play()` / `reverse()`. The probe shows which browser animation APIs
 * the Background Thread has; the player is the Lynx replacement, built on the
 * handle `animate()` returns.
 */
@Component({
  selector: 'a-programmatic',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Programmatic control" family="Angular">
      <demo-case title="What the Background Thread has" note="None of these exist on the Background Thread on iOS or Android: no document, getAnimations, startViewTransition, getComputedStyle, requestAnimationFrame (not even lynx.requestAnimationFrame), Element or matchMedia. So Angular's animate.enter/leave stay inert, and so does anything in the guide that reaches for them." status="no">
        @for (line of probe; track line) {
          <text class="mono">{{ line }}</text>
        }
      </demo-case>

      <demo-case title="A player on animate()" note="Play, pause, cancel come from the handle. Reverse and seek-to-start re-create the animation with direction reverse." status="ok">
        <view class="prog-track"><view id="prog-bar" class="prog-bar"></view></view>
        <view class="row">
          <view class="toggle-btn" (tap)="start('normal')"><text class="toggle-btn-text">▶ Start</text></view>
          <view class="toggle-btn" (tap)="handle?.pause(); state.set('paused')"><text class="toggle-btn-text">❚❚</text></view>
          <view class="toggle-btn" (tap)="handle?.play(); state.set('playing')"><text class="toggle-btn-text">▶</text></view>
          <view class="toggle-btn" (tap)="start('reverse')"><text class="toggle-btn-text">◀ Reverse</text></view>
          <view class="toggle-btn" (tap)="handle?.cancel(); state.set('cancelled')"><text class="toggle-btn-text">■</text></view>
        </view>
        <text class="mono">{{ state() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class AngularProgrammaticDemo {
  private readonly lynx = inject(LynxObject);
  protected handle: Handle | undefined;
  protected readonly state = signal('idle');
  protected readonly probe = probeApis();

  protected start(direction: 'normal' | 'reverse'): void {
    this.handle?.cancel();
    this.handle = this.lynx.getElementById('prog-bar')?.animate(
      [{ width: '0%', 'background-color': '#4cc9f0' }, { width: '100%', 'background-color': '#f72585' }],
      { duration: 3000, direction, fill: 'forwards', easing: 'linear', name: `prog-${Date.now()}` },
    ) as Handle | undefined;
    this.state.set(`playing ${direction}`);
  }
}

function probeApis(): string[] {
  const g = globalThis as Record<string, unknown>;
  const doc = g['document'] as Record<string, unknown> | undefined;
  const has = (value: unknown) => (value === undefined ? 'missing' : typeof value);
  return [
    `document: ${has(doc)}`,
    `document.documentElement.getAnimations: ${has((doc?.['documentElement'] as Record<string, unknown> | undefined)?.['getAnimations'])}`,
    `document.startViewTransition: ${has(doc?.['startViewTransition'])}`,
    `getComputedStyle: ${has(g['getComputedStyle'])}`,
    `requestAnimationFrame: ${has(g['requestAnimationFrame'])}`,
    `Element: ${has(g['Element'])}`,
    `matchMedia: ${has(g['matchMedia'])}`,
    `lynx.requestAnimationFrame: ${has((g['lynx'] as Record<string, unknown> | undefined)?.['requestAnimationFrame'])}`,
  ];
}
