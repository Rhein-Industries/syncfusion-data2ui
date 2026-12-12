import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // An invented token that the example backend accepts. Your web app returns the real one here.
    provideData2ui({ accessToken: () => 'demo-token', locale: 'en-GB' }),
    provideRouter(
      [
        {
          path: '',
          title: 'Data2UI: How it works',
          loadComponent: () => import('./explainer/explainer-page').then((m) => m.ExplainerPage),
        },
        { path: 'samples', pathMatch: 'full', redirectTo: 'samples/panel' },
        {
          path: 'samples/:id',
          // Keep the sample and its current selection alive when demonstrating router updates.
          children: [{ path: 'details', children: [] }],
          title: 'Data2UI: Samples',
          loadComponent: () => import('./samples/samples-page').then((m) => m.SamplesPage),
        },
        {
          path: 'data-types',
          title: 'Data2UI: Data types',
          loadComponent: () => import('./catalog/catalog-page').then((m) => m.CatalogPage),
        },
        { path: 'guides', pathMatch: 'full', redirectTo: 'guides/getting-started' },
        {
          path: 'guides/:id',
          title: 'Data2UI: Guides',
          loadComponent: () => import('./guides/guides-page').then((m) => m.GuidesPage),
        },
        { path: '**', redirectTo: '' },
      ],
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
  ],
};
