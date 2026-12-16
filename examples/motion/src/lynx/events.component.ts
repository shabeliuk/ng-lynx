import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS, type LynxAnimationEvent, type LynxTransitionEvent } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * Every animation and transition event Lynx fires, logged with its payload.
 * Angular binds them like any other event: `(animationstart)`, `(animationend)`, ...
 */
@Component({
  selector: 'l-events',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Animation events" family="Lynx">
      <demo-case title="animationstart / iteration / end / cancel" note="Start runs 3 iterations of 700ms. Cancel removes the class mid-run." status="test">
        <view class="row">
          <view class="btn" (tap)="startAnim()"><text class="btn-label">Start</text></view>
          <view class="btn" (tap)="animOn.set(false)"><text class="btn-label">Cancel</text></view>
        </view>
        <view
          class="le-box"
          [class.le-run]="animOn()"
          (animationstart)="log('animationstart', $event)"
          (animationiteration)="log('animationiteration', $event)"
          (animationend)="log('animationend', $event); animOn.set(false)"
          (animationcancel)="log('animationcancel', $event)"
        ></view>
      </demo-case>
      <demo-case title="transitionstart / end / cancel" note="Toggle runs a 1.2s transition; toggle again mid-way to interrupt it." status="test">
        <view class="row">
          <view class="btn" (tap)="moved.set(!moved())"><text class="btn-label">Toggle</text></view>
        </view>
        <view
          class="le-slide"
          [class.le-slide-on]="moved()"
          (transitionstart)="log('transitionstart', $event)"
          (transitionend)="log('transitionend', $event)"
          (transitioncancel)="log('transitioncancel', $event)"
        ></view>
      </demo-case>
      <demo-case title="Event log" note="Newest first, with the payload's animation_name / animation_type." status="test">
        <view class="row">
          <view class="btn" (tap)="lines.set([])"><text class="btn-label">Clear</text></view>
        </view>
        @for (line of lines(); track $index) {
          <text class="mono">{{ line }}</text>
        }
      </demo-case>
    </demo-page>
  `,
})
export class LynxEventsDemo {
  protected readonly animOn = signal(false);
  protected readonly moved = signal(false);
  protected readonly lines = signal<string[]>([]);
  private readonly t0 = Date.now();

  protected startAnim(): void {
    if (this.animOn()) {
      this.animOn.set(false);
      setTimeout(() => this.animOn.set(true), 16);
    } else {
      this.animOn.set(true);
    }
  }

  protected log(type: string, event: LynxAnimationEvent | LynxTransitionEvent): void {
    const name = (event as LynxAnimationEvent).animation_name ?? event.detail?.['animation_name' as never] ?? '';
    const kind = event.animation_type ?? '';
    const at = ((Date.now() - this.t0) / 1000).toFixed(2);
    this.lines.update((lines) => [`${at}s ${type} ${String(name)} ${kind}`.trim(), ...lines].slice(0, 14));
  }
}
