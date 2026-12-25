import { computed, signal } from '@angular/core';

import type { FrameStats } from './frames.js';
import { PERIOD, runSuite, sleep, type Load, type Platform, type SuiteResult, type Where } from './suite.js';
import { firstQuotes, type Quote } from './work.js';

export interface LoadChoice {
  label: string;
  load: Load;
}

/**
 * The screen's state and logic. The ng-lynx app and the web page both extend this class, and add only a
 * template and their `Platform`: this is the part of an Angular app that moves over as it is.
 */
export abstract class Lab {
  protected abstract readonly platform: Platform;

  readonly loads: readonly LoadChoice[] = [
    { label: 'Idle', load: { kind: 'idle' } },
    { label: '50 ms', load: { kind: 'burn', ms: 50 } },
    { label: '100 ms', load: { kind: 'burn', ms: 100 } },
    { label: '200 ms', load: { kind: 'burn', ms: 200 } },
    { label: 'Feed', load: { kind: 'feed' } },
    { label: 'Rows', load: { kind: 'rows', count: 20 } },
  ];
  readonly choice = signal(this.loads[0]!);
  readonly where = signal<Where>('background');
  readonly quotes = signal<Quote[]>(firstQuotes());
  readonly live = signal<FrameStats | undefined>(undefined);
  readonly drag = signal('drag the card while the app is busy');
  readonly status = signal('');
  readonly result = signal<SuiteResult | undefined>(undefined);
  readonly busy = computed(() => this.status() !== '');
  readonly liveText = computed(() => {
    const stats = this.live();
    return stats ? `${Math.round(stats.fps)} fps, longest frame ${stats.longest} ms` : 'measuring';
  });

  private stopped = false;

  /** The interactive demo: the chosen load, again and again, until the screen goes away. */
  protected async loop(): Promise<void> {
    for (let round = 0; !this.stopped; round++) {
      const start = Date.now();
      const { load } = this.choice();
      if (!this.busy()) {
        const quotes = await this.platform.work(load, load.kind === 'rows' ? this.platform.angularOn : this.where(), round);
        if (quotes) this.show(quotes);
      }
      await sleep(Math.max(16, PERIOD[load.kind] - (Date.now() - start)));
    }
  }

  /** New values for the first rows. The others keep their objects, so Angular leaves their components alone. */
  private show(changed: Quote[]): void {
    this.quotes.update((quotes) => [...changed, ...quotes.slice(changed.length)]);
  }

  protected stop(): void {
    this.stopped = true;
  }

  async run(only?: string): Promise<SuiteResult> {
    this.status.set('starting');
    // The demo's last round has to be over.
    await sleep(700);
    const result = await runSuite(this.platform, (quotes) => this.show(quotes), (text) => this.status.set(text), only);
    this.status.set('');
    this.result.set(result);
    return result;
  }

  /** `?auto=1`: runs the suite `rounds` times and posts each result to bench.mjs. */
  protected async report(origin: string, rounds: number, only?: string): Promise<void> {
    await sleep(1500);
    for (let round = 0; round < rounds; round++) {
      const result = await this.run(only);
      await fetch(`${origin}/results`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(result) });
    }
    this.status.set('done');
  }
}
