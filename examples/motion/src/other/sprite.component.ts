import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * Frame-by-frame and text motion: a sprite strip stepped with `steps()`, a ticking
 * second hand, a typewriter and a count-up (Background-Thread signals — coarse
 * updates are fine there), an odometer made of CSS transitions, and a letter wave.
 */
@Component({
  selector: 'o-sprite',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Sprites & text" family="Other">
      <demo-case title="Sprite strip with steps(8)" note="Eight frames in a row behind a one-frame window, stepped with steps(8). On iOS and Android steps() runs as linear, so the strip slides and shows half frames." status="no">
        <view class="row">
          <view class="spr-window">
            <view class="spr-strip">
              @for (f of moon; track $index) {
                <text class="spr-frame">{{ f }}</text>
              }
            </view>
          </view>
          <view class="spr-window">
            <view class="spr-strip spr-strip-fast">
              @for (f of runner; track $index) {
                <text class="spr-frame">{{ f }}</text>
              }
            </view>
          </view>
        </view>
      </demo-case>

      <demo-case title="Sprite strip with hold-stop keyframes" note="The Lynx way: each frame is held from n·12.5% to n·12.5% + 12.4%, then hops to the next in 0.1% of the cycle. Linear timing, no steps()." status="ok">
        <view class="row">
          <view class="spr-window">
            <view class="spr-strip spr-strip-held">
              @for (f of moon; track $index) {
                <text class="spr-frame">{{ f }}</text>
              }
            </view>
          </view>
          <view class="spr-window">
            <view class="spr-strip spr-strip-held spr-strip-fast">
              @for (f of runner; track $index) {
                <text class="spr-frame">{{ f }}</text>
              }
            </view>
          </view>
        </view>
      </demo-case>

      <demo-case title="Ticking clock: rotate with steps(60)" note="The second hand should jump 6° a second. steps(60) runs as linear: measured on Android, it glides about 6° a second without a stop." status="no">
        <view class="spr-clock">
          <view class="spr-hand spr-minute"></view>
          <view class="spr-hand spr-second"></view>
          <view class="spr-pin"></view>
        </view>
      </demo-case>

      <demo-case title="Ticking clock: a signal ticks the second hand" note="The Lynx way: a 1s timer bumps a signal, [style.transform] sets the angle, and a short overshooting transition gives the tick." status="ok">
        <view class="spr-clock">
          <view class="spr-hand spr-minute"></view>
          <view class="spr-hand spr-second spr-second-tick" [style.transform]="'rotate(' + seconds() * 6 + 'deg)'"></view>
          <view class="spr-pin"></view>
        </view>
      </demo-case>

      <demo-case title="Typewriter" note="A signal adds one character every 45ms: that works. Blue caret: the 0% / 50% / 100% blink with step-end never goes off. Yellow caret: the same blink with hold-stop keyframes and linear timing blinks." status="partial">
        <view class="spr-type-row">
          <text class="spr-type">{{ typed() }}</text>
          <view class="spr-caret"></view>
          <view class="spr-caret spr-caret-held"></view>
        </view>
        <view class="row"><view class="btn" (tap)="type()"><text class="btn-label">Type again</text></view></view>
      </demo-case>

      <demo-case title="Count-up and odometer" note="Left: a number eased by a 30ms timer. Right: one column of digits per place, each moved by a transform transition." status="ok">
        <view class="row spr-count-row">
          <text class="spr-count">{{ count() }}</text>
          <view class="spr-odo">
            @for (d of digits(); track $index) {
              <view class="spr-odo-col">
                <view class="spr-odo-strip" [style.transform]="'translateY(' + (-d * 40) + 'px)'">
                  @for (n of tenDigits; track n) {
                    <text class="spr-odo-digit">{{ n }}</text>
                  }
                </view>
              </view>
            }
          </view>
        </view>
        <view class="row"><view class="btn" (tap)="countTo()"><text class="btn-label">New total</text></view></view>
      </demo-case>

      <demo-case title="Letter wave" note="One <text> per letter, the same bounce, animation-delay bound per index." status="ok">
        <view class="spr-wave">
          @for (ch of letters; track $index) {
            <text class="spr-letter" [style.animation-delay]="$index * 70 + 'ms'">{{ ch }}</text>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherSpriteDemo {
  protected readonly moon = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
  protected readonly runner = ['🐣', '🐥', '🐤', '🐔', '🍳', '🥚', '🐣', '🐥'];
  protected readonly tenDigits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly letters = 'MOTION LAB'.split('');
  protected readonly typed = signal('');
  protected readonly count = signal(0);
  protected readonly digits = signal([0, 0, 0, 0]);
  /** Counts up forever, so the angle never wraps back through 0°. */
  protected readonly seconds = signal(0);
  private timers: ReturnType<typeof setInterval>[] = [];
  private readonly sentence = 'Lynx draws it, Angular decides it, the threads keep it smooth.';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach((timer) => clearInterval(timer)));
    this.type();
    this.countTo();
    this.timers.push(setInterval(() => this.seconds.update((s) => s + 1), 1000));
  }

  protected type(): void {
    let i = 0;
    this.typed.set('');
    const t = setInterval(() => {
      i++;
      this.typed.set(this.sentence.slice(0, i));
      if (i >= this.sentence.length) clearInterval(t);
    }, 45);
    this.timers.push(t);
  }

  protected countTo(): void {
    const target = Math.floor(1000 + Math.random() * 8999);
    const from = this.count();
    const start = Date.now();
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 1200);
      const eased = 1 - Math.pow(1 - p, 3);
      this.count.set(Math.round(from + (target - from) * eased));
      if (p >= 1) clearInterval(t);
    }, 30);
    this.timers.push(t);
    this.digits.set(String(target).padStart(4, '0').split('').map(Number));
  }
}
