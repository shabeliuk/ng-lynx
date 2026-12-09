import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { A2uiBasicsComponent } from './a2ui-basics.component.js';
import { A2uiMoreComponent } from './a2ui-more.component.js';
import { OpenuiComponent } from './openui.component.js';
import { PartsComponent } from './parts.component.js';

type Tab = 'a2ui' | 'more' | 'openui' | 'parts';

/**
 * GenUI with scripted agents, offline: A2UI v1.0 messages pushed into a store and answered
 * from the user's actions, and an OpenUI response replayed in chunks. A tab each, so a flow
 * opens one bundle and picks what it drives; `parts` checks the pieces that have no screen.
 */
@Component({
  selector: 'app-genui',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A2uiBasicsComponent, A2uiMoreComponent, LYNX_ELEMENTS, OpenuiComponent, PartsComponent],
  host: { class: 'app' },
  template: `
    <scroll-view class="fill" scroll-orientation="vertical">
      <view class="page">
        <text class="title" [flatten]="false">GenUI</text>
        <view class="genui-tabs" [flatten]="false">
          @for (item of tabs; track item.id) {
            <view class="button genui-tab" [flatten]="false" [accessibility-label]="item.label" (tap)="tab.set(item.id)">
              <text class="button-label">{{ item.label }}</text>
            </view>
          }
        </view>
        @switch (tab()) {
          @case ('a2ui') { <app-a2ui-basics /> }
          @case ('more') { <app-a2ui-more /> }
          @case ('openui') { <app-openui /> }
          @case ('parts') { <app-parts /> }
        }
      </view>
    </scroll-view>
  `,
})
export class GenuiComponent {
  protected readonly tab = signal<Tab | ''>('');
  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'a2ui', label: 'A2UI basics' },
    { id: 'more', label: 'A2UI more' },
    { id: 'openui', label: 'OpenUI' },
    { id: 'parts', label: 'Parts' },
  ];
}
