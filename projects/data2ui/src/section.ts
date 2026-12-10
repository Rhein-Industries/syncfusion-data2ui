// A separate entry point: everything that a section of your own needs.
import { Directive, InjectionToken, input } from '@angular/core';
import type { MessageInitShape } from '@bufbuild/protobuf';
import type { SubmitInputRequest, SubmitInputRequestSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import { ENGLISH } from './texts';

export type { DataOf, Kind } from './kinds';
export { TimePipe } from './time-pipe';

/** An input as a section sends it. Fields that the section leaves out count as empty. */
export type SectionInput = Exclude<
  NonNullable<MessageInitShape<typeof SubmitInputRequestSchema>['input']>,
  { case: undefined }
>;

/**
 * Sections send their inputs with this function. It rejects with an `InputFailedError` if the input was
 * not saved. `failureText` returns the text for the operator.
 */
export const SEND_INPUT = new InjectionToken<(sectionId: string, input: SectionInput) => Promise<void>>('SEND_INPUT');

/** An operator's input as the web app receives it: with all fields filled in. */
export type OperatorInput = Exclude<SubmitInputRequest['input'], { case: undefined }>;

/** Saves an input. Must reject if that fails, so that the section can take the input back. */
export type SendInput = (sectionId: string, input: OperatorInput) => Promise<void>;

/** The base of all sections: each one gets its ID and its data. */
@Directive()
export abstract class SectionComponent<Data> {
  readonly sectionId = input.required<string>();
  readonly data = input.required<Data>();
}

/**
 * The operator sent too much in a short time. A section receives it as the `cause` of an
 * `InputFailedError`.
 */
export class TooManyInputsError extends Error {}

/** An input was not saved. The message is what the operator should read, in the configured language. */
export class InputFailedError extends Error {}

/** What the operator reads when `SEND_INPUT` fails. */
export const failureText = (error: unknown): string =>
  error instanceof InputFailedError ? error.message : ENGLISH.notSaved;

/** For Syncfusion properties that insert their text as HTML. */
export const asHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
