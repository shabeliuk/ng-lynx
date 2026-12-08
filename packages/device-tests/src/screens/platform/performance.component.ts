import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';
import { perfSeen, perfStatus } from '../../perf-probe.js';

/**
 * What `lynx.performance` delivered since the app started, as one line per entry:
 * `entryType.name: the fields it carries`. The flow checks the entry types a real
 * engine sends; the field lists are what docs/25 writes down.
 */
@Component({
  selector: 'app-performance',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Performance</text>
      <view class="button" [flatten]="false" accessibility-label="Read entries" (tap)="read()">
        <text class="button-label">Read entries</text>
      </view>
      <text class="line" [flatten]="false">Observer: {{ status }}</text>
      <view [attr.__lynx_timing_flag]="'probe-update'"><text class="line" [flatten]="false">Reads: {{ reads() }}</text></view>
      <text class="line" [flatten]="false">Entries: {{ summary() }}</text>
      @for (line of lines(); track line) {
        <text class="line" [flatten]="false">{{ line }}</text>
      }
    </view>
  `,
})
export class PerformanceComponent {
  protected readonly status = perfStatus;
  protected readonly reads = signal(0);
  protected readonly summary = signal('not read');
  protected readonly lines = signal<string[]>([]);

  protected read(): void {
    this.reads.update((n) => n + 1);
    const names = Object.keys(perfSeen).sort();
    this.summary.set(names.length === 0 ? 'none' : names.join(' '));
    const lines: string[] = [];
    for (const name of names) {
      const { count, last } = perfSeen[name]!;
      const keys = Object.keys(last).filter((key) => key !== 'entryType' && key !== 'name');
      lines.push(`${name} x${count}: ${keys.join(',')}`);
      for (const key of ['identifier', 'hostPlatformTiming', 'frameworkRenderingTiming', 'frameworkPipelineTiming']) {
        if (key in last) lines.push(`${name}.${key} = ${JSON.stringify(last[key])}`);
      }
    }
    this.lines.set(lines);
  }
}
