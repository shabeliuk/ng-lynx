import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LynxObject } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { springKeyframes, type SpringConfig } from '../shared/spring.js';

/**
 * lynx-examples `keyframe_spring`: a spring sampled into ~60 percentage stops of
 * `scale()`, played `4s linear forwards`. The second case computes the same kind
 * of keyframes at runtime, for any stiffness and damping, and plays them with
 * `animate()`.
 */
@Component({
  selector: 'l-spring-kf',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Keyframe spring" family="Lynx">
      <demo-case title="keyframe_spring (the original)" note="Tap the box: the class goes on, and comes off at animationend so the next tap replays it. The original takes it off after 800 ms." status="test">
        <view class="ls-stage">
          <view class="ls-box" [class.ls-animate]="playing()" (tap)="replay()" (animationend)="playing.set(false)">
            <text class="ls-box-text">Click Me!</text>
          </view>
        </view>
      </demo-case>
      <demo-case title="Generated spring keyframes + animate()" note="springKeyframes() solves a damped spring and samples it into 60 keyframes; animate() plays them with linear easing." status="test">
        <view class="row">
          @for (preset of presets; track preset.name) {
            <view class="btn" [class.btn-on]="preset === chosen()" (tap)="chosen.set(preset)">
              <text class="btn-label">{{ preset.name }}</text>
            </view>
          }
        </view>
        <view class="ls-track">
          <view id="ls-ball" class="ls-ball" (tap)="fling()"></view>
        </view>
        <view class="row">
          <view class="btn" (tap)="fling()"><text class="btn-label">Spring across</text></view>
          <view class="btn" (tap)="pop()"><text class="btn-label">Spring scale</text></view>
        </view>
        <text class="mono">{{ info() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class LynxSpringKeyframesDemo {
  private readonly lynx = inject(LynxObject);
  protected readonly playing = signal(false);
  protected readonly presets: (SpringConfig & { name: string })[] = [
    { name: 'gentle', stiffness: 120, damping: 14 },
    { name: 'wobbly', stiffness: 180, damping: 8 },
    { name: 'stiff', stiffness: 400, damping: 30 },
    { name: 'slow', stiffness: 40, damping: 10 },
  ];
  protected readonly chosen = signal(this.presets[1]!);
  protected readonly info = signal('');
  private across = false;

  protected replay(): void {
    if (this.playing()) {
      this.playing.set(false);
      setTimeout(() => this.playing.set(true), 16);
    } else {
      this.playing.set(true);
    }
  }

  protected fling(): void {
    const from = this.across ? 240 : 0;
    const to = this.across ? 0 : 240;
    this.across = !this.across;
    const { keyframes, duration } = springKeyframes(this.chosen(), (v) => ({
      transform: `translateX(${(from + (to - from) * v).toFixed(1)}px)`,
    }));
    this.play(keyframes, duration);
  }

  protected pop(): void {
    const { keyframes, duration } = springKeyframes(this.chosen(), (v) => ({
      transform: `translateX(${this.across ? 240 : 0}px) scale(${(0.3 + 0.7 * v).toFixed(3)})`,
    }));
    this.play(keyframes, duration);
  }

  private play(keyframes: Record<string, string | number>[], duration: number): void {
    this.lynx
      .getElementById('ls-ball')
      ?.animate(keyframes, { duration, easing: 'linear', fill: 'forwards', name: `ls-${Date.now()}` });
    this.info.set(`${keyframes.length} keyframes, ${duration} ms`);
  }
}
