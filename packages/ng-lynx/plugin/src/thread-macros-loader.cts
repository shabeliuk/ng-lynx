/**
 * Flips the thread macros for Main-Thread code. `pluginAngularLynx` defines
 * `__MAIN_THREAD__` / `__LEPUS__` as `false` and `__BACKGROUND__` / `__JS__` as
 * `true` for the whole build, since nearly everything is Background-Thread code.
 * A bundler define can't depend on the module, so the modules of the Main-Thread
 * layer (`mainThreadModules`, inline `'main thread'` functions) go through this
 * loader first, which writes the opposite literals before the define sees them.
 *
 * It also catches a file that reached the Main-Thread layer only through an
 * import: one with inline `'main thread'` functions that isn't in
 * `mainThreadModules`. Its Main-Thread half is registered separately, and the copy
 * imported here is the Background form, whose functions are stand-ins that throw
 * when called. Nothing else would say so until the call fails on a device.
 */
import { MAIN_THREAD_QUERY } from './inline-main-thread.cjs';

const MAIN_THREAD_VALUES: Record<string, string> = {
  __MAIN_THREAD__: 'true',
  __LEPUS__: 'true',
  __BACKGROUND__: 'false',
  __JS__: 'false',
};

const MACRO = /\b(__MAIN_THREAD__|__LEPUS__|__BACKGROUND__|__JS__)\b/g;

/** `inline-main-thread.cts`'s name for `ɵinlineMainThread` in the Background form of a file. */
const BACKGROUND_HELPER = /\b__ngInlineMainThread\b/;

interface LoaderContext {
  cacheable?(flag?: boolean): void;
  emitWarning?(warning: Error): void;
  resourcePath?: string;
  resourceQuery?: string;
  rootContext?: string;
}

function threadMacrosLoader(this: LoaderContext, source: string): string {
  this.cacheable?.(true);
  if (BACKGROUND_HELPER.test(source) && !(this.resourceQuery ?? '').includes(MAIN_THREAD_QUERY)) {
    const file = this.resourcePath ?? 'a file';
    const shown = this.rootContext && file.startsWith(this.rootContext) ? file.slice(this.rootContext.length + 1) : file;
    this.emitWarning?.(
      new Error(
        `[ng-lynx] ${shown} is imported by Main-Thread code, but it isn't in \`mainThreadModules\`. `
          + "Its 'main thread' functions reach the Main Thread as Background-Thread stand-ins and throw when called. "
          + "List the file in \`mainThreadModules\`, or move what the Main Thread imports into a file that is.",
      ),
    );
  }
  return source.replace(MACRO, (name) => MAIN_THREAD_VALUES[name] ?? name);
}

export = threadMacrosLoader;
