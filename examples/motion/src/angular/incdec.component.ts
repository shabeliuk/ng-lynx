import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { LYNX_ELEMENTS, type LynxAnimationEvent } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * angular.dev "Animating increment and decrement". As written it reaches for
 * `nativeElement.classList` and `addEventListener('animationend')`, which a Lynx
 * element doesn't have; the first case tries it and shows what happens. The second
 * is the same animation with a class binding and an `(animationend)` binding.
 */
@Component({
  selector: 'a-incdec',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Increment / decrement" family="Angular">
      <demo-case title="As written: classList + addEventListener" note="modify(n) adds .increment / .decrement through nativeElement.classList, as the guide writes it. Lynx elements have no classList (or addEventListener) on the Background Thread, so nothing animates on iOS or Android." status="no">
        <view class="incdec-section">
          <text #el class="incdec-number">NUMBER {{ num1() }}</text>
          <view class="incdec-controls">
            <view class="incdec-button" (tap)="modifyAsWritten(1)"><text class="incdec-button-text">+</text></view>
            <view class="incdec-button" (tap)="modifyAsWritten(-1)"><text class="incdec-button-text">-</text></view>
          </view>
        </view>
        <text class="mono">{{ asWrittenLog() }}</text>
      </demo-case>

      <demo-case title="Lynx way: [class] + (animationend)" note="The same 300ms keyframes; a signal holds which class is on, and (animationend) clears it. The engine puts animation_name in event.detail, not on the event where ng-lynx's LynxAnimationEvent types it." status="ok">
        <view class="incdec-section">
          <text
            class="incdec-number"
            [class.increment]="dir() === 1"
            [class.decrement]="dir() === -1"
            (animationend)="onEnd($event)"
          >NUMBER {{ num2() }}</text>
          <view class="incdec-controls">
            <view class="incdec-button" (tap)="modify(1)"><text class="incdec-button-text">+</text></view>
            <view class="incdec-button" (tap)="modify(-1)"><text class="incdec-button-text">-</text></view>
          </view>
        </view>
        <text class="mono">last animationend: {{ lastEnd() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class AngularIncDecDemo {
  protected readonly num1 = signal(0);
  protected readonly num2 = signal(0);
  protected readonly dir = signal(0);
  protected readonly asWrittenLog = signal('');
  protected readonly lastEnd = signal('—');
  private readonly el = viewChild<ElementRef>('el');

  protected modifyAsWritten(n: number): void {
    const targetClass = n > 0 ? 'increment' : 'decrement';
    this.num1.update((v) => v + n);
    try {
      const native = this.el()?.nativeElement as { classList?: { add(c: string): void } } | undefined;
      if (!native?.classList) {
        this.asWrittenLog.set(`nativeElement.classList is ${typeof native?.classList}: nothing animates`);
        return;
      }
      native.classList.add(targetClass);
      this.asWrittenLog.set('classList.add worked');
    } catch (err) {
      this.asWrittenLog.set(`threw: ${(err as Error).message}`);
    }
  }

  protected modify(n: number): void {
    this.num2.update((v) => v + n);
    // Off, then on next tick, so a repeat press restarts the animation.
    this.dir.set(0);
    setTimeout(() => this.dir.set(n > 0 ? 1 : -1), 16);
  }

  protected onEnd(event: LynxAnimationEvent): void {
    // ng-lynx types the name at the top level; the engine puts it in detail.
    const detail = event.detail as { animation_name?: string } | undefined;
    const name = event.animation_name ?? detail?.animation_name;
    const where = event.animation_name ? 'event' : detail?.animation_name ? 'event.detail' : 'nowhere';
    this.lastEnd.set(`${name ?? 'unnamed'} (from ${where})`);
    this.dir.set(0);
  }
}
