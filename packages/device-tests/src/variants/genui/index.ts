import { bootstrapLynxApplication } from 'ng-lynx';

import '../../styles/base.css';
import './genui.css';
import { GenuiComponent } from './genui.component.js';

bootstrapLynxApplication(GenuiComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
