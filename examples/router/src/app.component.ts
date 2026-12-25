import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

/** The id is the route's path. */
const TABS = [
  { id: '', label: 'Home' },
  { id: 'users', label: 'Users' },
  { id: 'lazy', label: 'On demand' },
] as const satisfies readonly DemoTab[];

/**
 * The Angular Router, with its history in memory instead of a browser's (docs/guide/routing.md).
 *
 * `<router-outlet>` is a real, empty element here, and the page is inserted beside it. The pages
 * take their height from the `demo-body` class on their hosts.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, RouterOutlet],
  template: `
    <demo-shell
      title="Navigation"
      lead="The Angular Router as you know it: routes, parameters and pages loaded on demand."
      [tabs]="tabs"
      [tab]="tab()"
      (tabChange)="router.navigateByUrl('/' + $event)"
    >
      <router-outlet />
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly router = inject(Router);
  protected readonly tabs = TABS;

  /** The tab a page belongs to: the first part of its address. */
  protected readonly tab = signal<(typeof TABS)[number]['id']>('');

  constructor() {
    this.router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const page = event.urlAfterRedirects.split('/')[1];
      this.tab.set(TABS.find((tab) => tab.id === page)?.id ?? '');
    });
    const first = startTab(TABS);
    if (first) void this.router.navigateByUrl(`/${first}`);
  }
}
