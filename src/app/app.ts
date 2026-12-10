import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header>
      <strong>Data2UI</strong>
      <nav aria-label="Seiten">
        @for (page of pages; track page.path) {
          <a
            [routerLink]="page.path"
            routerLinkActive="active"
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: page.path === '/' }"
            >{{ page.title }}</a
          >
        }
      </nav>
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {
  protected readonly pages = [
    { path: '/', title: 'So funktioniert es' },
    { path: '/beispiele', title: 'Beispiele' },
    { path: '/datentypen', title: 'Datentypen' },
    { path: '/anleitungen', title: 'Anleitungen' },
  ];
}
