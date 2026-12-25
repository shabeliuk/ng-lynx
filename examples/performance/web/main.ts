/**
 * The same screen as an ordinary Angular web page, which is what a WebView app is: one thread for Angular,
 * layout and touches. State, logic and work come from src/shared, as in the ng-lynx app.
 */
import '@angular/compiler';
import {
  afterNextRender,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  provideZonelessChangeDetection,
  signal,
  viewChild,
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { frameStats } from '../src/shared/frames.js';
import { Lab } from '../src/shared/lab.js';
import { performanceNow, type Load, type Platform } from '../src/shared/suite.js';
import { burn, digestFeed, makeFeed, nextQuotes, type Quote } from '../src/shared/work.js';

const TRAVEL = 220;

@Component({
  selector: 'app-quote-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <span class="row-symbol">{{ quote().symbol }}</span>
      <span class="row-cell">{{ price() }}</span>
      <span class="row-cell" [class.up]="quote().change >= 0" [class.down]="quote().change < 0">{{ change() }}</span>
      <div class="row-bar" [style.width]="width()"></div>
    </div>
  `,
})
export class QuoteRowComponent {
  readonly quote = input.required<Quote>();
  protected readonly price = computed(() => this.quote().last.toFixed(2));
  protected readonly change = computed(() => `${this.quote().change.toFixed(2)}%`);
  protected readonly width = computed(() => `${Math.min(60, 10 + Math.abs(this.quote().change) * 5).toFixed(1)}px`);
}

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [QuoteRowComponent],
  template: `
    <div class="app">
      <span class="title">Performance lab (web page)</span>
      <div class="stage">
        <div class="track"><div class="ball" #ball></div></div>
        <div class="track">
          <div class="card" #card (pointerdown)="dragStart($event)" (pointermove)="dragMove($event)" (pointerup)="dragEnd()"><span class="card-label">Drag me</span></div>
        </div>
        <span class="stat">{{ liveText() }}</span>
        <span class="hint">{{ drag() }}</span>
      </div>
      <span class="label">The app's work runs on the page's one thread, and keeps it busy for</span>
      <div class="choices">
        @for (item of loads; track item.label) {
          <div class="choice" [class.on]="choice() === item" (click)="choice.set(item)"><span class="choice-label">{{ item.label }}</span></div>
        }
      </div>
      <div class="run" (click)="run()"><span class="run-label">{{ busy() ? 'Running: ' + status() : 'Run the benchmark' }}</span></div>
      <div class="quotes">
        @if (mountRows().length) {
          @for (quote of mountRows(); track $index) { <app-quote-row [quote]="quote"></app-quote-row> }
        } @else {
          @for (quote of quotes(); track $index) { <app-quote-row [quote]="quote"></app-quote-row> }
        }
      </div>
    </div>
  `,
})
export class AppComponent extends Lab {
  private readonly appRef = inject(ApplicationRef);
  private readonly ball = viewChild.required<ElementRef<HTMLElement>>('ball');
  private readonly card = viewChild.required<ElementRef<HTMLElement>>('card');
  protected readonly mountRows = signal<Quote[]>([]);

  protected readonly platform: Platform = {
    name: 'web page',
    engine: navigator.userAgent,
    angularOn: 'ui',
    cases: [
      { id: 'idle', load: { kind: 'idle' }, where: 'ui' },
      { id: 'burn-50/ui', load: { kind: 'burn', ms: 50 }, where: 'ui' },
      { id: 'burn-100/ui', load: { kind: 'burn', ms: 100 }, where: 'ui' },
      { id: 'burn-200/ui', load: { kind: 'burn', ms: 200 }, where: 'ui' },
      { id: 'feed/ui', load: { kind: 'feed' }, where: 'ui' },
      { id: 'rows-20/ui', load: { kind: 'rows', count: 20 }, where: 'ui' },
      { id: 'rows-100/ui', load: { kind: 'rows', count: 100 }, where: 'ui' },
    ],
    mounts: [
      { id: 'mount-1000/for', count: 1000, lazy: false },
      { id: 'mount-10000/for', count: 10_000, lazy: false },
    ],
    startRecording: async () => {
      this.recording = [];
    },
    stopRecording: async () => {
      const gaps = this.recording ?? [];
      this.recording = undefined;
      return gaps;
    },
    prepare: async (load) => {
      if (load.kind === 'feed') this.feed ??= makeFeed();
    },
    work: async (load, _where, round) => this.work(load, round),
    mount: (count) => this.mount(count),
  };
  private feed: string | undefined;
  private recording: number[] | undefined;
  private last = 0;
  private recent: number[] = [];
  private since = Date.now();
  private readonly dragState = { on: false, x: 0, from: 0, moves: 0, last: 0, longest: 0 };

  constructor() {
    super();
    afterNextRender(() => {
      requestAnimationFrame(() => this.frame());
      const query = new URLSearchParams(location.search);
      const auto = query.get('auto');
      if (auto) void this.report(location.origin, Number(auto), query.get('only') ?? undefined);
      else void this.loop();
    });
  }

  /** The same frame the ng-lynx app runs on the Main Thread. */
  private frame(): void {
    const now = Date.now();
    if (this.last) {
      this.recording?.push(now - this.last);
      this.recent.push(now - this.last);
    }
    this.last = now;
    const phase = (now % 2000) / 1000;
    this.ball().nativeElement.style.transform = `translateX(${(phase < 1 ? phase : 2 - phase) * TRAVEL}px)`;
    if (now - this.since >= 1000) {
      if (!this.recording) this.live.set(frameStats(this.recent));
      this.recent = [];
      this.since = now;
    }
    requestAnimationFrame(() => this.frame());
  }

  protected dragStart(event: PointerEvent): void {
    this.card().nativeElement.setPointerCapture(event.pointerId);
    Object.assign(this.dragState, { on: true, from: event.clientX - this.dragState.x, moves: 0, last: Date.now(), longest: 0 });
  }
  protected dragMove(event: PointerEvent): void {
    const drag = this.dragState;
    if (!drag.on) return;
    const now = Date.now();
    drag.longest = Math.max(drag.longest, now - drag.last);
    drag.last = now;
    drag.moves++;
    drag.x = Math.max(0, Math.min(TRAVEL, event.clientX - drag.from));
    this.card().nativeElement.style.transform = `translateX(${drag.x}px)`;
  }
  protected dragEnd(): void {
    this.dragState.on = false;
    this.drag.set(`${this.dragState.moves} moves, longest wait ${this.dragState.longest} ms`);
  }

  private work(load: Load, round: number): Quote[] | undefined {
    if (load.kind === 'rows') return nextQuotes(this.quotes(), round, load.count);
    if (load.kind === 'burn') burn(load.ms);
    if (load.kind !== 'feed') return undefined;
    this.feed ??= makeFeed();
    return digestFeed(this.feed, round);
  }

  private async mount(count: number): Promise<{ script: number; applied: number }> {
    const base = this.quotes();
    const start = performanceNow();
    this.mountRows.set(Array.from({ length: count }, (_, index) => base[index % base.length]!));
    this.appRef.tick();
    const script = performanceNow() - start;
    // Reading a size makes the browser lay the rows out now, as the Lynx batch does.
    void document.body.offsetHeight;
    const applied = performanceNow() - start;
    await new Promise((resolve) => setTimeout(resolve, 300));
    this.mountRows.set([]);
    this.appRef.tick();
    return { script: Math.round(script), applied: Math.round(applied) };
  }
}

bootstrapApplication(AppComponent, { providers: [provideZonelessChangeDetection()] }).catch((err) => console.error(err));
