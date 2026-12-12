import {
  Component,
  type ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  resource,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Marked } from 'marked';
import { highlight, loadText } from '../shared/highlight';

/** The same files are also in the package, under `guides`. */
const GUIDES = [
  { id: 'getting-started', title: 'Getting started' },
  { id: 'controls', title: 'Requesting controls' },
  { id: 'size', title: 'Controlling the size' },
  { id: 'limits', title: 'Limits and crashes' },
  { id: 'design', title: 'Changing the design' },
  { id: 'backend', title: 'Building the backend' },
  { id: 'data-types', title: 'Adding a data type' },
];

const marked = new Marked({
  renderer: {
    code: ({ text, lang }) => `<pre tabindex="0"><code>${highlight(text, lang)}</code></pre>`,
  },
  // In the files, the guides link to each other as `name.md`. Here, the link leads to the page.
  walkTokens: (token) => {
    if (token.type === 'link') token['href'] = token['href'].replace(/^(?:\.\/)?([\w-]+)\.md(?=#|$)/, '/guides/$1');
  },
});

@Component({
  selector: 'app-guides-page',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="with-menu">
      <nav class="menu" aria-label="Guides">
        @for (guide of guides; track guide.id) {
          <a [routerLink]="['/guides', guide.id]" routerLinkActive="active" ariaCurrentWhenActive="page">{{
            guide.title
          }}</a>
        }
      </nav>
      @if (html.error()) {
        <p>The guide could not be loaded.</p>
      } @else {
        <article #guideText class="guide" [innerHTML]="html.value()" (click)="follow($event)"></article>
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

  private readonly article = viewChild<ElementRef<HTMLElement>>('guideText');

  constructor() {
    // The Markdown arrives after navigation. Match its heading once the content has rendered.
    afterRenderEffect(() => {
      const fragment = this.router.lastSuccessfulNavigation()?.finalUrl?.fragment;
      if (!fragment || !this.html.hasValue()) return;
      const headings = this.article()?.nativeElement.querySelectorAll('h1, h2, h3, h4');
      const target = Array.from(headings ?? []).find(
        (heading) => heading.textContent.trim().toLowerCase().replace(/\s+/g, '-') === fragment,
      );
      target?.scrollIntoView();
    });
  }

  /** Links to pages of the demo change the page without a reload. */
  protected follow(event: MouseEvent): void {
    const link = (event.target as Element).closest('a');
    const href = link?.getAttribute('href');
    if (!href?.startsWith('/') || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    void this.router.navigateByUrl(href);
  }
}
