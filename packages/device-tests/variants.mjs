// The variant apps: small apps built with a plugin option or a tool the main app doesn't use.
// Each is `src/variants/<name>/`, built by lynx.config.variants.ts into `<dist>/variants/<name>/`
// and opened by the flow `variant-<name>`.
export const VARIANTS = ['options', 'i18n', 'styling', 'first-screen', 'worklet-runtime', 'genui'];

/** Where run.mjs puts the snapshot `ng-lynx-capture` takes of the first-screen variant. */
export const FIRST_SCREEN_SNAPSHOT = 'node_modules/.cache/device-tests/first-screen.json';
