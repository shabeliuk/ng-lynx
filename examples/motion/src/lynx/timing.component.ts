import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

interface Lane {
  label: string;
  cls: string;
}

/**
 * Every `animation-*` sub-property side by side: one dot per lane runs the same
 * keyframes (left → right) and only the property under test differs. "Replay"
 * re-creates the lanes (an `@for` over a key), which restarts their animations.
 */
@Component({
  selector: 'l-timing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Timing matrix" family="Lynx">
      <view class="row">
        <view class="btn" (tap)="run.set(run() + 1)"><text class="btn-label">Replay all</text></view>
        <view class="btn" [class.btn-on]="paused()" (tap)="paused.set(!paused())">
          <text class="btn-label">{{ paused() ? 'Resume (play-state)' : 'Pause (play-state)' }}</text>
        </view>
      </view>
      @for (key of [run()]; track key) {
        @for (group of groups; track group.title) {
          <demo-case [title]="group.title" [note]="group.note" status="test">
            @for (lane of group.lanes; track lane.cls) {
              <view class="lm-lane">
                <text class="lm-label">{{ lane.label }}</text>
                <view class="lm-track">
                  <view class="lm-dot {{ lane.cls }}" [class.lm-paused]="paused()"></view>
                </view>
              </view>
            }
          </demo-case>
        }
      }
    </demo-page>
  `,
})
export class LynxTimingDemo {
  protected readonly run = signal(0);
  protected readonly paused = signal(false);
  protected readonly groups: { title: string; note: string; lanes: Lane[] }[] = [
    {
      title: 'animation-timing-function',
      note: '2s, infinite. steps() is not in the Lynx docs.',
      lanes: [
        { label: 'linear', cls: 'lm-linear' },
        { label: 'ease', cls: 'lm-ease' },
        { label: 'ease-in', cls: 'lm-ease-in' },
        { label: 'ease-out', cls: 'lm-ease-out' },
        { label: 'ease-in-out', cls: 'lm-ease-in-out' },
        { label: 'cubic-bezier back', cls: 'lm-back' },
        { label: 'cubic-bezier .91,.03,.94,.11', cls: 'lm-sharp' },
        { label: 'steps(5)', cls: 'lm-steps' },
        { label: 'steps(5, start)', cls: 'lm-steps-start' },
        { label: 'step-end', cls: 'lm-step-end' },
      ],
    },
    {
      title: 'animation-direction',
      note: '1.5s linear infinite.',
      lanes: [
        { label: 'normal', cls: 'lm-dir-normal' },
        { label: 'reverse', cls: 'lm-dir-reverse' },
        { label: 'alternate', cls: 'lm-dir-alternate' },
        { label: 'alternate-reverse', cls: 'lm-dir-alt-reverse' },
      ],
    },
    {
      title: 'animation-fill-mode',
      note: 'Keyframes go 60px → 240px, with a 1s delay and one run. The dot rests at 0 without fill.',
      lanes: [
        { label: 'none', cls: 'lm-fill-none' },
        { label: 'forwards', cls: 'lm-fill-forwards' },
        { label: 'backwards', cls: 'lm-fill-backwards' },
        { label: 'both', cls: 'lm-fill-both' },
      ],
    },
    {
      title: 'animation-iteration-count',
      note: '800ms each, alternate.',
      lanes: [
        { label: '1', cls: 'lm-iter-1' },
        { label: '2', cls: 'lm-iter-2' },
        { label: '3.5', cls: 'lm-iter-35' },
        { label: 'infinite', cls: 'lm-iter-inf' },
      ],
    },
    {
      title: 'animation-delay',
      note: 'Same 2s run, started later — and a negative delay, which starts part-way through.',
      lanes: [
        { label: '0', cls: 'lm-delay-0' },
        { label: '500ms', cls: 'lm-delay-500' },
        { label: '1s', cls: 'lm-delay-1000' },
        { label: '-1s', cls: 'lm-delay-neg' },
      ],
    },
    {
      title: 'Longhands vs shorthand',
      note: 'The same animation written as the shorthand and as eight longhands.',
      lanes: [
        { label: 'shorthand', cls: 'lm-short' },
        { label: 'longhands', cls: 'lm-long' },
      ],
    },
  ];
}
