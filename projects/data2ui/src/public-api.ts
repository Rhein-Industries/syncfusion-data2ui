// The components, and what you need to give them your own data. The separate entry points are `/config`
// (connection, limits, design, texts), `/section` (your own sections) and `/examples`.
export { Data2uiCasePanel } from './case-panel';
export { Data2uiCaseView } from './case-view';
// Holds the inputs `sizes`, `locked` and `size` of both components.
export { Data2uiFrame } from './frame';
export type { Data2uiSize, Data2uiSizes, Dimensions } from './size';
export type { Kind } from './kinds';
export type { OperatorInput, SendInput } from './section';
// From the contract: enough to build data by hand and to pass inputs on.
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
