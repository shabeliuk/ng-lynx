import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * One case on a demo screen: a title, the technique's result on Lynx, a note, and the
 * live sample projected underneath.
 *
 * `status`: `ok` works on both platforms, `partial` works with a difference or a
 * workaround, `no` does nothing on Lynx (kept to show it), `test` not run yet.
 */
export type CaseStatus = 'ok' | 'partial' | 'no' | 'test';

@Component({
  selector: 'demo-case',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="case">
      <view class="case-head">
        <text class="case-title">{{ title() }}</text>
        <text class="case-status" [class.status-ok]="status() === 'ok'" [class.status-partial]="status() === 'partial'" [class.status-no]="status() === 'no'">{{ label() }}</text>
      </view>
      @if (note()) {
        <text class="case-note">{{ note() }}</text>
      }
      <view class="case-body">
        <ng-content></ng-content>
      </view>
    </view>
  `,
})
export class DemoCase {
  readonly title = input.required<string>();
  readonly note = input('');
  readonly status = input<CaseStatus>('test');

  protected label(): string {
    switch (this.status()) {
      case 'ok':
        return 'works';
      case 'partial':
        return 'partly';
      case 'no':
        return 'not on Lynx';
      default:
        return 'to check';
    }
  }
}
