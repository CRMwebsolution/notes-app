export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Stroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
  tool: 'pen' | 'eraser' | 'highlighter';
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type ShapeType =
  | 'line'
  | 'circle'
  | 'triangle'
  | 'rectangle'
  | 'polygon'
  | 'angle'
  | 'unknown';

export interface DetectedShape {
  id: string;
  type: ShapeType;
  strokes: string[];
  vertices: Point[];
  center?: Point;
  radius?: number;
  sideLengths: number[];
  angles: number[];
  labels: Record<string, number | string>;
}

export interface MathRecognition {
  rawExpression: string;
  latex: string;
  confidence: number;
  strokeIds: string[];
}

export interface MathSolution {
  expression: string;
  result: string;
  steps: string[];
  variableSolutions?: Record<string, string>;
}

export interface GeometrySolution {
  shape: DetectedShape;
  question: string;
  answer: string;
  steps: string[];
}

export interface AnalysisResult {
  simplifiedStrokeCount: number;
  math?: {
    recognition: MathRecognition;
    solution: MathSolution;
  };
  geometry: GeometrySolution[];
}

export type Tool = 'pen' | 'eraser' | 'highlighter';
export type Mode = 'draw' | 'math' | 'geometry';