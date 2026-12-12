import { Directive, input } from '@angular/core';
import type { Section } from './gen/rhein/data2ui/v1/data2ui_pb';

/** Name of a data type: its field in `Section` in the contract, written in camel case. */
export type Kind = NonNullable<Section['content']['case']>;

/** The data of a data type. */
export type DataOf<K extends Kind> = Extract<Section['content'], { case: K }>['value'];

/** The base of all sections: each one gets its ID and its data. */
@Directive()
export abstract class SectionComponent<Data> {
  readonly sectionId = input.required<string>();
  readonly data = input.required<Data>();
}
