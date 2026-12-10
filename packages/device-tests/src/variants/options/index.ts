import { bootstrapLynxApplication } from 'ng-lynx';

import '../../styles/base.css';
import './options.css';
import { OptionsComponent } from './options.component.js';

bootstrapLynxApplication(OptionsComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
