import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * lynx-examples `transition_animation` and `transition_variable`, in Angular: each
 * case toggles a class with `[class.x]`, and the stylesheet's `transition` animates
 * the change. Tap a box (or its button) to toggle it.
 */
@Component({
  selector: 'l-transition',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="CSS transitions" family="Lynx">
      <view class="row">
        <view class="btn" (tap)="toggleAll()"><text class="btn-label">Toggle all</text></view>
      </view>
      <demo-case title="transform" note="transition: transform 3s ease — translate + rotate + scale in one transform." status="ok">
        <view class="lt-box" [class.lt-active1]="a1()" (tap)="a1.set(!a1())"></view>
      </demo-case>

      <demo-case title="color (text)" note="transition: color 3s ease on a <text>." status="ok">
        <text class="lt-text" [class.lt-active2]="a2()" (tap)="a2.set(!a2())">color-opacity (tap me)</text>
      </demo-case>

      <demo-case title="opacity + background-color" note="Two properties, one transition list." status="ok">
        <view class="lt-color" [class.lt-active3]="a3()" (tap)="a3.set(!a3())"></view>
      </demo-case>

      <demo-case title="layout: width + height" note="Layout properties animate too: the engine re-lays out every frame." status="ok">
        <view class="lt-layout" [class.lt-active4]="a4()" (tap)="a4.set(!a4())"></view>
      </demo-case>

      <demo-case title="border width + color" note="border-color 3s ease, border-width 3s ease." status="ok">
        <view class="lt-border" [class.lt-active5]="a5()" (tap)="a5.set(!a5())"></view>
      </demo-case>

      <demo-case title="CSS variables (transition_variable)" note="The class switches --bg-color / --color; transition: all 0.3s animates the resolved colours." status="ok">
        <view class="lt-var-button" [class.lt-scene-dark]="dark()" [class.lt-scene-bright]="!dark()" (tap)="dark.set(!dark())">
          <text class="lt-var-text">Click It</text>
        </view>
      </demo-case>

      <demo-case title="transition from [style] bindings" note="The React example sets transition inline. Here [style.transition] and [style.transform] are both bound." status="ok">
        <view
          class="lt-inline"
          [style.transition]="'transform 800ms ease-in-out, background-color 800ms'"
          [style.transform]="inline() ? 'translateX(180px) rotate(45deg)' : 'translateX(0px) rotate(0deg)'"
          [style.background-color]="inline() ? '#f72585' : '#4cc9f0'"
          (tap)="inline.set(!inline())"
        ></view>
      </demo-case>

      <demo-case title="transition-delay chain" note="Three bars with transition-delay 0 / 200 / 400 ms on the same class change." status="ok">
        <view class="col" (tap)="chain.set(!chain())">
          <view class="lt-bar lt-bar1" [class.lt-bar-on]="chain()"></view>
          <view class="lt-bar lt-bar2" [class.lt-bar-on]="chain()"></view>
          <view class="lt-bar lt-bar3" [class.lt-bar-on]="chain()"></view>
          <text class="label">tap the bars</text>
        </view>
      </demo-case>

      <demo-case title="interrupted transition" note="Tap Reverse twice quickly: a transition reversed mid-way should turn around from where the box is." status="ok">
        <view class="btn" (tap)="interrupt.set(!interrupt())"><text class="btn-label">Reverse</text></view>
        <view class="lt-interrupt" [class.lt-interrupt-on]="interrupt()"></view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxTransitionDemo {
  protected readonly a1 = signal(false);
  protected readonly a2 = signal(false);
  protected readonly a3 = signal(false);
  protected readonly a4 = signal(false);
  protected readonly a5 = signal(false);
  protected readonly dark = signal(false);
  protected readonly inline = signal(false);
  protected readonly chain = signal(false);
  protected readonly interrupt = signal(false);

  protected toggleAll(): void {
    const on = !this.a1();
    for (const flag of [this.a1, this.a2, this.a3, this.a4, this.a5, this.dark, this.inline, this.chain, this.interrupt]) flag.set(on);
  }
}
