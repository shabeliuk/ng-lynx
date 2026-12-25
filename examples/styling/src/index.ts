import { bootstrapLynxApplication } from 'ng-lynx';

import 'ng-lynx-example-kit/demo.css';
import './sass/styles.scss';
import './tailwind/tailwind.css';
import './responsive/responsive.css';
import { AppComponent } from './app.component.js';

bootstrapLynxApplication(AppComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
