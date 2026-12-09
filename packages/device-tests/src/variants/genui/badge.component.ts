import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  defineComponent,
  OPENUI_NODE_CONTEXT,
  OPENUI_RENDERER_CONTEXT,
  OpenUiState,
  OpenuiNode,
  OpenuiTextValue,
} from 'ng-lynx/genui';
import { z } from 'zod/v4';

/** A component of an OpenUI library: it reads its props, and the renderer's form state, from the tokens. */
@Component({
  selector: 'app-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, OpenuiNode, OpenuiTextValue],
  template: `
    <view class="genui-banner" [flatten]="false">
      <openui-text-value [value]="'Badge: ' + label()" />
      <text class="genui-banner-text" [flatten]="false">Form fields: {{ fields() }}</text>
      @if (child(); as inside) {
        <ng-container [openuiNode]="inside" />
      }
    </view>
  `,
})
export class BadgeComponent {
  private readonly node = inject(OPENUI_NODE_CONTEXT);
  private readonly state: OpenUiState = inject(OPENUI_RENDERER_CONTEXT).state;
  protected readonly label = computed(() => String(this.node.props()['label'] ?? ''));
  /** The node given as the second argument: `OpenuiNode` draws it. */
  protected readonly child = computed(() => this.node.props()['child']);
  /** `OpenUiState`'s form state: the fields that have been given a value. */
  protected readonly fields = computed(() => Object.keys(this.state.formState()).length);
}

/** `Badge("label", child)`, for the library. */
export const BADGE = defineComponent({
  name: 'Badge',
  props: z.object({ label: z.string(), child: z.any().optional() }),
  description: 'A small label, with the number of form fields so far and an optional child.',
  component: BadgeComponent,
});
