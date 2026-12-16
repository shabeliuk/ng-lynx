import { bootstrapLynxApplication } from 'ng-lynx';

import './styles/app.css';
import './styles/lynx.css';
import './styles/angular.css';
import './styles/other.css';
import './styles/showcase.css';
import { AppComponent } from './app.component.js';

bootstrapLynxApplication(AppComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
