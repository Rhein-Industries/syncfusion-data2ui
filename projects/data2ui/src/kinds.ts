import { equals } from '@bufbuild/protobuf';
import { type Section, SectionSchema } from './gen/rhein/data2ui/v1/data2ui_pb';

/** Name eines Datentyps, wie er im Proto steht. */
export type Kind = NonNullable<Section['content']['case']>;

/** Daten eines Datentyps. */
export type DataOf<K extends Kind> = Extract<Section['content'], { case: K }>['value'];

/**
 * Titel je Datentyp. Die Reihenfolge hier ist die Reihenfolge auf dem Bildschirm: Sie gehört zum
 * Layout und damit ins Frontend, nicht in die Daten. `provideData2ui` kann beides ändern.
 */
export const TITLES: Record<Kind, string> = {
  briefing: 'Briefing',
  nextSteps: 'Next Steps',
  measurements: 'Messwerte',
  facts: 'Angaben',
  history: 'Verlauf',
  tickets: 'Tickets',
  feedback: 'War das hilfreich?',
};

/** Typen, deren Einträge nach Zeit geordnet sind. Beim Kürzen bleiben die neuesten. */
export const CHRONOLOGICAL: readonly Kind[] = ['measurements', 'history'];

/** Sichtbare Abschnitte in der gewünschten Reihenfolge, dazu die Anzahl der unbekannten. */
export function arrange(
  sections: Section[],
  order: readonly Kind[] = Object.keys(TITLES) as Kind[],
): { visible: Section[]; unknown: number } {
  const position = ({ content }: Section) => order.indexOf(content.case!);
  return {
    visible: sections.filter((section) => position(section) >= 0).sort((a, b) => position(a) - position(b)),
    // Kennt dieses Frontend den Typ nicht, ist `case` undefined.
    unknown: sections.filter(({ content }) => content.case === undefined).length,
  };
}

/**
 * Jede Änderung bringt den ganzen Stand. Was gleich geblieben ist, behält sein Objekt: So verliert
 * niemand einen halb getippten Kommentar, nur weil ein neuer Messwert kam.
 */
export function keepUnchanged(previous: Section[], next: Section[]): Section[] {
  return next.map(
    (section) => previous.find((old) => old.id === section.id && equals(SectionSchema, old, section)) ?? section,
  );
}
