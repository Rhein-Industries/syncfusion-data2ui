// Eigener Einstieg: alles, was ein eigener Abschnitt braucht.
import { Directive, InjectionToken, input } from '@angular/core';
import type { MessageInitShape } from '@bufbuild/protobuf';
import type { SubmitInputRequest, SubmitInputRequestSchema } from './gen/rhein/data2ui/v1/data2ui_pb';

export type { DataOf, Kind } from './kinds';
export { TimePipe } from './time-pipe';

/** Eingabe, wie ein Abschnitt sie sendet. Felder, die er weglässt, gelten als leer. */
export type SectionInput = Exclude<
  NonNullable<MessageInitShape<typeof SubmitInputRequestSchema>['input']>,
  { case: undefined }
>;

/** Damit senden Abschnitte ihre Eingaben. Schlägt fehl, wenn die Eingabe nicht gespeichert wurde. */
export const SEND_INPUT = new InjectionToken<(sectionId: string, input: SectionInput) => Promise<void>>('SEND_INPUT');

/** Eingabe eines Operators, wie die Web-App sie bekommt: vollständig ausgefüllt. */
export type OperatorInput = Exclude<SubmitInputRequest['input'], { case: undefined }>;

/** Speichert eine Eingabe. Muss fehlschlagen, wenn das nicht klappt: Dann nimmt der Abschnitt sie zurück. */
export type SendInput = (sectionId: string, input: OperatorInput) => Promise<void>;

/** Grundlage aller Abschnitte: Jeder bekommt seine Kennung und seine Daten. */
@Directive()
export abstract class SectionComponent<Data> {
  readonly sectionId = input.required<string>();
  readonly data = input.required<Data>();
}

/** Der Operator hat in kurzer Zeit zu viel gesendet. */
export class TooManyInputsError extends Error {}

/** Was der Operator liest, wenn eine Eingabe nicht gespeichert wurde. */
export const failureText = (error: unknown): string =>
  error instanceof TooManyInputsError
    ? 'Zu viele Eingaben. Bitte kurz warten.'
    : 'Nicht gespeichert. Bitte nochmals versuchen.';

/** Für Syncfusion-Eigenschaften, die ihren Text als HTML einsetzen. */
export const asHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
