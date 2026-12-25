import { bootstrapLynxApplication } from 'ng-lynx';

import 'ng-lynx-example-kit/demo.css';
import 'ng-lynx/forms/theme.css';
import './app.css';
import { AppComponent } from './app.component.js';

bootstrapLynxApplication(AppComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
