import { ChangeDetectionStrategy, Component } from '@angular/core';

import { LynxMainThreadRef } from 'ng-lynx';
import { DemoShell } from 'ng-lynx-example-kit';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DraggableDemoComponent } from './components/draggable-demo.component.js';
import { FeedListDemoComponent } from './components/feed-list-demo.component.js';
import { SheetDemoComponent } from './components/sheet-demo.component.js';
import { SortableDemoComponent } from './components/sortable-demo.component.js';
import { SwipeActionDemoComponent } from './components/swipe-action-demo.component.js';
import { SwiperDemoComponent } from './components/swiper-demo.component.js';
import { pageScroll } from './page-lock.js';

/**
 * Six patterns from Lynx's own React library, `@lynx-js/lynx-ui`
 * (https://lynxjs.org/next/ui/components/), written for Angular: a component and its `.mt.ts`
 * worklets each. Copy the one you need. How each works: docs/advanced/ui-gallery.md.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DemoShell,
    LYNX_ELEMENTS,
    LynxMainThreadRef,
    DraggableDemoComponent,
    SwiperDemoComponent,
    SheetDemoComponent,
    SwipeActionDemoComponent,
    SortableDemoComponent,
    FeedListDemoComponent,
  ],
  template: `
    <demo-shell title="UI gallery" lead="The gestures people know from native apps. All of them run on the UI thread.">
      <scroll-view class="demo-body" scroll-orientation="vertical" [lynxMainThreadRef]="pageScroll">
        <view class="cards">
          <draggable-demo />
          <swiper-demo />
          <sheet-demo />
          <swipe-action-demo />
          <sortable-demo />
          <feed-list-demo />
        </view>
      </scroll-view>
    </demo-shell>
  `,
})
export class AppComponent {
  // Templates can only reference class members, not module imports.
  protected readonly pageScroll = pageScroll;
}
