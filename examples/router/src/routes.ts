import type { Routes } from '@angular/router';

import { HomeComponent } from './home.component.js';
import { UserDetailComponent } from './user-detail.component.js';
import { UsersComponent } from './users.component.js';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'users', component: UsersComponent },
  { path: 'users/:id', component: UserDetailComponent },
  {
    // The page is a file of its own, fetched on the first visit. The `webpackChunkName` comment is
    // required: without a name, Lynx's build packs the file as a lazy bundle and deletes it, and
    // opening the page fails (docs/guide/routing.md).
    path: 'lazy',
    loadComponent: () =>
      import(/* webpackChunkName: "lazy-route" */ './lazy.component.js').then(
        (m) => m.LazyComponent,
      ),
  },
];
