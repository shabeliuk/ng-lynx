import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { basicFunctions } from '@lynx-js/genui/a2ui/functions';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import {
  A2UI_BASIC_CATALOG,
  A2UI_CHECKS_OK,
  A2UI_DEFAULT_CATALOG_ID,
  A2uiButton,
  A2uiCard,
  A2uiCheckBox,
  A2uiColumn,
  A2uiDivider,
  A2uiImage,
  A2uiList,
  A2uiLoading,
  A2uiRow,
  A2uiSession,
  A2uiSlider,
  A2uiText,
  A2uiTextField,
  A2uiUnsupportedNotice,
  a2uiAccessibilityAttributes,
  coerceA2uiBoolean,
  componentCatalog,
  createLibrary,
  createMessageStore,
  createOpenUiLibrary,
  createParser,
  createStreamingParser,
  defineA2uiCatalog,
  evaluateA2uiChecks,
  MessageProcessor,
  normalizePayloadToMessages,
  OpenuiButtonComponent,
  OpenuiButtonsComponent,
  OpenuiCardComponent,
  OpenuiCardHeaderComponent,
  OpenuiCheckBoxComponent,
  OpenuiColumnComponent,
  OpenuiDividerComponent,
  OpenuiImageComponent,
  OpenuiRowComponent,
  OpenuiSliderComponent,
  OpenuiStackComponent,
  OpenuiTagComponent,
  OpenuiTextComponent,
  OpenuiTextContentComponent,
  OpenuiTextFieldComponent,
  resolveA2uiCatalog,
  resolveBindingPath,
  resolveComponentProps,
  serializeA2uiCatalog,
  trackA2uiSignals,
  UNSUPPORTED_PROP,
  type ServerToClientMessage,
} from 'ng-lynx/genui';

import { BannerComponent, BANNER_SCHEMA } from './banner.component.js';
import { BADGE } from './badge.component.js';

const V = '1.0';
const asMessages = (list: unknown[]): ServerToClientMessage[] => list as unknown as ServerToClientMessage[];
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function expect(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(what);
}

async function until(condition: () => boolean, what: string, ms = 4000): Promise<void> {
  const end = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await sleep(40);
  }
}

const A2UI_CLASSES = [A2uiText, A2uiButton, A2uiRow, A2uiColumn, A2uiCard, A2uiDivider, A2uiImage, A2uiList, A2uiLoading, A2uiTextField, A2uiCheckBox, A2uiSlider];
const OPENUI_CLASSES = [
  OpenuiButtonComponent, OpenuiButtonsComponent, OpenuiCardComponent, OpenuiCardHeaderComponent, OpenuiCheckBoxComponent,
  OpenuiColumnComponent, OpenuiDividerComponent, OpenuiImageComponent, OpenuiRowComponent, OpenuiSliderComponent,
  OpenuiStackComponent, OpenuiTagComponent, OpenuiTextComponent, OpenuiTextContentComponent, OpenuiTextFieldComponent,
];

interface Check {
  name: string;
  run: () => Promise<unknown> | unknown;
}

const CHECKS: Check[] = [
  {
    name: 'basic catalog holds every component class',
    run: () => {
      const catalog = defineA2uiCatalog([...A2UI_BASIC_CATALOG, ...(basicFunctions as never[])]);
      const held = new Set(resolveA2uiCatalog(catalog).values());
      for (const type of A2UI_CLASSES) expect(held.has(type), 'a class is missing from the catalog');
      expect(catalog.components.length === 20, `${catalog.components.length} components`);
      expect(catalog.functions.length > 0, 'no functions');
    },
  },
  {
    name: 'catalog define, resolve and serialize',
    run: () => {
      const catalog = defineA2uiCatalog([{ name: 'Banner', component: BannerComponent, schema: BANNER_SCHEMA }]);
      expect(resolveA2uiCatalog(catalog).get('Banner') === BannerComponent, 'resolve');
      const serialized = serializeA2uiCatalog(catalog, A2UI_DEFAULT_CATALOG_ID) as unknown as {
        components: Record<string, { properties: { component: { const: string } } }>;
      };
      expect(serialized.components['Banner']?.properties.component.const === 'Banner', 'serialized name');
      let refused = false;
      try {
        serializeA2uiCatalog(defineA2uiCatalog([...A2UI_BASIC_CATALOG]));
      } catch {
        refused = true;
      }
      expect(refused, 'a catalog without schemas serialized');
    },
  },
  {
    name: 'binding helpers',
    run: () => {
      expect(resolveBindingPath('label', '/items/0') === '/items/0/label', 'a relative path');
      expect(resolveBindingPath('/a/b') === '/a/b', 'an absolute path');
      expect(coerceA2uiBoolean('true') === true && coerceA2uiBoolean('false') === false && coerceA2uiBoolean(0) === false, 'booleans');
      expect(typeof UNSUPPORTED_PROP === 'symbol', 'the marker is a symbol');
      expect(Object.keys(a2uiAccessibilityAttributes({ label: 'Total' })).some((key) => key.includes('label')), 'accessibility attributes');
    },
  },
  {
    name: 'messages: normalize and process',
    run: () => {
      const fallback = normalizePayloadToMessages('Plain text from an agent');
      expect(Array.isArray(fallback) && fallback.length > 0, 'plain text becomes messages');
      const structured = { version: V, updateDataModel: { surfaceId: 's', path: '/a', value: 1 } };
      expect(normalizePayloadToMessages([structured]).length === 1, 'a structured message passes through');
      expect(new MessageProcessor().getSurfaces().size === 0, 'a new processor has no surfaces');
    },
  },
  {
    name: 'session: props, checks and tracking',
    run: async () => {
      const catalog = defineA2uiCatalog([...A2UI_BASIC_CATALOG, ...(basicFunctions as never[])]);
      const store = createMessageStore({
        initialMessages: asMessages([
          {
            version: V,
            createSurface: {
              surfaceId: 'parts',
              catalogId: A2UI_DEFAULT_CATALOG_ID,
              components: [
                { id: 'root', component: 'Column', children: ['greeting'] },
                { id: 'greeting', component: 'Text', text: { '@call': 'formatString', args: { value: 'Hello ${/name}' } } },
              ],
              dataModel: { name: 'Ada', empty: '' },
            },
          },
        ]),
      });
      const session = new A2uiSession();
      try {
        session.registerCatalog(A2UI_DEFAULT_CATALOG_ID, catalog);
        session.consume(store);
        const surface = session.processor.getOrCreateSurface('parts');
        const raw = surface.components.get('greeting') as unknown as Record<string, unknown>;
        expect(componentCatalog(raw, surface, session.processor) !== undefined, 'the component has no catalog');
        const read = (): string => String(resolveComponentProps(raw, surface, undefined, session.processor, catalog.functions).props['text']);
        expect(read() === 'Hello Ada', `props gave "${read()}"`);
        let seen = '';
        const off = trackA2uiSignals(surface, () => {
          seen = read();
        });
        store.push(asMessages([{ version: V, updateDataModel: { surfaceId: 'parts', path: '/name', value: 'Grace' } }]));
        session.consume(store);
        await until(() => seen === 'Hello Grace', `tracking saw "${seen}"`);
        off();
        const failing = evaluateA2uiChecks(
          session.processor,
          [{ condition: { '@call': 'required', args: { value: { '@path': '/empty' } } }, message: 'Needed' }],
          surface,
          undefined,
          catalog.functions,
        );
        expect(!failing.ok && failing.firstFailureMessage === 'Needed', 'a failing check');
        expect(evaluateA2uiChecks(session.processor, [], surface, undefined, catalog.functions) === A2UI_CHECKS_OK, 'no checks');
      } finally {
        session.dispose();
      }
    },
  },
  {
    name: 'openui library holds every component class',
    run: () => {
      const library = createOpenUiLibrary();
      const held = new Set(Object.values(library.components).map((definition) => definition.component));
      for (const type of OPENUI_CLASSES) expect(held.has(type), 'a class is missing from the library');
    },
  },
  {
    name: 'openui parsers',
    run: () => {
      const library = createOpenUiLibrary();
      const parsed = createParser(library.toJSONSchema(), library.root).parse('root = Stack([Text("hi")])');
      expect(parsed.root?.typeName === 'Stack', `root is ${parsed.root?.typeName}`);
      const streaming = createStreamingParser(library.toJSONSchema(), library.root);
      expect(streaming.push('root = Stack([Tex').meta.incomplete, 'a cut-off response is incomplete');
      const done = streaming.push('t("hi")])');
      expect(done.root?.typeName === 'Stack' && !done.meta.incomplete, 'the finished response');
    },
  },
  {
    name: 'openui custom library',
    run: () => {
      const library = createLibrary({ components: [BADGE], root: 'Badge' });
      const parsed = createParser(library.toJSONSchema(), library.root).parse('root = Badge("x")');
      expect(parsed.root?.typeName === 'Badge', `root is ${parsed.root?.typeName}`);
    },
  },
];

/**
 * The pieces of ng-lynx/genui that no screen draws: catalog helpers, prop and check resolution on a
 * session, signal tracking, message normalizing, the parsers and the libraries' classes. Each check
 * runs when the tab opens, and a failure is listed; a notice component is drawn as it is.
 */
@Component({
  selector: 'app-parts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A2uiUnsupportedNotice, LYNX_ELEMENTS],
  template: `
    <text class="line" [flatten]="false">Parts: {{ passed() }}/{{ total }}</text>
    <text class="line" [flatten]="false">{{ finished() ? 'Parts finished' : 'Parts running' }}</text>
    <text class="line" [flatten]="false">Failures: {{ failures().length === 0 ? 'none' : failures().length }}</text>
    @for (failure of failures(); track failure) {
      <text class="line" [flatten]="false">{{ failure }}</text>
    }
    <a2ui-unsupported-notice kind="component" nodeId="parts-node" />
  `,
})
export class PartsComponent {
  protected readonly total = CHECKS.length;
  protected readonly passed = signal(0);
  protected readonly failures = signal<string[]>([]);
  protected readonly finished = signal(false);

  constructor() {
    void this.runAll();
  }

  private async runAll(): Promise<void> {
    for (const { name, run } of CHECKS) {
      try {
        await run();
        this.passed.update((n) => n + 1);
      } catch (error) {
        this.failures.update((all) => [...all, `${name}: ${(error as Error).message}`]);
      }
    }
    this.finished.set(true);
  }
}
