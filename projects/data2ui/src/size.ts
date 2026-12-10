/** Width and height in pixels. A missing one fills the surrounding element in that direction. */
export interface Dimensions {
  width?: number;
  height?: number;
}

/** The name of an allowed size, or a free size. */
export type Data2uiSize = string | Dimensions;

/** Which sizes Data2UI may take: named sizes, or any size with `'free'`. */
export type Data2uiSizes = Readonly<Record<string, Dimensions>> | 'free';

/** A size that the assistant or the operator asks for. */
export type SizeRequest = Dimensions & { name?: string };

const MIN = 200;
const MAX = 4_000;
const pixels = (value: number | undefined) =>
  value && Number.isFinite(value) ? Math.min(Math.max(Math.round(value), MIN), MAX) : undefined;

export const known = (sizes: Data2uiSizes | null | undefined, name: string): boolean =>
  !!sizes && sizes !== 'free' && Object.hasOwn(sizes, name);

/**
 * The only place where Data2UI gets a new size. The request comes from the assistant or the operator,
 * but the web app always decides what is allowed. `null` means: rejected.
 */
export function permit(request: SizeRequest, sizes: Data2uiSizes | null, locked: boolean): Data2uiSize | null {
  if (locked || !sizes) return null;
  if (sizes !== 'free') return request.name && known(sizes, request.name) ? request.name : null;
  const [width, height] = [pixels(request.width), pixels(request.height)];
  return width || height ? { width, height } : null;
}

/** The dimensions of a size. For an unknown name, the panel fills the surrounding element. */
export function dimensions(size: Data2uiSize | null, sizes: Data2uiSizes | null | undefined): Dimensions {
  const box =
    typeof size === 'string' ? (known(sizes, size) ? (sizes as Record<string, Dimensions>)[size] : null) : size;
  return { width: pixels(box?.width), height: pixels(box?.height) };
}

export function sameSize(a: Data2uiSize | null, b: Data2uiSize | null): boolean {
  if (typeof a === 'string' || typeof b === 'string' || !a || !b) return a === b;
  return a.width === b.width && a.height === b.height;
}
