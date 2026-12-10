import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { BinaryWriter, WireType } from '@bufbuild/protobuf/wire';
import { describe, expect, test } from 'vitest';
import { CaseViewSchema, SectionSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import { EXAMPLES, exampleView } from './examples';
import { KINDS, type Kind, arrange, keepUnchanged } from './kinds';
import { asHtml } from './section';
import { ENGLISH, GERMAN } from './texts';

const kinds = SectionSchema.oneofs[0].fields.map((field) => field.localName).sort();

test('every data type in the proto has a position, a title in both languages and an example', () => {
  expect([...KINDS].sort()).toEqual(kinds);
  expect(Object.keys(ENGLISH.titles).sort()).toEqual(kinds);
  expect(Object.keys(GERMAN.titles).sort()).toEqual(kinds);
  expect(Object.keys(EXAMPLES).sort()).toEqual(kinds);
});

describe('arrange', () => {
  test('the frontend decides the order, not the backend', () => {
    const sections = (['feedback', 'facts', 'briefing'] as Kind[]).flatMap((kind) => exampleView(kind).sections);
    expect(arrange(sections).visible.map(({ id }) => id)).toEqual(['briefing', 'facts', 'feedback']);
  });

  test('the design can reorder and hide sections', () => {
    const sections = (['briefing', 'facts', 'feedback'] as Kind[]).flatMap((kind) => exampleView(kind).sections);
    const { visible, unknown } = arrange(sections, ['facts', 'briefing']);
    expect(visible.map(({ id }) => id)).toEqual(['facts', 'briefing']);
    expect(unknown).toBe(0);
  });

  test('a data type from a newer version does not disturb the known ones', () => {
    const future = new BinaryWriter()
      .tag(1, WireType.LengthDelimited)
      .string('new')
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

test('only changed sections get a new object', () => {
  const before = [...exampleView('feedback').sections, ...exampleView('facts').sections];
  const after = before.map((section) => fromBinary(SectionSchema, toBinary(SectionSchema, section)));
  if (after[1].content.case === 'facts') after[1].content.value.facts[0].value = 'new';
  const kept = keepUnchanged(before, after);
  expect(kept[0]).toBe(before[0]);
  expect(kept[1]).toBe(after[1]);
});

test('asHtml lets no HTML through', () => {
  expect(asHtml(`<b title="x">'&`)).toBe('&#60;b title=&#34;x&#34;&#62;&#39;&#38;');
});

test('a case without an assessment is empty but valid', () => {
  expect(arrange(create(CaseViewSchema).sections)).toEqual({ visible: [], unknown: 0 });
});
