import { bootstrapLynxApplication } from 'ng-lynx';

import '../../styles/base.css';
import '../../styles/worklets.css';
import { WorkletRuntimeComponent } from './worklet-runtime.component.js';

bootstrapLynxApplication(WorkletRuntimeComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
