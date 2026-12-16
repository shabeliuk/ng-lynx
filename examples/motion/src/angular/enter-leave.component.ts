import { type AnimationCallbackEvent, ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LynxEnter, LynxLeave } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * angular.dev/guide/animations — `animate.enter` and `animate.leave` exactly as the
 * guide writes them, each followed by the same thing with ng-lynx's `lynxEnter` /
 * `lynxLeave`. Angular turns its own on only where
 * `document.documentElement.getAnimations` exists, which the Background Thread
 * doesn't have; the cases show what that means on a device.
 */
@Component({
  selector: 'a-enter-leave',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase, LynxEnter, LynxLeave],
  template: `
    <demo-page title="animate.enter / leave" family="Angular">
      <demo-case title="animate.enter=&quot;enter-animation&quot; (as written)" note="slide-fade 1s from translateY(20px) and opacity 0." status="test">
        <view class="toggle-btn" (tap)="e1.set(!e1())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (e1()) {
            <view class="enter-container" animate.enter="enter-animation"><text class="ael-text">The box is entering.</text></view>
          }
        </view>
      </demo-case>

      <demo-case title="… with lynxEnter=&quot;enter-animation&quot;" note="Same class, same keyframes." status="test">
        <view class="toggle-btn" (tap)="e2.set(!e2())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (e2()) {
            <view class="enter-container" lynxEnter="enter-animation"><text class="ael-text">The box is entering.</text></view>
          }
        </view>
      </demo-case>

      <demo-case title="[animate.enter]=&quot;enterClass()&quot; (binding)" note="The class comes from a signal." status="test">
        <view class="toggle-btn" (tap)="e3.set(!e3())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (e3()) {
            <view class="enter-container" [animate.enter]="enterClass()"><text class="ael-text">The box is entering.</text></view>
          }
        </view>
      </demo-case>

      <demo-case title="animate.leave=&quot;leaving&quot; (as written)" note="On removal: opacity 0 and translateY(20px) over 500ms. The guide's @starting-style is left out (not in Lynx CSS)." status="test">
        <view class="toggle-btn" (tap)="l1.set(!l1())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (l1()) {
            <view class="leave-container" animate.leave="leaving"><text class="ael-text">Goodbye</text></view>
          }
        </view>
      </demo-case>

      <demo-case title="… with lynxLeave=&quot;leaving&quot;" note="The element stays until its transitionend." status="test">
        <view class="toggle-btn" (tap)="l2.set(!l2())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (l2()) {
            <view class="leave-container" lynxLeave="leaving"><text class="ael-text">Goodbye</text></view>
          }
        </view>
      </demo-case>

      <demo-case title="[animate.leave]=&quot;farewell()&quot; (binding)" status="test">
        <view class="toggle-btn" (tap)="l3.set(!l3())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (l3()) {
            <view class="leave-container" [animate.leave]="farewell()"><text class="ael-text">Goodbye</text></view>
          }
        </view>
      </demo-case>

      <demo-case title="Leave of a child before its parent" note="animate.leave on a child inside the removed @if block: Angular animates it before the parent goes. Second box: the same with lynxLeave, which only applies to the block's own root." status="test">
        <view class="toggle-btn" (tap)="p.set(!p())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot-tall">
          @if (p()) {
            <view class="leave-parent">
              <view class="leave-container" animate.leave="leaving"><text class="ael-text">Goodbye (animate.leave)</text></view>
            </view>
          }
          @if (p()) {
            <view class="leave-parent" lynxLeave="leaving">
              <view class="leave-container"><text class="ael-text">Goodbye (lynxLeave on the parent)</text></view>
            </view>
          }
        </view>
      </demo-case>

      <demo-case title="(animate.leave)=&quot;leavingFn($event)&quot;" note="The function form, for JS animation libraries: Angular calls it with an AnimationCallbackEvent and removes the element at animationComplete(). The log says whether it was called." status="test">
        <view class="toggle-btn" (tap)="f.set(!f())"><text class="toggle-btn-text">Toggle Element</text></view>
        <view class="ael-slot">
          @if (f()) {
            <view class="leave-container" (animate.leave)="leavingFn($event)"><text class="ael-text">Goodbye</text></view>
          }
        </view>
        <text class="mono">{{ fnLog() }}</text>
      </demo-case>
    </demo-page>
  `,
})
export class AngularEnterLeaveDemo {
  protected readonly e1 = signal(false);
  protected readonly e2 = signal(false);
  protected readonly e3 = signal(false);
  protected readonly l1 = signal(true);
  protected readonly l2 = signal(true);
  protected readonly l3 = signal(true);
  protected readonly p = signal(true);
  protected readonly f = signal(true);
  protected readonly enterClass = signal('enter-animation');
  protected readonly farewell = signal('leaving');
  protected readonly fnLog = signal('not called yet');

  protected leavingFn(event: AnimationCallbackEvent): void {
    this.fnLog.set(`called; target ${event.target ? 'set' : 'missing'}`);
    // A GSAP-style library would animate event.target here, then:
    setTimeout(() => event.animationComplete(), 300);
  }
}
