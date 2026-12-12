// One example per data type, for the overview and the tests.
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
    text: 'The review queue has been above its limit for 9 minutes.\n\nThe number of pending items is still rising.',
  },
  nextSteps: {
    steps: [
      { id: 'a', text: 'Review the queue', done: true, doneBy: 'Demo operator', doneAt: minutesAgo(3) },
      { id: 'b', text: 'Confirm the next action' },
    ],
  },
  measurements: {
    name: 'Pending items',
    unit: 'items',
    limit: 27,
    points: [23, 24, 25, 26, 28, 29].map((value, i) => ({ at: minutesAgo(25 - i * 5), value })),
  },
  facts: {
    facts: [
      { label: 'Work queue', value: 'Queue A' },
      { label: 'Status', value: 'In review' },
    ],
  },
  history: {
    entries: [
      { at: minutesAgo(9), text: 'Limit exceeded' },
      { at: minutesAgo(7), text: 'Review requested' },
    ],
  },
  tickets: {
    tickets: [
      {
        number: 'T-2210',
        subject: 'Previous review completed',
        status: Status.CLOSED,
        openedAt: minutesAgo(60 * 24 * 12),
      },
      { number: 'T-2304', subject: 'Queue review requested', status: Status.OPEN, openedAt: minutesAgo(50) },
    ],
  },
  feedback: {},
  control: {
    component: 'Switch',
    label: 'Send reminders',
    editable: true,
    data: { value: { case: 'checked', value: false } },
  },
};

/** A view with only this data type. */
export function exampleView(kind: Kind): CaseView {
  const content = { case: kind, value: EXAMPLES[kind] } as Content;
  return create(CaseViewSchema, { caseId: 'EXAMPLE', sections: [{ id: kind, content }] });
}
