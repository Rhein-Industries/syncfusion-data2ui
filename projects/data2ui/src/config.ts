// Eigener Einstieg ohne Syncfusion, damit schon die Startseite ihn laden kann.
import { InjectionToken, type Provider, type Type, inject } from '@angular/core';
import type { Interceptor } from '@connectrpc/connect';
import type { ChartTheme } from '@syncfusion/ej2-angular-charts';
import type { DataOf, Kind } from './kinds';
import type { SectionComponent } from './section';

/**
 * Schützt die Seite vor zu vielen oder zu grossen Daten. Jeder Wert muss grösser als 0 sein;
 * `Infinity` hebt eine Grenze auf. Das Backend muss sich selbst schützen.
 */
export interface Data2uiLimits {
  /** So oft zeichnet ein Panel höchstens neu. Der neueste Stand gewinnt immer. */
  redrawsPerSecond: number;
  /** So viele Eingaben sendet ein Panel höchstens. */
  inputsPerMinute: number;
  /** So oft darf der Assistent die Grösse eines Panels höchstens ändern. */
  sizeChangesPerMinute: number;
  /** Mehr Abschnitte erscheinen nicht. */
  sections: number;
  /** Längere Listen werden gekürzt. */
  entries: number;
  /** Längere Texte werden gekürzt. */
  characters: number;
  /** Eine grössere Nachricht des Backends wird abgewiesen, bevor der Browser sie liest. */
  bytesPerMessage: number;
}

export const DEFAULT_LIMITS: Readonly<Data2uiLimits> = {
  redrawsPerSecond: 2,
  inputsPerMinute: 30,
  sizeChangesPerMinute: 6,
  sections: 20,
  entries: 200,
  characters: 5_000,
  bytesPerMessage: 4 * 1024 * 1024,
};

export interface Data2uiDesign {
  /** Welche Abschnitte erscheinen und in welcher Reihenfolge. Was fehlt, bleibt verborgen. */
  sections?: readonly Kind[];
  /** Eigene Titel. */
  titles?: Partial<Record<Kind, string>>;
  /** Ebene der Titel in der Gliederung der Seite, wie bei h2 bis h6. Ohne Angabe 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Eigene Komponenten. */
  components?: { [K in Kind]?: Type<SectionComponent<DataOf<K>>> };
  /**
   * Linie, Gitter und Tooltip des Diagramms: Syncfusion zeichnet sie nach einem eigenen Chart-Theme,
   * nicht nach dem CSS. Nur die Achsenbeschriftung übernimmt Schrift und Textfarbe von ihrer Stelle.
   */
  chart?: { theme?: ChartTheme; color?: string };
}

export interface Data2uiConfig {
  /** Adresse des gRPC-Web-Endpunkts. Ohne Angabe der Host der Web-App. */
  baseUrl?: string;
  /** Liefert das Token der angemeldeten Person. Wird vor jedem Aufruf neu gefragt. */
  accessToken?: () => string | null | Promise<string | null>;
  /** Weitere Schritte vor jedem Aufruf, etwa für eigene Header. */
  interceptors?: Interceptor[];
  /** Eigenes `fetch`, etwa mit `credentials: 'include'` für Cookies auf einem anderen Host. */
  fetch?: typeof fetch;
  /** Was fehlt, kommt aus DEFAULT_LIMITS. */
  limits?: Partial<Data2uiLimits>;
  design?: Data2uiDesign;
}

/** Die Einstellungen, die an einer Stelle gelten. Gesetzt werden sie mit `provideData2ui`. */
export const DATA2UI_CONFIG = new InjectionToken<Data2uiConfig>('DATA2UI_CONFIG', { factory: () => ({}) });

/**
 * Stellt Data2UI ein: in `app.config.ts` für die ganze App, in den `providers` einer Komponente nur
 * für diese Stelle. Eine Stelle übernimmt alles, was sie nicht selbst angibt, von weiter aussen.
 * Mit einer Funktion statt eines Objekts lässt sich `inject` verwenden.
 */
export function provideData2ui(config: Data2uiConfig | (() => Data2uiConfig)): Provider {
  return {
    provide: DATA2UI_CONFIG,
    useFactory: () => {
      const outer = inject(DATA2UI_CONFIG, { skipSelf: true, optional: true }) ?? {};
      return merge(outer, typeof config === 'function' ? config() : config);
    },
  };
}

function merge(outer: Data2uiConfig, own: Data2uiConfig): Data2uiConfig {
  return {
    ...outer,
    ...own,
    limits: { ...outer.limits, ...own.limits },
    design: {
      ...outer.design,
      ...own.design,
      titles: { ...outer.design?.titles, ...own.design?.titles },
      components: { ...outer.design?.components, ...own.design?.components },
      chart: { ...outer.design?.chart, ...own.design?.chart },
    },
  };
}

/** Alle Grenzen mit gültigen Werten. Ein ungültiger Wert wird gemeldet und durch den Standard ersetzt. */
export function resolveLimits(limits: Partial<Data2uiLimits> = {}): Data2uiLimits {
  const resolved = { ...DEFAULT_LIMITS };
  for (const name of Object.keys(DEFAULT_LIMITS) as (keyof Data2uiLimits)[]) {
    const value = limits[name];
    if (value === undefined) continue;
    if (typeof value === 'number' && value > 0) resolved[name] = value;
    else console.warn(`Data2UI: Die Grenze ${name} = ${value} ist ungültig. Es gilt ${DEFAULT_LIMITS[name]}.`);
  }
  return resolved;
}
