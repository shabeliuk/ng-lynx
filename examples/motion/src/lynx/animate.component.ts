import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LynxMainThread, LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import type { MainThreadAnimation, WorkletContext } from 'ng-lynx/worklet';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/** lynx-examples `animate` / `animate_mt`: a square path with a sharp ease on two sides. */
const SQUARE_PATH: Record<string, string>[] = [
  { transform: 'translate(0%, 0%) rotate(0deg)', 'animation-timing-function': 'linear' },
  { transform: 'translate(200px, 0%) rotate(90deg)', 'animation-timing-function': 'cubic-bezier(.91,.03,.94,.11)' },
  { transform: 'translate(200px, 100%) rotate(180deg)', 'animation-timing-function': 'linear' },
  { transform: 'translate(0%, 100%) rotate(270deg)', 'animation-timing-function': 'cubic-bezier(.91,.03,.94,.11)' },
  { transform: 'translate(0%, 0%) rotate(360deg)' },
];

type Handle = { play(): void; pause(): void; cancel(): void };

/**
 * `element.animate(keyframes, options)` three ways:
 * from the Background Thread through `LynxObject.getElementById` (the `animate`
 * example), from a `'main thread'` tap handler on `ctx.element` (`animate_mt`), and
 * with the percentage-keyed keyframe object.
 */
@Component({
  selector: 'l-animate',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxMainThread],
  template: `
    <demo-page title="animate() API" family="Lynx">
      <demo-case title="Background Thread: getElementById().animate()" note="5 keyframes, per-keyframe animation-timing-function, 5000ms, iterations Infinity. Tap the square or Start." status="ok">
        <view class="lan-stage">
          <view id="lan-bg" class="lan-box" (tap)="startBg()"></view>
        </view>
        <view class="row">
          <view class="btn" (tap)="startBg()"><text class="btn-label">Start</text></view>
          <view class="btn" (tap)="bg?.pause(); state.set('paused')"><text class="btn-label">Pause</text></view>
          <view class="btn" (tap)="bg?.play(); state.set('playing')"><text class="btn-label">Play</text></view>
          <view class="btn" (tap)="bg?.cancel(); state.set('cancelled')"><text class="btn-label">Cancel</text></view>
        </view>
        <text class="mono">state: {{ state() }}</text>
      </demo-case>

      <demo-case title="Main Thread: ctx.element.animate()" note="The same keyframes from a 'main thread' tap handler — no Background-Thread round trip. Tap the square." status="ok">
        <view class="lan-stage">
          <view class="lan-box lan-box-mt" [lynxMainThread]="{ tap: startMt }"></view>
        </view>
      </demo-case>

      <demo-case title="Keyframes as a percentage object" note="{ '0%', '50%', '100%' } with transform and left, delay 300, direction alternate, fill both, iterations 4." status="ok">
        <view class="lan-stage">
          <view id="lan-obj" class="lan-box lan-box-obj" (tap)="startObject()"></view>
        </view>
        <view class="row"><view class="btn" (tap)="startObject()"><text class="btn-label">Run</text></view></view>
      </demo-case>

      <demo-case title="animate() vs a CSS animation" note="The circle spins by CSS. animate() a pulse on it: the docs say the later one wins." status="ok">
        <view class="lan-stage lan-center">
          <view id="lan-css" class="lan-spinner"></view>
        </view>
        <view class="row"><view class="btn" (tap)="override()"><text class="btn-label">animate() over it</text></view></view>
      </demo-case>

      <demo-case title="Every easing name in options" note="One run each, 1200ms, options.easing set to the name. Here ease is a real curve (unlike CSS, where it runs as linear), but steps(4) still runs as linear on Android." status="partial">
        @for (easing of easings; track easing; let i = $index) {
          <view class="lm-lane">
            <text class="lm-label">{{ easing }}</text>
            <view class="lm-track"><view class="lm-dot lan-plain" [id]="'lan-e' + i"></view></view>
          </view>
        }
        <view class="row"><view class="btn" (tap)="runEasings()"><text class="btn-label">Run all</text></view></view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxAnimateDemo {
  private readonly lynx = inject(LynxObject);
  protected bg: Handle | undefined;
  protected readonly state = signal('idle');
  protected readonly easings = ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-bezier(0.34, 1.56, 0.64, 1)', 'steps(4)'];

  protected startBg(): void {
    this.bg?.cancel();
    this.bg = this.lynx.getElementById('lan-bg')?.animate(SQUARE_PATH, {
      name: 'js-animation-1',
      duration: 5000,
      iterations: Infinity,
      easing: 'linear',
    }) as Handle | undefined;
    this.state.set(this.bg ? 'playing' : 'no element');
  }

  protected readonly startMt = (ctx: WorkletContext) => {
    'main thread';
    const anim: MainThreadAnimation = ctx.element.animate(
      [
        { transform: 'translate(0%, 0%) rotate(0deg)', 'animation-timing-function': 'linear' },
        { transform: 'translate(200px, 0%) rotate(90deg)', 'animation-timing-function': 'cubic-bezier(.91,.03,.94,.11)' },
        { transform: 'translate(200px, 100%) rotate(180deg)', 'animation-timing-function': 'linear' },
        { transform: 'translate(0%, 100%) rotate(270deg)', 'animation-timing-function': 'cubic-bezier(.91,.03,.94,.11)' },
        { transform: 'translate(0%, 0%) rotate(360deg)' },
      ],
      { name: 'animation-1', duration: 5000, iterations: Infinity, easing: 'linear' },
    );
    void anim;
  };

  protected startObject(): void {
    this.lynx.getElementById('lan-obj')?.animate(
      {
        '0%': { transform: 'translateX(0px) scale(1)', left: '0px' },
        '50%': { transform: 'translateX(60px) scale(1.4)', left: '40px' },
        '100%': { transform: 'translateX(120px) scale(1)', left: '80px' },
      } as never,
      { duration: 900, delay: 300, iterations: 4, direction: 'alternate', // ng-lynx 1.2's LynxAnimationOptions types fill without 'both', which Lynx documents.
        fill: 'both' as 'forwards', easing: 'ease-in-out', name: `obj-${Date.now()}` },
    );
  }

  protected override(): void {
    this.lynx.getElementById('lan-css')?.animate(
      [{ transform: 'scale(1)', 'background-color': '#4cc9f0' }, { transform: 'scale(1.6)', 'background-color': '#f72585' }, { transform: 'scale(1)', 'background-color': '#4cc9f0' }],
      { duration: 1200, iterations: 2, name: `pulse-${Date.now()}` },
    );
  }

  protected runEasings(): void {
    this.easings.forEach((easing, i) => {
      this.lynx.getElementById(`lan-e${i}`)?.animate([{ transform: 'translateX(0px)' }, { transform: 'translateX(220px)' }], {
        duration: 1200,
        easing,
        fill: 'forwards',
        name: `e${i}-${Date.now()}`,
      });
    });
  }
}
