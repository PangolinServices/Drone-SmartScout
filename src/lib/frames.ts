import type { Shot } from './shots';

// Native artwork spans 720 by 360 units. A camera is its left, top and width.
type Camera = [number, number, number];
function view(x: number, y: number, w: number) {
  return [x, y, w, (w * 9) / 16].join(' ');
}
function travel(a: Camera, b: Camera, t: number) {
  return view(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
}
function camera(key: string, n: number, t: number, quiet: boolean, dry: boolean) {
  switch (key) {
    case 'A':
      if (!n) return view(121, 165, 148);
      return n === 1 ? travel([115, 159, 165], [58, 0, 640], t) : view(168, 50, 550);
    case 'B':
      if (!n) return view(10, 48, 150);
      if (quiet) return n === 1 ? view(195, 34, 320) : view(154, 22, 400);
      return n === 1
        ? travel([24, 32, 396], [175, 32, 396], t)
        : travel([120, 24, 480], [40, 0, 640], t);
    case 'C':
      if (!n) return dry ? view(195, 40, 330) : view(351, 96, 184);
      return dry
        ? travel([160, 40, 400], [15, 40, 400], t)
        : travel([105, 0, 510], [105, -330, 510], t);
    case 'D':
      if (!n) return view(191, 274, 45);
      return n === 1 ? travel([190, 270, 55], [117, 136, 302], t) : view(4, 58, 635);
    default:
      return view(0, 0, 640);
  }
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
  const backdrop =
    id === 'C' && index === 2 ? view(144, 28, 426) : camera(id, index, t, quiet, dry);
  const scale = index === 0 ? 5 : index === 1 ? (ground ? (t < 0.45 ? 4 : 1) : 4 - 3 * t) : 1;
  const opacity = index === 2 && ['A', 'B', 'C'].includes(id) ? Math.min(1, (1 - progress) * 8) : 1;
  return { t, backdrop, scale, opacity, progress };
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
