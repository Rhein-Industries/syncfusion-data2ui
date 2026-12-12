import { Directive, type Type, input } from '@angular/core';
import type { MessageInitShape } from '@bufbuild/protobuf';
import type { Control, ControlData, ControlDataSchema } from './gen/rhein/data2ui/v1/data2ui_pb';

type ControlValues = { [V in Exclude<ControlData['value'], { case: undefined }> as V['case']]: V['value'] };
export type ControlKind = keyof ControlValues;
export type ControlEdit = Exclude<
  NonNullable<MessageInitShape<typeof ControlDataSchema>['value']>,
  { case: undefined }
>;

/** The host owns the name, local loader and accepted data type. Only editable renderers can submit. */
export interface ControlRenderer {
  readonly name: string;
  readonly kind: ControlKind;
  readonly editable: boolean;
  /** Save each completed edit immediately. Omit or set to false to require Send. */
  readonly autoSave?: boolean;
  readonly load: () => Promise<Type<Pick<ControlComponent, 'control' | 'variant' | 'disabled' | 'edit'>>>;
}

export type ControlRegistry = Readonly<Record<string, ControlRenderer>>;

/** A group shares one lazy chunk. Apps may register individual entries or rename them. */
export function controlGroup<K extends string>(
  kinds: Record<K, ControlKind>,
  load: ControlRenderer['load'],
  editing: boolean | { autoSave: true | readonly NoInfer<K>[] } = false,
): Readonly<Record<K, ControlRenderer>> {
  const automatic = typeof editing === 'object' ? editing.autoSave : [];
  const entries = (Object.keys(kinds) as K[]).map((name) => [
    name,
    {
      name,
      kind: kinds[name],
      load,
      editable: editing !== false,
      autoSave: automatic === true || automatic.includes(name),
    },
  ]);
  return Object.fromEntries(entries);
}

/** Base for host-provided and packaged renderers. The variant always comes from the local registration. */
@Directive()
export abstract class ControlComponent {
  readonly control = input.required<Control>();
  readonly variant = input.required<string>();
  readonly disabled = input.required<boolean>();
  /** Pass null for an incomplete edit. The panel handles submission, rate limits and errors. */
  readonly edit = input.required<(value: ControlEdit | null) => void>();

  read<K extends ControlKind>(kind: K): ControlValues[K] {
    const data = this.control().data?.value;
    if (data?.case !== kind) throw new Error('Unexpected control data');
    return data.value as ControlValues[K];
  }
}
