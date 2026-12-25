import { bootstrapLynxApplication } from 'ng-lynx';

import 'ng-lynx-example-kit/demo.css';
// The controls' own look, from CSS custom properties. app.css sets a few of them.
import 'ng-lynx/forms/theme.css';
import './app.css';
import { AppComponent } from './app.component.js';

bootstrapLynxApplication(AppComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
