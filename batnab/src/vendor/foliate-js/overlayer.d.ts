// Types for the part of foliate-js (overlayer.js) the «Ном» reader uses: drawing a marked passage.
export class Overlayer {
  static highlight(rects: unknown, options?: {color?: string}): SVGElement;
  add(key: string, range: Range, draw: (rects: unknown, options?: {color?: string}) => SVGElement, options?: {color?: string}): void;
  remove(key: string): void;
  /** What is drawn at a point of the page: its key and passage. */
  hitTest(at: {x: number; y: number}): [string, Range] | [];
}
