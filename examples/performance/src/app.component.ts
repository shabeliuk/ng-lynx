import { afterNextRender, ApplicationRef, ChangeDetectionStrategy, Component, inject, OnDestroy, signal } from '@angular/core';
import { backgroundFunction, bindWorklet, injectSystemInfo, lynxGlobalProps, LynxLazyFor, LynxMainThread, LynxMainThreadRef, runOnMainThread, whenFlushed } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { QuoteRowComponent } from './quote-row.component.js';
import type { FrameStats } from './shared/frames.js';
import { Lab } from './shared/lab.js';
import { performanceNow, sleep, type Load, type Platform, type Where } from './shared/suite.js';
import { burn, digestFeed, makeFeed, nextQuotes, type Quote } from './shared/work.js';
import { ball, dragEnd, dragMove, dragStart, ping, prepareOnUiThread, startAnimation, startRecording, stopAnimation, stopRecording, workOnUiThread } from './ui-thread.mt.js';

declare const __BENCH_ORIGIN__: string;

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxMainThread, LynxMainThreadRef, LynxLazyFor, QuoteRowComponent],
  template: `
    <view class="app">
      <text class="title">Performance lab</text>

      <view class="stage">
        <view class="track"><view class="ball" [lynxMainThreadRef]="ball"></view></view>
        <view class="track"><view class="card" [flatten]="false" [lynxMainThread]="dragEvents"><text class="card-label">Drag me</text></view></view>
        <text class="stat">{{ liveText() }}</text>
        <text class="hint">{{ drag() }}</text>
      </view>

      <text class="label">The app's work runs on</text>
      <view class="choices">
        <view class="choice" [class.on]="where() === 'background'" (tap)="where.set('background')"><text class="choice-label">Background Thread</text></view>
        <view class="choice" [class.on]="where() === 'ui'" (tap)="where.set('ui')"><text class="choice-label">UI thread</text></view>
      </view>
      <text class="label">and keeps it busy for</text>
      <view class="choices">
        @for (item of loads; track item.label) {
          <view class="choice" [class.on]="choice() === item" (tap)="choice.set(item)"><text class="choice-label">{{ item.label }}</text></view>
        }
      </view>

      <view class="run" (tap)="run()"><text class="run-label">{{ busy() ? 'Running: ' + status() : 'Run the benchmark' }}</text></view>
      @if (result(); as result) {
        <text class="hint">Finished: {{ result.cases.length }} cases</text>
      }

      @if (mountRows().length) {
        <list class="mounted" list-type="single" [span-count]="1" scroll-orientation="vertical">
          @if (lazy()) {
            <list-item *lynxLazyFor="let quote of mountRows(); trackBy: byIndex; estimatedSize: 32"><app-quote-row [quote]="quote"></app-quote-row></list-item>
          } @else {
            @for (quote of mountRows(); track $index) {
              <list-item [attr.item-key]="$index" [estimated-main-axis-size-px]="32"><app-quote-row [quote]="quote"></app-quote-row></list-item>
            }
          }
        </list>
      } @else if (lazyQuotes()) {
        <list class="mounted" list-type="single" [span-count]="1" scroll-orientation="vertical">
          <list-item *lynxLazyFor="let quote of quotes(); trackBy: byIndex; estimatedSize: 32"><app-quote-row [quote]="quote"></app-quote-row></list-item>
        </list>
      } @else {
        <scroll-view class="quotes" scroll-orientation="vertical">
          @for (quote of quotes(); track $index) {
            <app-quote-row [quote]="quote"></app-quote-row>
          }
        </scroll-view>
      }
    </view>
  `,
})
export class AppComponent extends Lab implements OnDestroy {
  private readonly appRef = inject(ApplicationRef);
  private readonly system = injectSystemInfo();
  private readonly globalProps = lynxGlobalProps<{ auto?: string; only?: string }>();

  protected readonly ball = ball;
  protected readonly mountRows = signal<Quote[]>([]);
  protected readonly lazy = signal(false);
  protected readonly lazyQuotes = signal(false);
  protected readonly byIndex = (index: number): number => index;

  private readonly onFrames = backgroundFunction((stats: FrameStats) => this.live.set(stats));
  private readonly onDragged = backgroundFunction((text: string) => this.drag.set(text));
  protected readonly dragEvents = { touchstart: dragStart, touchmove: dragMove, touchend: bindWorklet(dragEnd, { report: this.onDragged }) };

  protected readonly platform: Platform = {
    name: 'ng-lynx',
    engine: `${this.system.runtimeType ?? 'unknown'}, Lynx ${this.system.engineVersion ?? 'unknown'}, ${this.system.platform} ${this.system.osVersion}`,
    angularOn: 'background',
    cases: [
      { id: 'idle', load: { kind: 'idle' }, where: 'background' },
      { id: 'burn-50/background', load: { kind: 'burn', ms: 50 }, where: 'background' },
      { id: 'burn-50/ui', load: { kind: 'burn', ms: 50 }, where: 'ui' },
      { id: 'burn-100/background', load: { kind: 'burn', ms: 100 }, where: 'background' },
      { id: 'burn-100/ui', load: { kind: 'burn', ms: 100 }, where: 'ui' },
      { id: 'burn-200/background', load: { kind: 'burn', ms: 200 }, where: 'background' },
      { id: 'burn-200/ui', load: { kind: 'burn', ms: 200 }, where: 'ui' },
      { id: 'feed/background', load: { kind: 'feed' }, where: 'background' },
      { id: 'feed/ui', load: { kind: 'feed' }, where: 'ui' },
      { id: 'rows-20/background', load: { kind: 'rows', count: 20 }, where: 'background' },
      { id: 'rows-100/background', load: { kind: 'rows', count: 100 }, where: 'background' },
      { id: 'rows-100-lazy/background', load: { kind: 'rows', count: 100, lazy: true }, where: 'background' },
    ],
    mounts: [
      { id: 'mount-1000/for', count: 1000, lazy: false },
      { id: 'mount-1000/lazy', count: 1000, lazy: true },
      { id: 'mount-10000/lazy', count: 10_000, lazy: true },
    ],
    startRecording: () => runOnMainThread(startRecording)(),
    stopRecording: () => runOnMainThread(stopRecording)(),
    ping: () => runOnMainThread(ping)(),
    prepare: async (load, where) => {
      const lazy = load.kind === 'rows' && load.lazy === true;
      if (lazy !== this.lazyQuotes()) {
        this.lazyQuotes.set(lazy);
        // The engine frees the rows this took off the screen about a second later, all in one frame.
        await sleep(2000);
      }
      if (load.kind !== 'feed') return;
      if (where === 'ui') await runOnMainThread(prepareOnUiThread)();
      else this.feed ??= makeFeed();
    },
    work: (load, where, round) => this.work(load, where, round),
    mount: (count, lazy) => this.mount(count, lazy),
  };
  private feed: string | undefined;

  constructor() {
    super();
    afterNextRender(async () => {
      await runOnMainThread(startAnimation)(this.onFrames);
      const { auto, only } = this.globalProps();
      if (auto) await this.report(__BENCH_ORIGIN__, Number(auto), only);
      else void this.loop();
    });
  }

  ngOnDestroy(): void {
    this.stop();
    void runOnMainThread(stopAnimation)();
  }

  private async work(load: Load, where: Where, round: number): Promise<Quote[] | undefined> {
    if (load.kind === 'rows') return nextQuotes(this.quotes(), round, load.count);
    if (where === 'ui') return (await runOnMainThread(workOnUiThread)(load, round)) ?? undefined;
    if (load.kind === 'burn') burn(load.ms);
    if (load.kind !== 'feed') return undefined;
    this.feed ??= makeFeed();
    return digestFeed(this.feed, round);
  }

  private async mount(count: number, lazy: boolean): Promise<{ script: number; applied: number }> {
    const base = this.quotes();
    const rows = Array.from({ length: count }, (_, index) => base[index % base.length]!);
    const start = performanceNow();
    this.lazy.set(lazy);
    this.mountRows.set(rows);
    this.appRef.tick();
    const script = performanceNow() - start;
    await whenFlushed();
    const applied = performanceNow() - start;
    await new Promise((resolve) => setTimeout(resolve, 300));
    this.mountRows.set([]);
    this.appRef.tick();
    await whenFlushed();
    return { script: Math.round(script), applied: Math.round(applied) };
  }
}
