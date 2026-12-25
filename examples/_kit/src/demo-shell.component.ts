import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { lynxGlobalProps } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

export interface DemoTab<Id extends string = string> {
  id: Id;
  label: string;
}

/**
 * The frame every example shares: what it is, one line on what to look at, and its tabs.
 * What an example is about goes inside. `demo.css` has the look, and the classes for cards,
 * buttons and text that the examples use.
 */
@Component({
  selector: 'demo-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'demo' },
  template: `
    <text class="demo-title" accessibility-traits="header">{{ title() }}</text>
    <text class="demo-lead">{{ lead() }}</text>
    @if (tabs().length) {
      <view class="demo-tabs">
        @for (item of tabs(); track item.id) {
          <view class="demo-tab" [class.demo-tab-on]="item.id === tab()" (tap)="tab.set(item.id)">
            <text class="demo-tab-label">{{ item.label }}</text>
          </view>
        }
      </view>
    }
    <ng-content />
  `,
})
export class DemoShell<Id extends string = string> {
  readonly title = input.required<string>();
  readonly lead = input.required<string>();
  readonly tabs = input<readonly DemoTab<Id>[]>([]);
  readonly tab = model<Id>();
}

/**
 * The tab to open first: `?tab=<id>` in the bundle's URL, which Lynx Explorer passes on as a
 * global prop, or the first one.
 */
export function startTab<Id extends string>(tabs: readonly DemoTab<Id>[]): Id {
  const asked = lynxGlobalProps<{ tab?: string }>()().tab;
  return (tabs.find((item) => item.id === asked) ?? tabs[0]!).id;
}
