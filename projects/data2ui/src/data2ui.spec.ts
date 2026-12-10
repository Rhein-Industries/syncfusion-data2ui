import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { BinaryWriter, WireType } from '@bufbuild/protobuf/wire';
import { describe, expect, test } from 'vitest';
import { CaseViewSchema, SectionSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import { EXAMPLES, exampleView } from './examples';
import { type Kind, TITLES, arrange, keepUnchanged } from './kinds';
import { asHtml } from './section';

const kinds = SectionSchema.oneofs[0].fields.map((field) => field.localName).sort();

test('jeder Datentyp im Proto hat Titel und Beispiel', () => {
  expect(Object.keys(TITLES).sort()).toEqual(kinds);
  expect(Object.keys(EXAMPLES).sort()).toEqual(kinds);
});

describe('arrange', () => {
  test('das Frontend bestimmt die Reihenfolge, nicht das Backend', () => {
    const sections = (['feedback', 'facts', 'briefing'] as Kind[]).flatMap((kind) => exampleView(kind).sections);
    expect(arrange(sections).visible.map(({ id }) => id)).toEqual(['briefing', 'facts', 'feedback']);
  });

  test('das Design kann Abschnitte umordnen und verbergen', () => {
    const sections = (['briefing', 'facts', 'feedback'] as Kind[]).flatMap((kind) => exampleView(kind).sections);
    const { visible, unknown } = arrange(sections, ['facts', 'briefing']);
    expect(visible.map(({ id }) => id)).toEqual(['facts', 'briefing']);
    expect(unknown).toBe(0);
  });

  test('ein Datentyp aus einer neueren Version stört die bekannten nicht', () => {
    const future = new BinaryWriter()
      .tag(1, WireType.LengthDelimited)
      .string('neu')
      .tag(99, WireType.LengthDelimited)
      .string('?')
      .finish();
    const view = fromBinary(CaseViewSchema, toBinary(CaseViewSchema, exampleView('briefing')));
    view.sections.push(fromBinary(SectionSchema, future));
    const { visible, unknown } = arrange(view.sections);
    expect(visible.map(({ id }) => id)).toEqual(['briefing']);
    expect(unknown).toBe(1);
  });
});

test('nur geänderte Abschnitte bekommen ein neues Objekt', () => {
  const before = [...exampleView('feedback').sections, ...exampleView('facts').sections];
  const after = before.map((section) => fromBinary(SectionSchema, toBinary(SectionSchema, section)));
  if (after[1].content.case === 'facts') after[1].content.value.facts[0].value = 'neu';
  const kept = keepUnchanged(before, after);
  expect(kept[0]).toBe(before[0]);
  expect(kept[1]).toBe(after[1]);
});

test('asHtml lässt kein HTML durch', () => {
  expect(asHtml(`<b title="x">'&`)).toBe('&#60;b title=&#34;x&#34;&#62;&#39;&#38;');
});

test('ein Case ohne Auswertung ist leer, aber gültig', () => {
  expect(arrange(create(CaseViewSchema).sections)).toEqual({ visible: [], unknown: 0 });
});
