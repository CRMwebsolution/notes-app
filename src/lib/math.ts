import { ComputeEngine } from '@cortex-js/compute-engine';
import { evaluate, simplify } from 'mathjs';
import type { BoundingBox, MathRecognition, MathSolution, Point, Stroke } from '../types/drawing';
import { getBoundingBox, getStrokeBox } from './geometry';

const ce = new ComputeEngine();

function isClosed(points: Point[]): boolean {
  if (points.length < 4) return false;
  const a = points[0];
  const b = points[points.length - 1];
  return Math.hypot(a.x - b.x, a.y - b.y) < 18;
}

function strokeAspect(box: BoundingBox): number {
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  return w / Math.max(h, 1);
}

function hasCrossingLines(points: Point[]): boolean {
  if (points.length < 4) return false;
  const mid = Math.floor(points.length / 2);
  const dx1 = points[mid].x - points[0].x;
  const dy1 = points[mid].y - points[0].y;
  const dx2 = points[points.length - 1].x - points[mid].x;
  const dy2 = points[points.length - 1].y - points[mid].y;
  const cross = Math.abs(dx1 * dy2 - dy1 * dx2);
  return cross > 500;
}

function isHorizontalLine(points: Point[]): boolean {
  if (points.length < 2) return false;
  const box = getBoundingBox(points);
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  return w > h * 2.5 && w > 15;
}

function isVerticalLine(points: Point[]): boolean {
  if (points.length < 2) return false;
  const box = getBoundingBox(points);
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  return h > w * 2 && h > 15;
}

function classifySymbol(stroke: Stroke): { symbol: string; confidence: number } {
  const { points } = stroke;
  const box = getStrokeBox(stroke);
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;

  if (isHorizontalLine(points) && w > 20 && h < 8) {
    return { symbol: '=', confidence: 0.7 };
  }

  if (hasCrossingLines(points)) {
    return { symbol: '+', confidence: 0.65 };
  }

  if (isVerticalLine(points) && h > 20 && w < 10) {
    return { symbol: '1', confidence: 0.55 };
  }

  if (isClosed(points) && w > 8 && h > 8) {
    const aspect = strokeAspect(box);
    if (aspect > 0.6 && aspect < 1.6) return { symbol: '0', confidence: 0.5 };
  }

  if (isHorizontalLine(points) && h < 12) {
    return { symbol: '-', confidence: 0.55 };
  }

  const aspect = strokeAspect(box);
  if (aspect < 0.5 && h > 15) return { symbol: '1', confidence: 0.4 };
  if (aspect > 2 && w > 20) return { symbol: '-', confidence: 0.4 };

  if (w < 20 && h < 25) {
    const centerY = (box.minY + box.maxY) / 2;
    const top = points.filter((p) => p.y < centerY).length;
    const bottom = points.filter((p) => p.y >= centerY).length;
    if (top > 0 && bottom > 0) {
      if (points[0].x < points[points.length - 1].x) return { symbol: '2', confidence: 0.35 };
      return { symbol: '3', confidence: 0.35 };
    }
  }

  return { symbol: '?', confidence: 0.1 };
}

function clusterStrokesByRow(strokes: Stroke[]): Stroke[][] {
  if (strokes.length === 0) return [];

  const sorted = [...strokes].sort(
    (a, b) => getStrokeBox(a).minY - getStrokeBox(b).minY,
  );

  const rows: Stroke[][] = [];
  let currentRow: Stroke[] = [sorted[0]];
  let rowY = (getStrokeBox(sorted[0]).minY + getStrokeBox(sorted[0]).maxY) / 2;

  for (let i = 1; i < sorted.length; i++) {
    const box = getStrokeBox(sorted[i]);
    const y = (box.minY + box.maxY) / 2;
    const refH = getStrokeBox(sorted[i - 1]).maxY - getStrokeBox(sorted[i - 1]).minY;

    if (Math.abs(y - rowY) < Math.max(refH, 30)) {
      currentRow.push(sorted[i]);
    } else {
      rows.push(currentRow.sort((a, b) => getStrokeBox(a).minX - getStrokeBox(b).minX));
      currentRow = [sorted[i]];
      rowY = y;
    }
  }
  rows.push(currentRow.sort((a, b) => getStrokeBox(a).minX - getStrokeBox(b).minX));
  return rows;
}

export function recognizeMath(strokes: Stroke[]): MathRecognition {
  const mathStrokes = strokes.filter((s) => s.tool === 'pen' && s.points.length >= 2);
  const rows = clusterStrokesByRow(mathStrokes);

  const symbols: string[] = [];
  const ids: string[] = [];
  let totalConf = 0;

  for (const row of rows) {
    for (const stroke of row) {
      const { symbol, confidence } = classifySymbol(stroke);
      if (symbol !== '?') {
        symbols.push(symbol);
        ids.push(stroke.id);
        totalConf += confidence;
      }
    }
  }

  const raw = symbols.join('').replace(/=/g, ' = ').replace(/\+/g, ' + ').replace(/-/g, ' - ');
  const confidence = symbols.length ? totalConf / symbols.length : 0;

  return {
    rawExpression: raw.trim(),
    latex: toLatex(raw),
    confidence,
    strokeIds: ids,
  };
}

function toLatex(expr: string): string {
  return expr
    .replace(/\*/g, ' \\cdot ')
    .replace(/\//g, ' \\div ')
    .replace(/sqrt\(([^)]+)\)/g, '\\sqrt{$1}')
    .replace(/\^(\d+)/g, '^{$1}');
}

function normalizeExpression(expr: string): string {
  return expr
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[^0-9a-zA-Z+\-*/().=^ ]/g, '');
}

export function solveMath(recognition: MathRecognition): MathSolution {
  const expr = normalizeExpression(recognition.rawExpression);
  const steps: string[] = [`Recognized: ${recognition.rawExpression || '(empty)'}`];

  if (!expr) {
    return { expression: '', result: 'Draw an equation to solve', steps };
  }

  if (expr.includes('=')) {
    const [left, right] = expr.split('=');
    steps.push(`Equation: ${left} = ${right}`);

    try {
      const unknowns = [...new Set(expr.match(/[a-zA-Z]/g) ?? [])];
      if (unknowns.length === 1) {
        const variable = unknowns[0];
        const eq = ce.parse(`${left} = ${right}`);
        const sol = eq.solve(variable);
        const formatted =
          !sol || sol.length === 0
            ? 'No solution'
            : sol.map((s) => s.latex).join(', ');

        steps.push(`Solve for ${variable}`);
        return {
          expression: expr,
          result: `${variable} = ${formatted}`,
          steps: [...steps, `Symbolic solution: ${variable} = ${formatted}`],
          variableSolutions: { [variable]: formatted },
        };
      }

      const leftVal = evaluate(left);
      const rightVal = evaluate(right);
      const valid = Math.abs(Number(leftVal) - Number(rightVal)) < 1e-6;
      return {
        expression: expr,
        result: valid ? 'Equation is true ✓' : `Mismatch: ${leftVal} ≠ ${rightVal}`,
        steps: [...steps, `Left: ${leftVal}, Right: ${rightVal}`],
      };
    } catch {
      return {
        expression: expr,
        result: 'Could not solve equation — try writing more clearly',
        steps: [...steps, 'Parsing failed for symbolic solver'],
      };
    }
  }

  try {
    const simplified = simplify(expr).toString();
    const result = evaluate(expr);
    steps.push(`Simplified: ${simplified}`);
    return {
      expression: expr,
      result: String(result),
      steps: [...steps, `Evaluated: ${result}`],
    };
  } catch {
    return {
      expression: expr,
      result: 'Could not evaluate expression',
      steps: [...steps, 'Evaluation failed'],
    };
  }
}