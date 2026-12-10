import { bootstrapLynxApplication } from 'ng-lynx';

import '../../styles/base.css';
import './tailwind.css';
import './styles.scss';
import { StylingComponent } from './styling.component.js';

bootstrapLynxApplication(StylingComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
