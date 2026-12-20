import type { Shot } from './shots';

// Saved plans may carry older crops. Keep their shot clocks and regenerate
// only the display frame if its artwork revision differs from this build.
export const artVersion = 2;

// Coordinates belong to the illustration, not a physical location.
type Camera = [number, number, number];
function view(x: number, y: number, w: number) {
  return [x, y, w, (w * 9) / 16].join(' ');
}
function travel(a: Camera, b: Camera, t: number) {
  return view(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}
function camera(key: string, n: number, t: number, quiet: boolean, dry: boolean) {
  switch (key) {
    case 'K':
      return n === 0 ? view(98, 68, 208)
        : n === 1 ? travel([98, 68, 208], [172, 116, 416], t) : view(317, 90, 399);
    case 'P':
      return n === 0 ? view(89, 310, 80)
        : n === 1 ? travel([89, 310, 80], [20, 202, 272], t) : view(59, 43, 208);
    case 'A':
      if (!n) return view(83, 148, 153);
      return n === 1 ? travel([81, 146, 158], [52, 0, 640], t) : view(195, 40, 510);
    case 'B':
      if (!n) return view(91, 83, 152);
      if (quiet) return n === 1 ? view(210, 12, 366) : view(189, 19, 402);
      return n === 1
        ? travel([102, 14, 380], [203, 14, 380], t)
        : travel([121, 13, 506], [40, 0, 640], t);
    case 'C':
      if (n === 2) return view(125, 6, 505);
      if (!n) return dry ? view(196, 34, 234) : view(332, 456, 225);
      return dry
        ? travel([192, 30, 249], [223, 15, 464], t)
        : travel([326, 452, 237], [125, 6, 505], t);
    case 'D':
      if (!n) return view(151, 139, 66);
      return n === 1 ? travel([147, 136, 73], [56, 10, 413], t) : view(16, 8, 602);
    default:
      return view(0, 0, 640);
  }
}

export function posterAt(id: string, quiet: boolean, dry: boolean, ground: boolean) {
  const shot = id === 'D' ? 2 : 1;
  const frame = frameAt(id, shot, 1, quiet, dry, ground);
  const backdrop =
    id === 'K' ? view(67, 4, 608) : id === 'P' ? view(20, 202, 272)
    : id === 'A' ? view(23, 58, 516)
    : id === 'C' ? (dry ? view(154, 12, 537) : view(94, 306, 532))
    : id === 'D' ? view(48, 32, 492) : frame.backdrop;
  return { ...frame, backdrop };
}

export function frameAt(
  id: string,
  index: number,
  progress: number,
  quiet: boolean,
  dry: boolean,
  ground: boolean,
) {
  const f = Math.min(1, progress * 1.2);
  const t = f * f * (3 - 2 * f);
  const backdrop = camera(id, index, t, quiet, dry);
  const scale = index === 0 ? 5 : index === 1 ? (ground ? (t < 0.45 ? 4 : 1) : 4 - 3 * t) : 1;
  const opacity = index === 2 && ['A', 'B', 'C'].includes(id) ? Math.min(1, (1 - progress) * 8) : 1;
  return { t, backdrop, scale, opacity, progress, artVersion };
}

export const fps = 24;
export type Clip = ReturnType<typeof frameAt>[];

// Each prepared frame stores the SVG camera and layer transforms, never image bytes.
export function prepareClips(
  id: string,
  shots: Shot[],
  quiet: boolean,
  dry: boolean,
  ground: boolean,
  assisted: boolean,
): Clip[] {
  return shots
    .filter((s) => s.sampleStart != null)
    .map((shot, index) => {
      const length = (shot.sampleEnd! - shot.sampleStart!) * fps;
      return Array.from({ length }, (_, i) =>
        frameAt(id, index, i / (length - 1), quiet, dry, ground || (assisted && !shot.mode)),
      );
    });
}
