/** Breite und Höhe in Pixeln. Was fehlt, füllt das umgebende Element aus. */
export interface Dimensions {
  width?: number;
  height?: number;
}

/** Der Name einer erlaubten Grösse oder eine freie Grösse. */
export type Data2uiSize = string | Dimensions;

/** Welche Grössen Data2UI annehmen darf: feste mit Namen, oder jede. */
export type Data2uiSizes = Readonly<Record<string, Dimensions>> | 'free';

/** Ein Wunsch des Assistenten oder des Operators. */
export type Wish = Dimensions & { name?: string };

const MIN = 200;
const MAX = 4_000;
const pixels = (value: number | undefined) =>
  value && Number.isFinite(value) ? Math.min(Math.max(Math.round(value), MIN), MAX) : undefined;

export const known = (sizes: Data2uiSizes | null | undefined, name: string): boolean =>
  !!sizes && sizes !== 'free' && Object.hasOwn(sizes, name);

/**
 * Die einzige Stelle, an der Data2UI zu einer neuen Grösse kommt. Der Wunsch stammt vom Assistenten
 * oder vom Operator, die Erlaubnis immer von der Web-App. `null` heisst: abgelehnt.
 */
export function permit(wish: Wish, sizes: Data2uiSizes | null, locked: boolean): Data2uiSize | null {
  if (locked || !sizes) return null;
  if (sizes !== 'free') return wish.name && known(sizes, wish.name) ? wish.name : null;
  const [width, height] = [pixels(wish.width), pixels(wish.height)];
  return width || height ? { width, height } : null;
}

/** Die Fläche zu einer Grösse. Ein Name, den es nicht gibt, füllt das umgebende Element aus. */
export function dimensions(size: Data2uiSize | null, sizes: Data2uiSizes | null | undefined): Dimensions {
  const box =
    typeof size === 'string' ? (known(sizes, size) ? (sizes as Record<string, Dimensions>)[size] : null) : size;
  return { width: pixels(box?.width), height: pixels(box?.height) };
}

export function sameSize(a: Data2uiSize | null, b: Data2uiSize | null): boolean {
  if (typeof a === 'string' || typeof b === 'string' || !a || !b) return a === b;
  return a.width === b.width && a.height === b.height;
}
