// Outside src/ on purpose: the package's own build also loads @lynx-js/react's types,
// which declare the same four names, and a second declaration is an error.
/**
 * Types for the thread macros the build defines: `__BACKGROUND__`, `__JS__`,
 * `__MAIN_THREAD__` and `__LEPUS__`. Reference them from an app's `rspeedy-env.d.ts`:
 *
 * ```ts
 * /// <reference types="ng-lynx/macros" />
 * ```
 *
 * Not loaded by `import 'ng-lynx'`, because a project that also has
 * `@lynx-js/react`'s types already has the same four names, and a second
 * declaration is an error. See `isMainThread()` and docs/main-thread/worklets.md.
 */
declare global {
  /** `true` in Background-Thread code. Same as `__JS__`. */
  const __BACKGROUND__: boolean;
  /** `true` in Background-Thread code. Same as `__BACKGROUND__`. */
  const __JS__: boolean;
  /** `true` in Main-Thread code. Same as `__LEPUS__`. */
  const __MAIN_THREAD__: boolean;
  /** `true` in Main-Thread code (Lepus is the engine's name for it). Same as `__MAIN_THREAD__`. */
  const __LEPUS__: boolean;
}

export {};
