import { Component, computed, inject, input, resource } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Marked } from 'marked';
import { highlight, loadText } from '../shared/highlight';

/** Dieselben Dateien liegen auch im Paket, unter `guides`. */
const GUIDES = [
  { id: 'einbauen', title: 'Einbauen' },
  { id: 'groesse', title: 'Grösse steuern' },
  { id: 'grenzen', title: 'Grenzen und Abstürze' },
  { id: 'design', title: 'Design anpassen' },
  { id: 'backend', title: 'Backend bauen' },
  { id: 'datentyp', title: 'Datentyp ergänzen' },
];

const marked = new Marked({
  renderer: {
    code: ({ text, lang }) => `<pre tabindex="0"><code>${highlight(text, lang)}</code></pre>`,
  },
  // In den Dateien verweisen die Anleitungen aufeinander mit `name.md`. Hier wird daraus die Seite.
  walkTokens: (token) => {
    if (token.type === 'link') token['href'] = token['href'].replace(/^(?:\.\/)?([\w-]+)\.md$/, '/anleitungen/$1');
  },
});

@Component({
  selector: 'app-guides-page',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="with-menu">
      <nav class="menu" aria-label="Anleitungen">
        @for (guide of guides; track guide.id) {
          <a [routerLink]="['/anleitungen', guide.id]" routerLinkActive="active" ariaCurrentWhenActive="page">{{
            guide.title
          }}</a>
        }
      </nav>
      @if (html.error()) {
        <p>Die Anleitung liess sich nicht laden.</p>
      } @else {
        <article class="guide" [innerHTML]="html.value()" (click)="follow($event)"></article>
      }
    </div>
  `,
})
export class GuidesPage {
  readonly id = input<string>();
  protected readonly guides = GUIDES;
  private readonly router = inject(Router);
  private readonly guide = computed(() => GUIDES.find(({ id }) => id === this.id()) ?? GUIDES[0]);
  protected readonly html = resource({
    params: () => this.guide().id,
    loader: async ({ params: id, abortSignal }) => marked.parse(await loadText(`guides/${id}.md`, abortSignal)),
  });

  /** Verweise auf Seiten der Demo wechseln die Seite, ohne sie neu zu laden. */
  protected follow(event: MouseEvent): void {
    const link = (event.target as Element).closest('a');
    const href = link?.getAttribute('href');
    if (!href?.startsWith('/') || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    void this.router.navigateByUrl(href);
  }
}
