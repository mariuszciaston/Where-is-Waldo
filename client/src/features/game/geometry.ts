import type { Point } from "../../lib/api";

interface Size {
  height: number;
  width: number;
}

export function project(p: Point, rect: DOMRectReadOnly): null | Point {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const x = (p.x - rect.left) / rect.width;
  const y = (p.y - rect.top) / rect.height;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

export type View = ReturnType<typeof fit>;

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function fit(scene: Size, frame: Size) {
  const scale = Math.min(
    frame.width / scene.width,
    frame.height / scene.height,
  );
  const height = scene.height * scale,
    width = scene.width * scale;
  return {
    frame,
    height,
    left: (frame.width - width) / 2,
    scale,
    top: (frame.height - height) / 2,
    width,
  };
}

export function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  return b
    ? {
        center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        distance: distance(a, b),
      }
    : { center: a, distance: 0 };
}

// Frame-relative coordinates. Mapping the old midpoint to the new one
// also handles a single-finger pan when the zoom factor is one.
export function transform(view: View, from: Point, to: Point, factor: number) {
  const { frame, scale } = view;
  if (!scale) return view;
  const zoom = clamp(
    factor,
    Math.min(frame.width / view.width, frame.height / view.height),
    Math.max(4 / scale, 1),
  );
  const height = view.height * zoom,
    width = view.width * zoom;
  return {
    frame,
    height,
    left: offset(to.x - (from.x - view.left) * zoom, frame.width - width),
    scale: scale * zoom,
    top: offset(to.y - (from.y - view.top) * zoom, frame.height - height),
    width,
  };
}
function offset(value: number, space: number) {
  return space >= 0 ? space / 2 : clamp(value, space, 0);
}
