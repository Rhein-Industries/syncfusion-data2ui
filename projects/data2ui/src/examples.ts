// Ein Beispiel je Datentyp, für die Übersicht und die Tests.
import { type MessageInitShape, create } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import {
  type CaseView,
  CaseViewSchema,
  type SectionSchema,
  Tickets_Status as Status,
} from './gen/rhein/data2ui/v1/data2ui_pb';
import type { Kind } from './kinds';

const minutesAgo = (minutes: number) => timestampFromDate(new Date(Date.now() - minutes * 60_000));

type Content = NonNullable<MessageInitShape<typeof SectionSchema>['content']>;

export const EXAMPLES: { [K in Kind]: Extract<Content, { case: K }>['value'] } = {
  briefing: {
    text: 'Die Warteschlange liegt seit 9 Minuten über dem Grenzwert.\n\nDie Zahl der offenen Einträge steigt weiter.',
  },
  nextSteps: {
    steps: [
      { id: 'a', text: 'Warteschlange prüfen', done: true, doneBy: 'Demo-Operator', doneAt: minutesAgo(3) },
      { id: 'b', text: 'Nächsten Schritt festlegen' },
    ],
  },
  measurements: {
    name: 'Offene Einträge',
    unit: 'Einträge',
    limit: 7,
    points: [4, 4, 5, 6, 8, 9].map((value, i) => ({ at: minutesAgo(25 - i * 5), value })),
  },
  facts: {
    facts: [
      { label: 'Warteschlange', value: 'Liste A' },
      { label: 'Status', value: 'In Prüfung' },
    ],
  },
  history: {
    entries: [
      { at: minutesAgo(9), text: 'Grenzwert überschritten' },
      { at: minutesAgo(7), text: 'Prüfung angefordert' },
    ],
  },
  tickets: {
    tickets: [
      {
        number: 'T-2210',
        subject: 'Frühere Prüfung abgeschlossen',
        status: Status.CLOSED,
        openedAt: minutesAgo(60 * 24 * 12),
      },
      { number: 'T-2304', subject: 'Prüfung der Warteschlange', status: Status.OPEN, openedAt: minutesAgo(50) },
    ],
  },
  feedback: {},
};

/** Eine Ansicht nur mit diesem Datentyp. */
export function exampleView(kind: Kind): CaseView {
  const content = { case: kind, value: EXAMPLES[kind] } as Content;
  return create(CaseViewSchema, { caseId: 'BEISPIEL', sections: [{ id: kind, content }] });
}
