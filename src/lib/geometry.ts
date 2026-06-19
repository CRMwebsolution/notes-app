import type {
  BoundingBox,
  DetectedShape,
  GeometrySolution,
  Point,
  ShapeType,
  Stroke,
} from '../types/drawing';

const DEG = 180 / Math.PI;

export function getBoundingBox(points: Point[]): BoundingBox {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

export function getStrokeBox(stroke: Stroke): BoundingBox {
  return getBoundingBox(stroke.points);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isClosedStroke(points: Point[], threshold = 20): boolean {
  if (points.length < 4) return false;
  return distance(points[0], points[points.length - 1]) < threshold;
}

function straightness(points: Point[]): number {
  if (points.length < 2) return 1;
  const start = points[0];
  const end = points[points.length - 1];
  const lineLen = distance(start, end);
  if (lineLen < 1) return 1;

  let maxDev = 0;
  for (const p of points) {
    const num = Math.abs(
      (end.y - start.y) * p.x - (end.x - start.x) * p.y + end.x * start.y - end.y * start.x,
    );
    const dev = num / lineLen;
    maxDev = Math.max(maxDev, dev);
  }
  return Math.max(0, 1 - maxDev / 15);
}

function fitCircle(points: Point[]): { center: Point; radius: number; error: number } | null {
  if (points.length < 8) return null;

  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  const center = { x: cx, y: cy };
  const radii = points.map((p) => distance(p, center));
  const radius = radii.reduce((s, r) => s + r, 0) / radii.length;
  const error =
    radii.reduce((s, r) => s + Math.abs(r - radius), 0) / radii.length / Math.max(radius, 1);

  return { center, radius, error };
}

function findCorners(points: Point[]): Point[] {
  if (points.length < 3) return [...points];

  const corners: Point[] = [points[0]];
  const minCornerDist = 25;

  for (let i = 2; i < points.length - 2; i++) {
    const prev = points[i - 2];
    const curr = points[i];
    const next = points[i + 2];
    const v1 = { x: curr.x - prev.x, y: curr.y - prev.y };
    const v2 = { x: next.x - curr.x, y: next.y - curr.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const m1 = Math.hypot(v1.x, v1.y);
    const m2 = Math.hypot(v2.x, v2.y);
    if (m1 < 1 || m2 < 1) continue;
    const angle = Math.acos(Math.max(-1, Math.min(1, dot / (m1 * m2))));
    if (angle > 0.35) {
      const last = corners[corners.length - 1];
      if (distance(last, curr) > minCornerDist) corners.push(curr);
    }
  }

  const last = points[points.length - 1];
  if (distance(corners[corners.length - 1], last) > minCornerDist) corners.push(last);
  return corners;
}

function angleAtVertex(a: Point, b: Point, c: Point): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m1 = Math.hypot(v1.x, v1.y);
  const m2 = Math.hypot(v2.x, v2.y);
  if (m1 < 1 || m2 < 1) return 0;
  return Math.acos(Math.max(-1, Math.min(1, dot / (m1 * m2)))) * DEG;
}

function clusterEndpoints(strokes: Stroke[], threshold = 30): Point[] {
  const endpoints: Point[] = [];
  for (const s of strokes) {
    if (s.points.length < 2) continue;
    endpoints.push(s.points[0], s.points[s.points.length - 1]);
  }

  const clusters: Point[][] = [];
  for (const ep of endpoints) {
    let found = false;
    for (const cluster of clusters) {
      if (distance(cluster[0], ep) < threshold) {
        cluster.push(ep);
        found = true;
        break;
      }
    }
    if (!found) clusters.push([ep]);
  }

  return clusters.map((c) => {
    const x = c.reduce((s, p) => s + p.x, 0) / c.length;
    const y = c.reduce((s, p) => s + p.y, 0) / c.length;
    return { x, y };
  });
}

function classifyPolygon(vertices: Point[]): ShapeType {
  const n = vertices.length;
  if (n === 3) return 'triangle';
  if (n === 4) {
    const angles = vertices.map((_, i) => {
      const prev = vertices[(i - 1 + n) % n];
      const curr = vertices[i];
      const next = vertices[(i + 1) % n];
      return angleAtVertex(prev, curr, next);
    });
    const rightAngles = angles.filter((a) => Math.abs(a - 90) < 15).length;
    return rightAngles >= 2 ? 'rectangle' : 'polygon';
  }
  return n > 2 ? 'polygon' : 'unknown';
}

export function recognizeShapes(strokes: Stroke[]): DetectedShape[] {
  const shapes: DetectedShape[] = [];
  const used = new Set<string>();

  for (const stroke of strokes) {
    if (used.has(stroke.id) || stroke.points.length < 3) continue;

    const closed = isClosedStroke(stroke.points);
    const circleFit = fitCircle(stroke.points);

    if (closed && circleFit && circleFit.error < 0.15) {
      shapes.push({
        id: `shape-${stroke.id}`,
        type: 'circle',
        strokes: [stroke.id],
        vertices: [],
        center: circleFit.center,
        radius: circleFit.radius,
        sideLengths: [],
        angles: [],
        labels: {},
      });
      used.add(stroke.id);
      continue;
    }

    if (straightness(stroke.points) > 0.85) {
      const corners = [stroke.points[0], stroke.points[stroke.points.length - 1]];
      shapes.push({
        id: `shape-${stroke.id}`,
        type: 'line',
        strokes: [stroke.id],
        vertices: corners,
        sideLengths: [distance(corners[0], corners[1])],
        angles: [],
        labels: {},
      });
      used.add(stroke.id);
    } else if (closed) {
      const corners = findCorners(stroke.points);
      if (corners.length >= 3) {
        const type = classifyPolygon(corners);
        const sideLengths: number[] = [];
        const angles: number[] = [];
        for (let i = 0; i < corners.length; i++) {
          const a = corners[i];
          const b = corners[(i + 1) % corners.length];
          sideLengths.push(distance(a, b));
          angles.push(
            angleAtVertex(
              corners[(i - 1 + corners.length) % corners.length],
              a,
              b,
            ),
          );
        }
        shapes.push({
          id: `shape-${stroke.id}`,
          type,
          strokes: [stroke.id],
          vertices: corners,
          sideLengths,
          angles,
          labels: {},
        });
        used.add(stroke.id);
      }
    }
  }

  const lineStrokes = shapes.filter((s) => s.type === 'line');
  if (lineStrokes.length >= 3) {
    const lineStrokeObjs = strokes.filter((s) => lineStrokes.some((l) => l.strokes.includes(s.id)));
    const vertices = clusterEndpoints(lineStrokeObjs);
    if (vertices.length === 3) {
      const sideLengths = [
        distance(vertices[0], vertices[1]),
        distance(vertices[1], vertices[2]),
        distance(vertices[2], vertices[0]),
      ];
      const angles = vertices.map((_, i) =>
        angleAtVertex(
          vertices[(i - 1 + 3) % 3],
          vertices[i],
          vertices[(i + 1) % 3],
        ),
      );
      shapes.push({
        id: `shape-triangle-${Date.now()}`,
        type: 'triangle',
        strokes: lineStrokeObjs.map((s) => s.id),
        vertices,
        sideLengths,
        angles,
        labels: {},
      });
    }
  }

  return shapes;
}

function round(n: number, digits = 2): string {
  return Number(n.toFixed(digits)).toString();
}

export function solveGeometry(shape: DetectedShape): GeometrySolution[] {
  const solutions: GeometrySolution[] = [];

  if (shape.type === 'triangle' && shape.sideLengths.length === 3) {
    const [a, b, c] = shape.sideLengths;
    const sides = { a, b, c };
    const known = Object.entries(sides).filter(([, v]) => v > 0);

    if (known.length === 2) {
      const missing = Object.entries(sides).find(([, v]) => v <= 0);
      if (missing) {
        const [key] = missing;
        const vals = known.map(([, v]) => v);
        const isRight = shape.angles.some((ang) => Math.abs(ang - 90) < 10);

        if (isRight && key === 'c') {
          const [sa, sb] = vals.sort((x, y) => x - y);
          const result = Math.hypot(sa, sb);
          solutions.push({
            shape,
            question: `Find missing side ${key}`,
            answer: `${key} = ${round(result)}`,
            steps: [
              `Right triangle detected (90° angle)`,
              `Pythagorean theorem: ${key}² = a² + b²`,
              `${key} = √(${round(sa)}² + ${round(sb)}²) = ${round(result)}`,
            ],
          });
        }
      }
    }

    const perimeter = a + b + c;
    solutions.push({
      shape,
      question: 'Triangle perimeter',
      answer: `P = ${round(perimeter)}`,
      steps: [
        `Side a = ${round(a)}, b = ${round(b)}, c = ${round(c)}`,
        `P = a + b + c = ${round(perimeter)}`,
      ],
    });

    const s = perimeter / 2;
    const area = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
    solutions.push({
      shape,
      question: 'Triangle area',
      answer: `A = ${round(area)}`,
      steps: [`Semi-perimeter s = ${round(s)}`, `Heron's formula: A = ${round(area)}`],
    });

    shape.angles.forEach((ang, i) => {
      solutions.push({
        shape,
        question: `Angle at vertex ${i + 1}`,
        answer: `${round(ang, 1)}°`,
        steps: [`Computed from vertex coordinates`],
      });
    });
  }

  if (shape.type === 'circle' && shape.radius) {
    const r = shape.radius;
    const area = Math.PI * r * r;
    const circ = 2 * Math.PI * r;
    solutions.push({
      shape,
      question: 'Circle area',
      answer: `A = ${round(area)}`,
      steps: [`Radius r = ${round(r)}`, `A = πr² = ${round(area)}`],
    });
    solutions.push({
      shape,
      question: 'Circle circumference',
      answer: `C = ${round(circ)}`,
      steps: [`Radius r = ${round(r)}`, `C = 2πr = ${round(circ)}`],
    });
  }

  if (shape.type === 'rectangle' && shape.sideLengths.length >= 2) {
    const w = shape.sideLengths[0];
    const h = shape.sideLengths[1] ?? shape.sideLengths[0];
    solutions.push({
      shape,
      question: 'Rectangle area',
      answer: `A = ${round(w * h)}`,
      steps: [`Width = ${round(w)}, Height = ${round(h)}`, `A = w × h = ${round(w * h)}`],
    });
  }

  return solutions;
}