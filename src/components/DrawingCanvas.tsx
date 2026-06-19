import { useCallback, useEffect, useRef, useState } from 'react';
import type { Point, Stroke, Tool } from '../types/drawing';

interface DrawingCanvasProps {
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
  tool: Tool;
  color: string;
  lineWidth: number;
  readOnly?: boolean;
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const { points } = stroke;
  if (points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.45 : 1;

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const step = 40;
  ctx.save();
  ctx.strokeStyle = 'rgba(128, 128, 128, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function DrawingCanvas({
  strokes,
  onStrokesChange,
  tool,
  color,
  lineWidth,
  readOnly = false,
}: DrawingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef(strokes);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const drawingRef = useRef(false);
  const activeTouchIdRef = useRef<number | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const lineWidthRef = useRef(lineWidth);
  const onStrokesChangeRef = useRef(onStrokesChange);

  const [showHint, setShowHint] = useState(true);
  const [touchStatus, setTouchStatus] = useState('Ready');

  strokesRef.current = strokes;
  toolRef.current = tool;
  colorRef.current = color;
  lineWidthRef.current = lineWidth;
  onStrokesChangeRef.current = onStrokesChange;

  const getPoint = useCallback((clientX: number, clientY: number): Point => {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
      pressure: 0.5,
    };
  }, []);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = sizeRef.current;
    ctx.clearRect(0, 0, width, height);
    drawGrid(ctx, width, height);

    for (const stroke of strokesRef.current) {
      drawStroke(ctx, stroke);
    }
    if (currentStrokeRef.current) {
      drawStroke(ctx, currentStrokeRef.current);
    }
  }, []);

  const resizeCanvas = useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));

    sizeRef.current = { width, height, dpr };

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    paint();
    setTouchStatus(`Canvas ${width}×${height} — touch to draw`);
  }, [paint]);

  useEffect(() => {
    resizeCanvas();
    const observer = new ResizeObserver(resizeCanvas);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', resizeCanvas);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('orientationchange', resizeCanvas);
    };
  }, [resizeCanvas]);

  useEffect(() => {
    paint();
  }, [strokes, paint]);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || readOnly) return;

    const beginStroke = (point: Point) => {
      drawingRef.current = true;
      setShowHint(false);
      setTouchStatus(`Drawing at ${Math.round(point.x)}, ${Math.round(point.y)}`);

      const currentTool = toolRef.current;
      const currentColor = colorRef.current;
      const currentWidth = lineWidthRef.current;

      if (currentTool === 'eraser') {
        const threshold = 24;
        const filtered = strokesRef.current.filter((stroke) =>
          !stroke.points.some(
            (p) => Math.hypot(p.x - point.x, p.y - point.y) < threshold,
          ),
        );
        onStrokesChangeRef.current(filtered);
        return;
      }

      currentStrokeRef.current = {
        id: crypto.randomUUID(),
        points: [point],
        color: currentTool === 'highlighter' ? `${currentColor}88` : currentColor,
        width: currentTool === 'highlighter' ? currentWidth * 3 : currentWidth,
        tool: currentTool,
      };
      paint();
    };

    const extendStroke = (point: Point) => {
      if (!drawingRef.current) return;

      const currentTool = toolRef.current;

      if (currentTool === 'eraser') {
        const threshold = 24;
        const filtered = strokesRef.current.filter((stroke) =>
          !stroke.points.some(
            (p) => Math.hypot(p.x - point.x, p.y - point.y) < threshold,
          ),
        );
        if (filtered.length !== strokesRef.current.length) {
          onStrokesChangeRef.current(filtered);
        }
        return;
      }

      const current = currentStrokeRef.current;
      if (!current) return;

      const last = current.points[current.points.length - 1];
      if (last && Math.hypot(last.x - point.x, last.y - point.y) < 2) return;

      currentStrokeRef.current = { ...current, points: [...current.points, point] };
      paint();
      setTouchStatus(`Drawing at ${Math.round(point.x)}, ${Math.round(point.y)}`);
    };

    const endStroke = () => {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      activeTouchIdRef.current = null;

      const finished = currentStrokeRef.current;
      currentStrokeRef.current = null;

      if (finished && finished.points.length >= 1) {
        onStrokesChangeRef.current([...strokesRef.current, finished]);
        setTouchStatus(`Saved stroke (${finished.points.length} points)`);
      } else {
        paint();
        setTouchStatus('Ready');
      }
    };

    const findTouch = (e: TouchEvent) => {
      const id = activeTouchIdRef.current;
      if (id === null) return e.changedTouches[0] ?? e.touches[0];
      return [...e.changedTouches, ...e.touches].find((t) => t.identifier === id);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!drawingRef.current) return;
      const touch = [...e.touches].find((t) => t.identifier === activeTouchIdRef.current);
      if (!touch) return;
      e.preventDefault();
      extendStroke(getPoint(touch.clientX, touch.clientY));
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      activeTouchIdRef.current = touch.identifier;
      beginStroke(getPoint(touch.clientX, touch.clientY));
      window.addEventListener('touchmove', onTouchMove, { passive: false });
    };

    const onTouchEnd = (e: TouchEvent) => {
      window.removeEventListener('touchmove', onTouchMove);
      if (!drawingRef.current) return;
      const touch = findTouch(e);
      if (touch) {
        extendStroke(getPoint(touch.clientX, touch.clientY));
      }
      endStroke();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      beginStroke(getPoint(e.clientX, e.clientY));

      const onMouseMove = (ev: MouseEvent) => {
        extendStroke(getPoint(ev.clientX, ev.clientY));
      };
      const onMouseUp = () => {
        endStroke();
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    layer.addEventListener('touchstart', onTouchStart, { passive: true });
    layer.addEventListener('touchend', onTouchEnd, { passive: true });
    layer.addEventListener('touchcancel', onTouchEnd, { passive: true });
    layer.addEventListener('mousedown', onMouseDown);

    return () => {
      window.removeEventListener('touchmove', onTouchMove);
      layer.removeEventListener('touchstart', onTouchStart);
      layer.removeEventListener('touchend', onTouchEnd);
      layer.removeEventListener('touchcancel', onTouchEnd);
      layer.removeEventListener('mousedown', onMouseDown);
    };
  }, [getPoint, paint, readOnly]);

  return (
    <div ref={containerRef} className="canvas-container">
      <canvas ref={canvasRef} className="drawing-canvas" />
      <div ref={layerRef} className="touch-layer" aria-label="Drawing surface" />
      {showHint && strokes.length === 0 && (
        <div className="draw-hint" aria-hidden="true">
          <span>Touch here to draw</span>
        </div>
      )}
      <div className="touch-status" aria-live="polite">
        {touchStatus}
      </div>
    </div>
  );
}