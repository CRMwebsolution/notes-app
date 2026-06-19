import getStroke from 'perfect-freehand';
import type { Point, Stroke } from '../types/drawing';

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const mag = Math.hypot(dx, dy);
  if (mag < 1e-6) return Math.hypot(point.x - lineStart.x, point.y - lineStart.y);

  const u =
    ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / (mag * mag);
  const proj = {
    x: lineStart.x + u * dx,
    y: lineStart.y + u * dy,
  };
  return Math.hypot(point.x - proj.x, point.y - proj.y);
}

export function ramerDouglasPeucker(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const dist = perpendicularDistance(points[i], points[0], points[end]);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = ramerDouglasPeucker(points.slice(0, index + 1), epsilon);
    const right = ramerDouglasPeucker(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [points[0], points[end]];
}

export function beautifyStroke(stroke: Stroke, size = 8): Point[] {
  const input = stroke.points.map((p) => [p.x, p.y, p.pressure ?? 0.5] as [number, number, number]);
  const outline = getStroke(input, {
    size: stroke.width || size,
    thinning: 0.6,
    smoothing: 0.65,
    streamline: 0.5,
    simulatePressure: stroke.points.every((p) => p.pressure === undefined),
  });
  return outline.map(([x, y]) => ({ x, y }));
}

export function simplifyStroke(stroke: Stroke, epsilon = 2): Stroke {
  const simplified = ramerDouglasPeucker(stroke.points, epsilon);
  return { ...stroke, points: simplified.length >= 2 ? simplified : stroke.points };
}

export function simplifyStrokes(strokes: Stroke[], epsilon = 2): Stroke[] {
  return strokes.map((s) => simplifyStroke(s, epsilon));
}

export function beautifyStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.map((stroke) => {
    const points = beautifyStroke(stroke);
    return { ...stroke, points, width: stroke.width };
  });
}