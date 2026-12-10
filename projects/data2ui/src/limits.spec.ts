import { equals } from '@bufbuild/protobuf';
import { afterEach, expect, test, vi } from 'vitest';
import { DEFAULT_LIMITS, resolveLimits } from './config';
import { exampleView } from './examples';
import { MessageTooLargeError, frameGuard } from './frames';
import { SectionSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import { PerMinute, latest, shorten } from './limits';
import { type Data2uiSizes, dimensions, permit } from './size';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('PerMinute allows only the given number of events per minute', () => {
  const limit = new PerMinute();
  expect([0, 1_000, 2_000, 59_999].map((now) => limit.take(2, now))).toEqual([true, true, false, false]);
  expect([60_000, 60_001].map((now) => limit.take(2, now))).toEqual([true, false]);
});

test('latest passes on the first value at once and after that only the newest', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  const delivered: number[] = [];
  const gate = latest<number>((value) => delivered.push(value), 2);
  gate.push(1);
  gate.push(2);
  gate.push(3);
  expect(delivered).toEqual([1]);
  vi.advanceTimersByTime(499);
  expect(delivered).toEqual([1]);
  vi.advanceTimersByTime(1);
  expect(delivered).toEqual([1, 3]);
  gate.push(4);
  gate.cancel();
  vi.advanceTimersByTime(5_000);
  expect(delivered).toEqual([1, 3]);
  gate.push(5);
  expect(delivered).toEqual([1, 3, 5]);
});

test('invalid limits are reported and replaced by the default', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const limits = resolveLimits({ entries: -1, redrawsPerSecond: 0, characters: Number.NaN, sections: Infinity });
  expect(limits).toEqual({ ...DEFAULT_LIMITS, sections: Infinity });
  expect(warn).toHaveBeenCalledTimes(3);
});

test('shorten shortens lists and texts and leaves the original unchanged', () => {
  const [facts] = exampleView('facts').sections;
  const short = shorten(SectionSchema, facts, { entries: 1, characters: 3 });
  expect(short.content).toEqual({
    case: 'facts',
    value: {
      $typeName: 'rhein.data2ui.v1.Facts',
      facts: [expect.objectContaining({ label: 'Wor…', value: 'Que…' })],
    },
  });
  expect(facts.content.case === 'facts' && facts.content.value.facts).toHaveLength(2);
});

test('shorten keeps IDs whole, so that equal sections stay equal', () => {
  const [steps] = exampleView('nextSteps').sections;
  const cut = { entries: 200, characters: 1 };
  const short = shorten(SectionSchema, steps, cut);
  expect([short.id, short.$typeName]).toEqual(['nextSteps', 'rhein.data2ui.v1.Section']);
  expect(equals(SectionSchema, short, shorten(SectionSchema, steps, cut))).toBe(true);
});

test('shorten keeps the newest measurements', () => {
  const [section] = exampleView('measurements').sections;
  const short = shorten(SectionSchema, section, { entries: 2, characters: 5_000 }, true);
  const values = (s: typeof section) =>
    s.content.case === 'measurements' ? s.content.value.points.map((p) => p.value) : [];
  expect(values(short)).toEqual(values(section).slice(-2));
});

test('shorten returns the same object if there is nothing to shorten', () => {
  const [section] = exampleView('measurements').sections;
  expect(shorten(SectionSchema, section, { entries: 200, characters: 5_000 })).toBe(section);
});

/** A gRPC-Web message: one flag byte, four bytes for the length, then the content. */
const frame = (length: number) => {
  const bytes = new Uint8Array(5 + length).fill(7);
  bytes[0] = 0;
  new DataView(bytes.buffer).setUint32(1, length);
  return bytes;
};

async function through(bytes: Uint8Array, chunkSize: number, maxBytes: number) {
  const tooLarge = vi.fn();
  const guard = frameGuard(maxBytes, tooLarge);
  const writer = guard.writable.getWriter();
  const written = (async () => {
    for (let at = 0; at < bytes.length; at += chunkSize) await writer.write(bytes.slice(at, at + chunkSize));
    await writer.close();
  })().catch(() => {});
  const read = new Response(guard.readable).arrayBuffer();
  const result = await read.then((buffer) => new Uint8Array(buffer)).catch((error: unknown) => error);
  await written;
  return { result, tooLarge };
}

test('frameGuard lets allowed messages through unchanged, however they are split into chunks', async () => {
  const bytes = new Uint8Array([...frame(10), ...frame(0), ...frame(300)]);
  for (const chunkSize of [1, 3, 7, 1_000]) {
    const { result, tooLarge } = await through(bytes, chunkSize, 300);
    expect(result).toEqual(bytes);
    expect(tooLarge).not.toHaveBeenCalled();
  }
});

test('frameGuard aborts as soon as a message announces more than allowed', async () => {
  const bytes = new Uint8Array([...frame(10), ...frame(301)]);
  const { result, tooLarge } = await through(bytes, 4, 300);
  expect(result).toBeInstanceOf(MessageTooLargeError);
  expect(tooLarge).toHaveBeenCalledOnce();
});

const presets: Data2uiSizes = { small: { width: 320 }, large: { width: 640, height: 700 } };

test.each([
  ['no allowed sizes', { name: 'large', width: 500 }, null, false, null],
  ['locked despite allowed sizes', { name: 'large' }, presets, true, null],
  ['locked despite free size', { width: 500 }, 'free', true, null],
  ['allowed name', { name: 'large', width: 9 }, presets, false, 'large'],
  ['unknown name', { name: 'huge', width: 500 }, presets, false, null],
  ['name from the prototype', { name: 'constructor' }, presets, false, null],
  ['free size', { name: 'large', width: 500, height: 0 }, 'free', false, { width: 500, height: undefined }],
  ['nonsensical numbers', { width: 1e9, height: Number.NaN }, 'free', false, { width: 4_000, height: undefined }],
  ['too small', { width: 5, height: -3 }, 'free', false, { width: 200, height: 200 }],
] as const)('size: %s', (_, request, sizes, locked, expected) => {
  expect(permit(request, sizes as Data2uiSizes | null, locked)).toEqual(expected);
});

test('a name that does not exist fills the element', () => {
  expect(dimensions('large', presets)).toEqual({ width: 640, height: 700 });
  expect(dimensions('gone', presets)).toEqual({});
  expect(dimensions('large', 'free')).toEqual({});
  expect(dimensions({ width: 99_999 }, presets)).toEqual({ width: 4_000, height: undefined });
});
