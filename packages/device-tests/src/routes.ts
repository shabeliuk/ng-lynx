import type { Routes } from '@angular/router';

import { CATALOG } from './catalog.js';
import { HomeComponent } from './home.component.js';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  ...CATALOG.flatMap((area) => area.screens).map(({ path, component, loadComponent, children }) =>
    component ? { path, component, children } : { path, loadComponent: loadComponent! },
  ),
];
