import { equals } from '@bufbuild/protobuf';
import { type Section, SectionSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import { ENGLISH } from './texts';

/** Name of a data type: its field in `Section` in the contract, written in camel case. */
export type Kind = NonNullable<Section['content']['case']>;

/** The data of a data type. */
export type DataOf<K extends Kind> = Extract<Section['content'], { case: K }>['value'];

/**
 * The order on screen. It belongs to the layout and therefore to the frontend, not to the data.
 * `provideData2ui` can change it.
 */
export const KINDS = Object.keys(ENGLISH.titles) as Kind[];

/** Data types whose entries are ordered by time. When they are shortened, the newest entries stay. */
export const CHRONOLOGICAL: readonly Kind[] = ['measurements', 'history'];

/** The visible sections in the given order, and the number of unknown ones. */
export function arrange(sections: Section[], order: readonly Kind[] = KINDS): { visible: Section[]; unknown: number } {
  const position = ({ content }: Section) => order.indexOf(content.case!);
  return {
    visible: sections.filter((section) => position(section) >= 0).sort((a, b) => position(a) - position(b)),
    // If this frontend does not know the data type, `case` is undefined.
    unknown: sections.filter(({ content }) => content.case === undefined).length,
  };
}

/**
 * Every change brings the whole state. What has stayed the same keeps its object. This way nobody
 * loses a half-typed comment because a new measurement came in.
 */
export function keepUnchanged(previous: Section[], next: Section[]): Section[] {
  return next.map(
    (section) => previous.find((old) => old.id === section.id && equals(SectionSchema, old, section)) ?? section,
  );
}
