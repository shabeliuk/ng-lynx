import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * angular.dev/guide/animations/css — "Animating a transition", "Triggering an
 * animation", "Creating reusable animations" and the timing longhands, as written
 * (the CSS lives in styles/angular.css under the same class names, minus `:host`).
 * The legacy `@angular/animations` pulse and colour keyframes from the migration
 * guide are rewritten as plain `@keyframes`.
 */
@Component({
  selector: 'a-open-close',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Open / close" family="Angular">
      <demo-case title="Open / Close Example (open-close.ts)" note="[class.open]=isOpen() with transition-property: height, opacity, background-color, color; 1s, and 0.5s while .open. 'background' shorthand as written." status="test">
        <view class="toggle-btn" (tap)="toggle()"><text class="toggle-btn-text">Toggle Open/Close</text></view>
        <view class="open-close-container" [class.open]="isOpen()">
          <text class="open-close-text" [class.open-text]="isOpen()">The box is now {{ isOpen() ? 'Open' : 'Closed' }}!</text>
        </view>
      </demo-case>

      <demo-case title="Reusable keyframes (sharedAnimation)" note="@keyframes sharedAnimation { to { height: 0; opacity: 1; background-color: red } } on .animated-class (the guide quotes 'red'; unquoted here)." status="test">
        <view class="toggle-btn" (tap)="replay(shared)"><text class="toggle-btn-text">Add .animated-class</text></view>
        <view class="shared-box" [class.animated-class]="shared()" (animationend)="shared.set(false)"></view>
      </demo-case>

      <demo-case title="Timing: longhands and shorthand" note="animation-duration 1s, delay 500ms, ease-in-out — then transition: margin-right 1s ease-in-out 500ms." status="test">
        <view class="toggle-btn" (tap)="timing.set(!timing())"><text class="toggle-btn-text">Toggle</text></view>
        <view class="example-element" [class.example-run]="timing()"></view>
        <view class="example-shorthand" [class.example-run]="timing()"></view>
        <view class="example-transition-row">
          <view class="example-transition" [class.example-transition-on]="timing()"></view>
        </view>
      </demo-case>

      <demo-case title="Migrated: legacy openClose pulse" note="transition('* => *', animate('1s', keyframes([...offsets 0.1, 0.2, 0.5, 0.7]))) becomes @keyframes with 10% / 20% / 50% / 70%." status="test">
        <view class="toggle-btn" (tap)="replay(pulse)"><text class="toggle-btn-text">Pulse</text></view>
        <view class="legacy-pulse" [class.legacy-pulse-run]="pulse()" (animationend)="pulse.set(false)"></view>
      </demo-case>

      <demo-case title="Migrated: legacy active / inactive colours" note="keyframes([blue 0, red 0.8, #754600 1.0]) over 2s, and back the other way." status="test">
        <view class="toggle-btn" (tap)="active.set(!active())"><text class="toggle-btn-text">{{ active() ? 'Make inactive' : 'Make active' }}</text></view>
        <view class="legacy-color" [class.legacy-active]="active()" [class.legacy-inactive]="!active()"></view>
      </demo-case>
    </demo-page>
  `,
})
export class AngularOpenCloseDemo {
  protected readonly isOpen = signal(true);
  protected readonly shared = signal(false);
  protected readonly timing = signal(false);
  protected readonly pulse = signal(false);
  protected readonly active = signal(false);

  protected toggle(): void {
    this.isOpen.update((isOpen) => !isOpen);
  }

  protected replay(flag: ReturnType<typeof signal<boolean>>): void {
    flag.set(false);
    setTimeout(() => flag.set(true), 16);
  }
}
