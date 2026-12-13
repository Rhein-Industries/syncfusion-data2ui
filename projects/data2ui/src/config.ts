// A separate entry point without Syncfusion, so that even the start page can load it.
import { InjectionToken, type Provider, type Type, inject } from '@angular/core';
import type { Registry } from '@bufbuild/protobuf';
import type { GrpcInterceptor } from '@ngx-grpc/core';
import type { ControlRegistry } from './control-component';
import type { DataOf, Kind } from './kinds';
import type { SectionComponent } from './section';
import { type Data2uiTexts, ENGLISH } from './texts';

export { type Data2uiTexts, ENGLISH, GERMAN } from './texts';

/**
 * Protects the page from data that arrives too often or is too large. Every value must be greater than
 * 0; `Infinity` removes a limit. The backend has to protect itself.
 */
export interface Data2uiLimits {
  /** A panel redraws at most this often. The newest state always wins. */
  redrawsPerSecond: number;
  /** A panel sends at most this many inputs. */
  inputsPerMinute: number;
  /** The assistant may change the size of a panel at most this often. */
  sizeChangesPerMinute: number;
  /** Sections beyond this number do not appear. */
  sections: number;
  /** Longer lists are shortened. */
  entries: number;
  /** Longer texts are shortened. */
  characters: number;
  /** A larger message from the backend is rejected before protobuf deserialization. */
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

// Keep the public types usable when the optional Syncfusion chart package is absent.
type ChartTheme =
  | 'Material'
  | 'Fabric'
  | 'Bootstrap'
  | 'HighContrastLight'
  | 'MaterialDark'
  | 'FabricDark'
  | 'HighContrast'
  | 'BootstrapDark'
  | 'Bootstrap4'
  | 'Tailwind'
  | 'TailwindDark'
  | 'Tailwind3'
  | 'Tailwind3Dark'
  | 'Bootstrap5'
  | 'Bootstrap5Dark'
  | 'Fluent'
  | 'FluentDark'
  | 'Fluent2'
  | 'Fluent2Dark'
  | 'Fluent2HighContrast'
  | 'Material3'
  | 'Material3Dark';

export interface Data2uiDesign {
  /** Which sections appear, and in which order. A data type that is missing here stays hidden. */
  sections?: readonly Kind[];
  /** Your own titles. They take precedence over `titles` in `texts`. */
  titles?: Partial<Record<Kind, string>>;
  /** Level of the titles in the outline of the page, as with h2 to h6. The default is 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Your own components. */
  components?: { [K in Exclude<Kind, 'control'>]?: Type<SectionComponent<DataOf<K>>> };
  /**
   * Line, grid and tooltip of the chart: Syncfusion draws them according to a separate chart theme,
   * not according to the CSS. Only the axis labels take font and text color from the place they are in.
   */
  chart?: { theme?: ChartTheme; color?: string };
}

export interface Data2uiConfig {
  /** Exact names the backend may request. A local list replaces the inherited one. Defaults to none. */
  controls?: ControlRegistry | (() => ControlRegistry);
  /** Default gRPC-Web base URL. A panel's grpcEndpoint input takes precedence over this setting. */
  baseUrl?: string;
  /**
   * Returns the token of the signed-in person. The panel asks again before every call and sends the
   * token as `Authorization: Bearer …`; `null` means: send none. If a panel has its own `accessToken`
   * input, that one applies instead.
   */
  accessToken?: () => string | null | Promise<string | null>;
  /** Extra ngx-grpc interceptors for this panel, after the app's GRPC_INTERCEPTORS. */
  interceptors?: GrpcInterceptor[];
  /** Schemas an interceptor may use to expand the application context as Protobuf JSON. */
  contextRegistry?: Registry;
  /** Include credentials such as cookies on requests to another origin. */
  withCredentials?: boolean;
  /** Limits that you leave out come from `DEFAULT_LIMITS`. */
  limits?: Partial<Data2uiLimits>;
  design?: Data2uiDesign;
  /** What the package says to the operator. Use `GERMAN` or your own texts; the rest stays English. */
  texts?: Partial<Data2uiTexts>;
  /** Language tag for dates and times, such as `de-CH`. Without it, the browser decides. */
  locale?: string;
}

/** The settings that apply at a place. You set them with `provideData2ui`. */
export const DATA2UI_CONFIG = new InjectionToken<Data2uiConfig>('DATA2UI_CONFIG', { factory: () => ({}) });

/**
 * Configures Data2UI: in `app.config.ts` for the whole app, in the `providers` of a component only for
 * that place. A place inherits everything it does not set itself from further out. If you pass a
 * function instead of an object, you can use `inject` in it.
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
    texts: { ...outer.texts, ...own.texts },
    design: {
      ...outer.design,
      ...own.design,
      titles: { ...outer.design?.titles, ...own.design?.titles },
      components: { ...outer.design?.components, ...own.design?.components },
      chart: { ...outer.design?.chart, ...own.design?.chart },
    },
  };
}

/** The texts that apply at this place. */
export const injectTexts = (): Data2uiTexts => ({ ...ENGLISH, ...inject(DATA2UI_CONFIG).texts });

/** All limits with valid values. An invalid value is reported and replaced by the default. */
export function resolveLimits(limits: Partial<Data2uiLimits> = {}): Data2uiLimits {
  const resolved = { ...DEFAULT_LIMITS };
  for (const name of Object.keys(DEFAULT_LIMITS) as (keyof Data2uiLimits)[]) {
    const value = limits[name];
    if (value === undefined) continue;
    if (typeof value === 'number' && value > 0) resolved[name] = value;
    else console.warn(`Data2UI: The limit ${name} = ${value} is invalid. Using ${DEFAULT_LIMITS[name]}.`);
  }
  return resolved;
}
