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

test('PerMinute lässt nur so viele Vorgänge je Minute zu', () => {
  const limit = new PerMinute();
  expect([0, 1_000, 2_000, 59_999].map((now) => limit.take(2, now))).toEqual([true, true, false, false]);
  expect([60_000, 60_001].map((now) => limit.take(2, now))).toEqual([true, false]);
});

test('latest gibt den ersten Wert sofort weiter und danach nur den neuesten', () => {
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

test('ungültige Grenzen werden gemeldet und durch den Standard ersetzt', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const limits = resolveLimits({ entries: -1, redrawsPerSecond: 0, characters: Number.NaN, sections: Infinity });
  expect(limits).toEqual({ ...DEFAULT_LIMITS, sections: Infinity });
  expect(warn).toHaveBeenCalledTimes(3);
});

test('shorten kürzt Listen und Texte und lässt das Original stehen', () => {
  const [facts] = exampleView('facts').sections;
  const short = shorten(SectionSchema, facts, { entries: 1, characters: 3 });
  expect(short.content).toEqual({
    case: 'facts',
    value: {
      $typeName: 'rhein.data2ui.v1.Facts',
      facts: [expect.objectContaining({ label: 'War…', value: 'Lis…' })],
    },
  });
  expect(facts.content.case === 'facts' && facts.content.value.facts).toHaveLength(2);
});

test('shorten lässt Kennungen ganz, damit gleiche Abschnitte gleich bleiben', () => {
  const [steps] = exampleView('nextSteps').sections;
  const cut = { entries: 200, characters: 1 };
  const short = shorten(SectionSchema, steps, cut);
  expect([short.id, short.$typeName]).toEqual(['nextSteps', 'rhein.data2ui.v1.Section']);
  expect(equals(SectionSchema, short, shorten(SectionSchema, steps, cut))).toBe(true);
});

test('shorten behält bei Messwerten die neuesten', () => {
  const [section] = exampleView('measurements').sections;
  const short = shorten(SectionSchema, section, { entries: 2, characters: 5_000 }, true);
  const values = (s: typeof section) =>
    s.content.case === 'measurements' ? s.content.value.points.map((p) => p.value) : [];
  expect(values(short)).toEqual(values(section).slice(-2));
});

test('shorten gibt dasselbe Objekt zurück, wenn nichts zu kürzen ist', () => {
  const [section] = exampleView('measurements').sections;
  expect(shorten(SectionSchema, section, { entries: 200, characters: 5_000 })).toBe(section);
});

/** Eine gRPC-Web-Nachricht: ein Byte Kennung, vier Bytes Länge, dann der Inhalt. */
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

test('frameGuard lässt erlaubte Nachrichten unverändert durch, wie auch immer sie gestückelt sind', async () => {
  const bytes = new Uint8Array([...frame(10), ...frame(0), ...frame(300)]);
  for (const chunkSize of [1, 3, 7, 1_000]) {
    const { result, tooLarge } = await through(bytes, chunkSize, 300);
    expect(result).toEqual(bytes);
    expect(tooLarge).not.toHaveBeenCalled();
  }
});

test('frameGuard bricht ab, sobald eine Nachricht mehr ankündigt als erlaubt', async () => {
  const bytes = new Uint8Array([...frame(10), ...frame(301)]);
  const { result, tooLarge } = await through(bytes, 4, 300);
  expect(result).toBeInstanceOf(MessageTooLargeError);
  expect(tooLarge).toHaveBeenCalledOnce();
});

const presets: Data2uiSizes = { klein: { width: 320 }, gross: { width: 640, height: 700 } };

test.each([
  ['ohne erlaubte Grössen', { name: 'gross', width: 500 }, null, false, null],
  ['gesperrt trotz erlaubter Grössen', { name: 'gross' }, presets, true, null],
  ['gesperrt trotz freier Grösse', { width: 500 }, 'free', true, null],
  ['erlaubter Name', { name: 'gross', width: 9 }, presets, false, 'gross'],
  ['unbekannter Name', { name: 'riesig', width: 500 }, presets, false, null],
  ['Name aus dem Prototyp', { name: 'constructor' }, presets, false, null],
  ['freie Grösse', { name: 'gross', width: 500, height: 0 }, 'free', false, { width: 500, height: undefined }],
  ['unsinnige Zahlen', { width: 1e9, height: Number.NaN }, 'free', false, { width: 4_000, height: undefined }],
  ['zu klein', { width: 5, height: -3 }, 'free', false, { width: 200, height: 200 }],
] as const)('Grösse: %s', (_, wish, sizes, locked, expected) => {
  expect(permit(wish, sizes as Data2uiSizes | null, locked)).toEqual(expected);
});

test('ein Name, den es nicht gibt, füllt das Element aus', () => {
  expect(dimensions('gross', presets)).toEqual({ width: 640, height: 700 });
  expect(dimensions('weg', presets)).toEqual({});
  expect(dimensions('gross', 'free')).toEqual({});
  expect(dimensions({ width: 99_999 }, presets)).toEqual({ width: 4_000, height: undefined });
});
