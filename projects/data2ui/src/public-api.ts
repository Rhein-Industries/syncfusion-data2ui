// The panel, standalone view and shared types. Each control family has its own entry point.
export { Data2uiCasePanel } from './case-panel';
export { resolveGrpcEndpoint } from './grpc-endpoint';
export { Data2uiCaseView } from './case-view';
export { createData2uiContext, type Data2uiContext } from './context';
export * from './control-component';
export { Data2uiRating } from './rating';
export type { Data2uiErrorEvent } from './rpc-errors';
// Holds the inputs `sizes`, `locked` and `size` of both components.
export { Data2uiFrame } from './frame';
export type { Data2uiSize, Data2uiSizes, Dimensions } from './size';
export { TicketsSection, type TicketRow } from './sections/tickets';
export type { Kind } from './kinds';
export type { OperatorInput, SendInput } from './section';
// From the contract: enough to build data by hand and to pass inputs on.
export {
  type CaseView,
  CaseViewSchema,
  type Control,
  ControlSchema,
  type ControlData,
  ControlDataSchema,
  type ControlInput,
  ControlInputSchema,
  type ControlOption,
  Data2UiService,
  type Section,
  SectionSchema,
  type SubmitInputRequest,
  SubmitInputRequestSchema,
  Tickets_Status,
} from './gen/rhein/data2ui/v1/data2ui_pb';

// Keep the original root exports for existing callers.
export * from '@rhein/syncfusion-data2ui/config';
export * from './section';
export * from './examples';
