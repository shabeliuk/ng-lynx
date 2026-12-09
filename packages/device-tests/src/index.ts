// First, so its clock starts before Angular evaluates.
import { boot } from './boot-clock.js';
import './perf-probe.js';

import { bootstrapLynxApplication, whenFlushed } from 'ng-lynx';
import { provideLynxHttpClient } from 'ng-lynx/http';
import { provideLynxRouter } from 'ng-lynx/router';

// The controls' default look, before the app's own styles so those win.
import 'ng-lynx/forms/theme.css';
import './app.css';
import { AppComponent } from './app.component.js';
import { routes } from './routes.js';

// The thread macros: `true` here, `false` in Main-Thread code (src/worklets.ts).
// verify:thread-macros looks for the string in the Background bundle.
(globalThis as { __ngMacroBG?: string }).__ngMacroBG = __BACKGROUND__ && __JS__ && !__MAIN_THREAD__ && !__LEPUS__
  ? 'ngmacro:background'
  : 'ngmacro:inconsistent';

// verify:rspeedy-options defines this through `source.define`; a normal build doesn't.
declare const __NG_LYNX_MATRIX_DEFINE__: string | undefined;
(globalThis as { __ngMatrix?: string }).__ngMatrix =
  typeof __NG_LYNX_MATRIX_DEFINE__ === 'undefined' ? 'matrix-define-unset' : __NG_LYNX_MATRIX_DEFINE__;

bootstrapLynxApplication(AppComponent, {
  providers: [provideLynxRouter(routes), provideLynxHttpClient()],
})
  .then(() => {
    boot.ready = Date.now();
    // The first batch, applied on the Main Thread.
    return whenFlushed().then(() => {
      boot.firstFrame = Date.now();
    });
  })
  .catch((err) => {
    console.error('[ng-lynx] bootstrap failed', err);
  });
