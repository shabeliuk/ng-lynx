import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LynxGesture, type LynxGestures, LynxMainThread, LynxMainThreadRef, runOnMainThread, whenFlushed } from 'ng-lynx';
import { DemoShell } from 'ng-lynx-example-kit';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { InlinePlaygroundComponent } from './inline-playground.component.js';
import {
  cardRef,
  checkElementApi,
  chipRef,
  fadeCard,
  onPanEnd,
  onPanStart,
  onPanUpdate,
  pressFade,
  resetCard,
} from './worklets.js';

const BUSY_MS = 3000;

/**
 * Handlers that run on the UI thread, called worklets (docs/main-thread/worklets.md).
 *
 * An ordinary `(tap)` runs on Angular's thread. `[lynxMainThread]` runs a worklet right where the
 * touch arrives, so it answers in the same frame however busy Angular is. "Keep Angular busy"
 * makes that easy to try: tap it, then use the rest of the page.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, InlinePlaygroundComponent, LYNX_ELEMENTS, LynxGesture, LynxMainThread, LynxMainThreadRef],
  template: `
    <demo-shell title="UI-thread handlers" lead="Keep Angular busy, then drag. The box still follows your finger.">
      <scroll-view class="demo-body" scroll-orientation="vertical">
        <view class="demo-card">
          <view class="demo-button first" (tap)="keepBusy()"><text class="demo-button-label">Keep Angular busy for 3 s</text></view>
          <text class="demo-status">{{ angular() }}</text>
          <app-inline-playground class="inline-host" />
        </view>

        <view class="demo-card">
          <text class="demo-heading">One element changes another</text>
          <text class="demo-text">Tap the box, or a button. Each is a worklet that changes the box directly.</text>
          <view
            class="box"
            [lynxMainThreadRef]="cardRef"
            [lynxMainThread]="{ tap: pressFade }"
            (mainThreadCallback)="onPressed()"
          >
            <text class="demo-button-label">Tap to dim</text>
          </view>
          <view class="demo-row">
            <view class="demo-button demo-quiet" [lynxMainThread]="{ tap: fadeCard }"><text class="demo-button-label">Fade out</text></view>
            <view class="demo-button demo-quiet" [lynxMainThread]="{ tap: resetCard }"><text class="demo-button-label">Bring back</text></view>
          </view>
          <text class="demo-status">Angular heard about {{ presses() }} taps</text>
        </view>

        <view class="demo-card">
          <text class="demo-heading">A native gesture</text>
          <text class="demo-text">The system recognizes the pan. A worklet moves the chip.</text>
          <view class="chip" [lynxMainThreadRef]="chipRef" [lynxGesture]="gestures" (mainThreadCallback)="onGesture($event)">
            <text class="demo-button-label">Drag me sideways</text>
          </view>
          <text class="demo-status">{{ gestureLog() }}</text>
        </view>

        <view class="demo-card last">
          <text class="demo-heading">Ask the UI thread</text>
          <text class="demo-text">Angular can call a function there and wait for its answer. This one inspects the box below and scrolls it.</text>
          <view class="api-box">
            <scroll-view class="api-scroll" scroll-orientation="vertical">
              <text class="api-item">First line</text>
              <text class="api-item">Second line</text>
              <text class="api-item">Third line</text>
              <text class="api-item">Fourth line</text>
            </scroll-view>
          </view>
          <view class="demo-button demo-quiet" (tap)="checkApi()"><text class="demo-button-label">Inspect the box</text></view>
          <text class="demo-status">{{ apiResult() }}</text>
        </view>
      </scroll-view>
    </demo-shell>
  `,
})
export class AppComponent {
  /** What the template binds: worklets and refs from worklets.ts. */
  protected readonly pressFade = pressFade;
  protected readonly resetCard = resetCard;
  protected readonly fadeCard = fadeCard;
  protected readonly cardRef = cardRef;
  protected readonly chipRef = chipRef;
  protected readonly gestures: LynxGestures = {
    pan: { type: 'pan', callbacks: { onStart: onPanStart, onUpdate: onPanUpdate, onEnd: onPanEnd } },
  };

  protected readonly angular = signal('Angular is free');
  protected readonly presses = signal(0);
  protected readonly gestureLog = signal('No gesture yet');
  protected readonly apiResult = signal('Not inspected yet');

  /** Blocks Angular's thread, as a big calculation would. The message is on screen first. */
  protected keepBusy(): void {
    this.angular.set('Angular is busy. Drag the box, or tap below');
    setTimeout(() => {
      void whenFlushed().then(() => {
        const until = Date.now() + BUSY_MS;
        while (Date.now() < until);
        this.angular.set('Angular is free again');
      });
    });
  }

  protected onPressed(): void {
    this.presses.update((count) => count + 1);
  }

  protected checkApi(): void {
    runOnMainThread(checkElementApi)().then(
      (result) => this.apiResult.set(result),
      (error: Error) => this.apiResult.set(`Failed: ${error.message}`),
    );
  }

  protected onGesture(phase: unknown): void {
    this.gestureLog.set(`Last phase: ${String(phase)}`);
  }
}
