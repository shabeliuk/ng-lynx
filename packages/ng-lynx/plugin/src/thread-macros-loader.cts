/**
 * Flips the thread macros for Main-Thread code. `pluginAngularLynx` defines
 * `__MAIN_THREAD__` / `__LEPUS__` as `false` and `__BACKGROUND__` / `__JS__` as
 * `true` for the whole build, since nearly everything is Background-Thread code.
 * A bundler define can't depend on the module, so the modules of the Main-Thread
 * layer (`mainThreadModules`, inline `'main thread'` functions) go through this
 * loader first, which writes the opposite literals before the define sees them.
 */
const MAIN_THREAD_VALUES: Record<string, string> = {
  __MAIN_THREAD__: 'true',
  __LEPUS__: 'true',
  __BACKGROUND__: 'false',
  __JS__: 'false',
};

const MACRO = /\b(__MAIN_THREAD__|__LEPUS__|__BACKGROUND__|__JS__)\b/g;

function threadMacrosLoader(this: { cacheable?(flag?: boolean): void }, source: string): string {
  this.cacheable?.(true);
  return source.replace(MACRO, (name) => MAIN_THREAD_VALUES[name] ?? name);
}

export = threadMacrosLoader;
