// Installs `$localize`, for the English build; the translated one has it replaced at build time.
import '@angular/localize/init';

import { bootstrapLynxApplication } from 'ng-lynx';

import '../../styles/base.css';
import { I18nComponent } from './i18n.component.js';

bootstrapLynxApplication(I18nComponent).catch((err) => {
  console.error('[ng-lynx] bootstrap failed', err);
});
