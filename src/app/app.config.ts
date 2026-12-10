import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Hier kommt in der Web-App auch `accessToken` dazu.
    provideData2ui({ baseUrl: '/' }),
    provideRouter(
      [
        {
          path: '',
          title: 'Data2UI: So funktioniert es',
          loadComponent: () => import('./explainer/explainer-page').then((m) => m.ExplainerPage),
        },
        { path: 'beispiele', pathMatch: 'full', redirectTo: 'beispiele/panel' },
        {
          path: 'beispiele/:id',
          title: 'Data2UI: Beispiele',
          loadComponent: () => import('./samples/samples-page').then((m) => m.SamplesPage),
        },
        {
          path: 'datentypen',
          title: 'Data2UI: Datentypen',
          loadComponent: () => import('./catalog/catalog-page').then((m) => m.CatalogPage),
        },
        { path: 'anleitungen', pathMatch: 'full', redirectTo: 'anleitungen/einbauen' },
        {
          path: 'anleitungen/:id',
          title: 'Data2UI: Anleitungen',
          loadComponent: () => import('./guides/guides-page').then((m) => m.GuidesPage),
        },
        { path: '**', redirectTo: '' },
      ],
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
  ],
};
