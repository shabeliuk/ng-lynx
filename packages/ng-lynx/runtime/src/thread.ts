/**
 * Which Lynx thread the code is running on, known at build time.
 *
 * `pluginAngularLynx` defines the same macros ReactLynx gives its apps. They're
 * replaced by literals while bundling, so a branch for the other thread is dead
 * code and the minifier removes it:
 *
 * | macro | Background Thread | Main Thread |
 * |---|---|---|
 * | `__BACKGROUND__`, `__JS__` | `true` | `false` |
 * | `__MAIN_THREAD__`, `__LEPUS__` | `false` | `true` |
 *
 * Nearly all code is Background-Thread code: your components, services and
 * routes. The Main-Thread modules are the ones listed in `mainThreadModules`,
 * and the functions written inline with `'main thread'`, plus what they import.
 *
 * ```ts
 * if (__MAIN_THREAD__) {
 *   // only the Main-Thread bundle has this
 * }
 * ```
 *
 * App code gets the types with `/// <reference types="ng-lynx/macros" />` (the
 * `rspeedy-env.d.ts` the templates ship has it).
 *
 * Outside a build (a Vitest or Jest run, the web preview's own Node scripts) the
 * macros don't exist; {@link isMainThread} answers `false` there, as a test
 * runs on the Background Thread's side.
 */
// Module-local, so a project that also loads @lynx-js/react's own declarations of
// the same names doesn't see two. Apps get them from `ng-lynx/macros`.
declare const __MAIN_THREAD__: boolean;

/** Whether this code is running on the Main Thread. */
export function isMainThread(): boolean {
  return typeof __MAIN_THREAD__ !== 'undefined' && __MAIN_THREAD__;
}

/** Whether this code is running on the Background Thread. The default outside a build. */
export function isBackgroundThread(): boolean {
  return !isMainThread();
}
