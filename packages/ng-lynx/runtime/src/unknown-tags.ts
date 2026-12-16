/**
 * Dev-build warning for a tag that renders as a plain `<view>` without anyone
 * meaning it to.
 *
 * The Main Thread creates any tag outside Lynx's built-ins and the plugin's
 * `nativeElements` as a `<view>` (ops-apply.ts), which is right for a component
 * selector and silent for a native component the app forgot to list: nothing
 * draws and nothing fails. Only the Background Thread can tell the two apart:
 * Angular calls `RendererFactory2.createRenderer(host, type)` for every component
 * host, during the same change-detection pass that created the element. So the
 * renderer notes each unknown tag here, `createRenderer` takes its component
 * hosts off the list, and whatever is left when the pass ends gets one warning
 * per tag name.
 */
import { LYNX_BUILT_IN_TAGS } from 'ng-lynx/internal/ops';

/**
 * `nativeElements` in `plugin/src/index.ts`. Read when first needed, not at module
 * load, so a harness can set it as a global first.
 */
declare const __NATIVE_ELEMENTS__: readonly string[] | undefined;

/** Unknown tags Angular creates that are never components. */
const NOT_COMPONENTS = ['router-outlet'];

let known: Set<string> | undefined;
const pending = new Map<object, string>();
const warned = new Set<string>();

function knownTags(): Set<string> {
  known ??= new Set([
    ...LYNX_BUILT_IN_TAGS,
    ...NOT_COMPONENTS,
    ...(typeof __NATIVE_ELEMENTS__ !== 'undefined' ? __NATIVE_ELEMENTS__ : []),
  ]);
  return known;
}

/** The renderer created an element: remember it if its tag is unknown. */
export function noteCreatedTag(el: object, name: string): void {
  if (warned.has(name) || knownTags().has(name)) return;
  pending.set(el, name);
}

/** Angular made `host` a component host, so its tag is a selector. */
export function noteComponentHost(host: unknown): void {
  if (typeof host === 'object' && host !== null) pending.delete(host);
}

/** End of a change-detection pass: warn about the unknown tags that aren't components. */
export function reportUnknownTags(): void {
  if (pending.size === 0) return;
  for (const name of pending.values()) {
    if (warned.has(name)) continue;
    warned.add(name);
    console.warn(
      `[ng-lynx] <${name}> is not a Lynx element or an Angular component, so it renders as a plain <view>. `
        + `If the host app registers it as a native component (e.g. <animax-view> in Lynx Explorer), `
        + `add '${name}' to \`nativeElements\` in pluginAngularLynx's options.`,
    );
  }
  pending.clear();
}

/** Forget everything: for a harness that boots more than one app. */
export function resetUnknownTags(): void {
  known = undefined;
  pending.clear();
  warned.clear();
}
