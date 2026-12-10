import { bootstrapLynxApplication } from 'ng-lynx';

import '../../styles/base.css';
import { FirstScreenComponent } from './first-screen.component.js';

bootstrapLynxApplication(FirstScreenComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
