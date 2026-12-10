import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { basicFunctions } from '@lynx-js/genui/a2ui/functions';
import { lynxAssetUrl } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  A2UI_BASIC_CATALOG,
  A2UI_DEFAULT_CATALOG_ID,
  A2uiSurface,
  createMessageStore,
  defineA2uiCatalog,
  type A2uiOutgoingMessage,
  type ServerToClientMessage,
  type UserActionPayload,
} from 'ng-lynx/genui';

import { BannerComponent, BANNER_SCHEMA } from './banner.component.js';

const messages = (list: unknown[]): ServerToClientMessage[] => list as unknown as ServerToClientMessage[];

/**
 * A shop in A2UI v1.0: the components of the basic catalog that need nothing from a flow but a
 * tap or a few letters, a function call in a prop, a template of children, `@checks`, and a custom
 * catalog component. The scripted agent answers the Add and Send buttons by updating the data model.
 */
@Component({
  selector: 'app-a2ui-basics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A2uiSurface, LYNX_ELEMENTS],
  template: `
    <view class="genui-surface" [flatten]="false">
      <a2ui-surface [messageStore]="store" [catalog]="catalog" [messageHandler]="onMessage" (action)="onAction($event)" />
    </view>
    <view class="genui-surface genui-list" [flatten]="false">
      <a2ui-surface [messageStore]="listStore" [catalog]="catalog" />
    </view>
    <text class="line" [flatten]="false">Agent: {{ lastAction() }}</text>
    <text class="line" [flatten]="false">Sent to agent: {{ sent() }}</text>
  `,
})
export class A2uiBasicsComponent {
  protected readonly catalog = defineA2uiCatalog([
    ...A2UI_BASIC_CATALOG,
    { name: 'Banner', component: BannerComponent, schema: BANNER_SCHEMA },
    ...(basicFunctions as never[]),
  ]);
  protected readonly lastAction = signal('none');
  protected readonly sent = signal('');
  private readonly types = new Set<string>();
  protected readonly store = createMessageStore({
    initialMessages: messages([
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'shop',
          catalogId: A2UI_DEFAULT_CATALOG_ID,
          components: [
            {
              id: 'root',
              component: 'Column',
              children: ['banner', 'title', 'card', 'rule', 'pic', 'wait', 'name', 'hello', 'gift', 'gift-line', 'qty', 'qty-line', 'add', 'send', 'status'],
            },
            { id: 'banner', component: 'Banner', title: 'Spring sale', child: 'banner-note' },
            { id: 'banner-note', component: 'Text', text: 'Inside the banner' },
            { id: 'title', component: 'Text', text: 'Lynx Gear Shop', variant: 'headline' },
            { id: 'card', component: 'Card', child: 'card-body' },
            { id: 'card-body', component: 'Column', children: ['product', 'price', 'badges'] },
            { id: 'product', component: 'Text', text: { '@path': '/product/name' } },
            { id: 'price', component: 'Text', text: { '@call': 'formatString', args: { value: 'Price: ${/product/price}' } } },
            { id: 'badges', component: 'Row', children: { path: '/product/badges', componentId: 'badge' } },
            { id: 'badge', component: 'Text', text: { '@path': 'label' } },
            { id: 'rule', component: 'Divider' },
            { id: 'pic', component: 'Image', url: lynxAssetUrl('../../square.png') },
            { id: 'wait', component: 'Loading' },
            { id: 'name', component: 'TextField', label: 'Your name', value: { '@path': '/form/name' } },
            { id: 'hello', component: 'Text', text: { '@call': 'formatString', args: { value: 'Hello, ${/form/name}!' } } },
            { id: 'gift', component: 'CheckBox', label: 'Gift wrap', value: { '@path': '/order/gift' } },
            { id: 'gift-line', component: 'Text', text: { '@call': 'formatString', args: { value: 'Gift wrap: ${/order/gift}' } } },
            { id: 'qty', component: 'Slider', label: 'Quantity', value: { '@path': '/order/qty' }, minValue: 1, maxValue: 5, step: 1 },
            { id: 'qty-line', component: 'Text', text: { '@call': 'formatString', args: { value: 'Quantity: ${/order/qty}' } } },
            { id: 'add-label', component: 'Text', text: 'Add to cart' },
            {
              id: 'add',
              component: 'Button',
              child: 'add-label',
              action: { event: { name: 'add-to-cart', context: { qty: { '@path': '/order/qty' } } } },
              '@accessibility': { label: 'Add to cart' },
            },
            { id: 'send-label', component: 'Text', text: 'Send name' },
            {
              id: 'send',
              component: 'Button',
              child: 'send-label',
              action: { event: { name: 'send-name', context: { name: { '@path': '/form/name' } } } },
              '@checks': [{ condition: { '@call': 'required', args: { value: { '@path': '/form/name' } } }, message: 'Name is required' }],
            },
            { id: 'status', component: 'Text', text: { '@path': '/order/status' } },
          ],
          dataModel: {
            product: { name: 'Lynx Hoodie', price: '$49', badges: [{ label: 'NEW' }, { label: 'SOFT' }] },
            form: { name: '' },
            order: { gift: false, qty: 1, status: 'Nothing ordered yet.' },
          },
        },
      },
    ]),
  });

  /** A second surface: the List is a scroll view that fills its parent, so it gets a box of its own. */
  protected readonly listStore = createMessageStore({
    initialMessages: messages([
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'stock',
          catalogId: A2UI_DEFAULT_CATALOG_ID,
          components: [
            { id: 'root', component: 'List', children: { path: '/items', componentId: 'item' } },
            { id: 'item', component: 'Text', text: { '@call': 'formatString', args: { value: 'Item: ${label}' } } },
          ],
          dataModel: { items: [{ label: 'Scarf' }, { label: 'Gloves' }] },
        },
      },
    ]),
  });

  /** The transport: every message the renderer sends. */
  protected readonly onMessage = (outgoing: A2uiOutgoingMessage): void => {
    const message = outgoing.message as unknown as Record<string, unknown>;
    for (const key of Object.keys(message)) if (key !== 'version') this.types.add(key);
    this.sent.set([...this.types].sort().join(', '));
  };

  protected onAction(action: UserActionPayload): void {
    this.lastAction.set(`${action.name} ${JSON.stringify(action.context)}`);
    const status =
      action.name === 'add-to-cart'
        ? `Added ${String(action.context['qty'])} to the cart.`
        : `Sent the name ${String(action.context['name'])}.`;
    this.store.push(messages([{ version: '1.0', updateDataModel: { surfaceId: 'shop', path: '/order/status', value: status } }]));
  }
}

