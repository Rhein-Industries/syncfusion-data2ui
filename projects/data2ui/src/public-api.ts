// Die Komponenten und was man braucht, um ihnen eigene Daten zu geben. Eigene Einstiege haben
// `/config` (Verbindung, Grenzen, Design), `/section` (eigene Abschnitte) und `/examples`.
export { Data2uiCasePanel } from './case-panel';
export { Data2uiCaseView } from './case-view';
// Trägt die Eingaben `sizes`, `locked` und `size` beider Komponenten.
export { Data2uiFrame } from './frame';
export type { Data2uiSize, Data2uiSizes, Dimensions } from './size';
export type { Kind } from './kinds';
export type { OperatorInput, SendInput } from './section';
// Aus dem Vertrag: genug, um Daten von Hand zu bauen und Eingaben weiterzugeben.
export {
  type CaseView,
  CaseViewSchema,
  Data2UiService,
  type Section,
  SectionSchema,
  type SubmitInputRequest,
  SubmitInputRequestSchema,
  Tickets_Status,
} from './gen/rhein/data2ui/v1/data2ui_pb';
