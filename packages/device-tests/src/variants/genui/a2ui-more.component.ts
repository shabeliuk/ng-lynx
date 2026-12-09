import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { basicFunctions } from '@lynx-js/genui/a2ui/functions';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  A2UI_BASIC_CATALOG,
  A2UI_DEFAULT_CATALOG_ID,
  A2uiSurface,
  createMessageStore,
  defineA2uiCatalog,
  type ServerToClientMessage,
} from 'ng-lynx/genui';

const messages = (list: unknown[]): ServerToClientMessage[] => list as unknown as ServerToClientMessage[];

const SURFACE = {
  version: '1.0',
  createSurface: {
    surfaceId: 'more',
    catalogId: A2UI_DEFAULT_CATALOG_ID,
    components: [
      {
        id: 'root',
        component: 'Column',
        children: ['icon', 'tabs', 'modal', 'radios', 'radio-line', 'picker', 'picker-line', 'when', 'line', 'pie', 'ghost'],
      },
      { id: 'icon', component: 'Icon', name: 'home' },
      { id: 'tab1-body', component: 'Text', text: 'Tab one content' },
      { id: 'tab2-body', component: 'Text', text: 'Tab two content' },
      { id: 'tabs', component: 'Tabs', tabs: [{ title: 'First tab', child: 'tab1-body' }, { title: 'Second tab', child: 'tab2-body' }] },
      { id: 'modal-open', component: 'Text', text: 'Open modal' },
      { id: 'modal-body', component: 'Text', text: 'Modal body text' },
      { id: 'modal', component: 'Modal', trigger: 'modal-open', content: 'modal-body' },
      { id: 'radios', component: 'RadioGroup', items: ['Small', 'Medium', 'Large'], value: { '@path': '/size' } },
      { id: 'radio-line', component: 'Text', text: { '@call': 'formatString', args: { value: 'Size: ${/size}' } } },
      {
        id: 'picker',
        component: 'ChoicePicker',
        variant: 'multipleSelection',
        options: [{ label: 'Red', value: 'red' }, { label: 'Blue', value: 'blue' }],
        value: { '@path': '/colors' },
      },
      { id: 'picker-line', component: 'Text', text: { '@call': 'formatString', args: { value: 'Colors: ${/colors}' } } },
      { id: 'when', component: 'DateTimeInput', label: 'Delivery', value: '2026-03-01', enableTime: false },
      { id: 'line', component: 'LineChart', labels: ['Mon', 'Tue', 'Wed'], series: [{ name: 'Visits', values: [3, 5, 4] }] },
      { id: 'pie', component: 'PieChart', title: 'Share', data: [{ name: 'A', value: 3 }, { name: 'B', value: 1 }] },
      { id: 'ghost', component: 'Hologram' },
    ],
    dataModel: { size: 'Medium', colors: [] },
  },
};

/**
 * The rest of the basic catalog: tabs, a modal, radio buttons, a choice picker, a date input, an icon
 * and two charts, and a component the catalog doesn't have, which renders a notice. Two buttons have
 * the "agent" delete the surface and create it again.
 */
@Component({
  selector: 'app-a2ui-more',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A2uiSurface, LYNX_ELEMENTS],
  template: `
    <view class="button" [flatten]="false" accessibility-label="Delete surface" (tap)="remove()">
      <text class="button-label">Delete surface</text>
    </view>
    <view class="button" [flatten]="false" accessibility-label="Create surface" (tap)="create()">
      <text class="button-label">Create surface</text>
    </view>
    <text class="line" [flatten]="false">Surface: {{ state() }}</text>
    <view class="genui-surface" [flatten]="false">
      <a2ui-surface [messageStore]="store" [catalog]="catalog" />
    </view>
  `,
})
export class A2uiMoreComponent {
  protected readonly catalog = defineA2uiCatalog([...A2UI_BASIC_CATALOG, ...(basicFunctions as never[])]);
  protected readonly store = createMessageStore({ initialMessages: messages([SURFACE]) });
  protected readonly state = signal('created');

  protected remove(): void {
    this.store.push(messages([{ version: '1.0', deleteSurface: { surfaceId: 'more' } }]));
    this.state.set('deleted');
  }

  protected create(): void {
    this.store.push(messages([SURFACE]));
    this.state.set('created again');
  }
}
