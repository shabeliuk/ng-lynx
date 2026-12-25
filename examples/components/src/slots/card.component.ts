import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * A reusable card shell with a named "header" slot and a default body slot.
 *
 * Demonstrates `<ng-content>` on Lynx: Ivy's projection instructions
 * (`ɵɵprojectionDef` / `ɵɵprojection`) resolve matching nodes and insert them via
 * the same `Renderer2.appendChild` / `insertBefore` calls as any other node, so
 * this needs no Lynx-specific code at all. See docs/guide/content-projection.md.
 *
 * Note: Angular always creates a real host element for a component's selector
 * (`<app-card>`, here) — unlike Vue, where a component's template root replaces
 * its tag with no wrapper. On Lynx, `<app-card>` falls back to a generic
 * `__CreateElement('app-card', …)`, an unstyled container — harmless, but worth
 * knowing it's an extra node in the native tree.
 */
@Component({
  selector: 'app-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="slot-card">
      <view class="slot-header">
        <ng-content select="[header]"></ng-content>
      </view>
      <view class="slot-body">
        <ng-content></ng-content>
      </view>
    </view>
  `,
})
export class CardComponent {}
