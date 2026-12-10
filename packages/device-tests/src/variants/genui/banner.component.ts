import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { A2UI_NODE_CONTEXT, A2UI_SURFACE_CONTEXT, A2uiAccessibility, A2uiNode } from 'ng-lynx/genui';

/** What the catalog tells an agent about `Banner`: serializeA2uiCatalog needs it. */
export const BANNER_SCHEMA = {
  properties: { title: { type: 'string' }, child: { type: 'string' } },
  required: ['title'],
};

/**
 * A catalog component of our own: it reads its resolved props and the surface it sits in
 * through the injection tokens, and takes an accessibility label from the same message.
 */
@Component({
  selector: 'app-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A2uiAccessibility, A2uiNode, LYNX_ELEMENTS],
  template: `
    <view class="genui-banner" [flatten]="false" a2uiA11y>
      <text class="genui-banner-text" [flatten]="false">Banner: {{ title() }} ({{ where }})</text>
      @if (inside(); as component) {
        <ng-container [a2uiNode]="component" [a2uiNodeSurface]="node.surface" />
      }
    </view>
  `,
})
export class BannerComponent {
  protected readonly node = inject(A2UI_NODE_CONTEXT);
  protected readonly title = computed(() => String(this.node.props()['title'] ?? ''));
  /** The component the message names as `child`, drawn by `A2uiNode`. */
  protected readonly inside = computed(() => {
    const id = this.node.props()['child'];
    return typeof id === 'string' ? this.node.surface.components.get(id) : undefined;
  });
  /** The surface this node is in, and how many components the catalog it renders from has. */
  protected readonly where = `${this.node.surface.surfaceId}, ${inject(A2UI_SURFACE_CONTEXT).componentsByName.size} components`;
}
