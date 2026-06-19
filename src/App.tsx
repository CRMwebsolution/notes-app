import { useCallback, useState } from 'react';
import { DrawingCanvas } from './components/DrawingCanvas';
import { ResultsPanel } from './components/ResultsPanel';
import { Toolbar } from './components/Toolbar';
import { recognizeShapes, solveGeometry } from './lib/geometry';
import { recognizeMath, solveMath } from './lib/math';
import { beautifyStrokes, simplifyStrokes } from './lib/simplify';
import type { AnalysisResult, Mode, Stroke, Tool } from './types/drawing';
import './App.css';

function App() {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [, setHistory] = useState<Stroke[][]>([]);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#1a1a2e');
  const [lineWidth, setLineWidth] = useState(4);
  const [mode, setMode] = useState<Mode>('draw');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [manualExpression, setManualExpression] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showPanel, setShowPanel] = useState(false);

  const pushHistory = useCallback((current: Stroke[]) => {
    setHistory((h) => [...h.slice(-20), current]);
  }, []);

  const handleStrokesChange = useCallback((next: Stroke[]) => {
    setStrokes((current) => {
      setHistory((h) => [...h.slice(-20), current]);
      return next;
    });
    setResult(null);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setStrokes(prev);
      setResult(null);
      return h.slice(0, -1);
    });
  }, []);

  const handleClear = useCallback(() => {
    pushHistory(strokes);
    setStrokes([]);
    setResult(null);
    setManualExpression('');
  }, [pushHistory, strokes]);

  const handleSimplify = useCallback(() => {
    pushHistory(strokes);
    const simplified = simplifyStrokes(strokes);
    const beautified = beautifyStrokes(simplified);
    setStrokes(beautified);
    setResult(null);
  }, [pushHistory, strokes]);

  const runAnalysis = useCallback(
    (expressionOverride?: string) => {
      setIsAnalyzing(true);

      const simplified = beautifyStrokes(simplifyStrokes(strokes));
      setStrokes(simplified);

      const analysis: AnalysisResult = {
        simplifiedStrokeCount: simplified.length,
        geometry: [],
      };

      const shouldRunMath = mode === 'math' || mode === 'draw';
      const shouldRunGeometry = mode === 'geometry' || mode === 'draw';

      if (shouldRunMath) {
        const recognition = recognizeMath(simplified);
        if (expressionOverride) {
          recognition.rawExpression = expressionOverride;
          recognition.confidence = 1;
        } else if (manualExpression) {
          recognition.rawExpression = manualExpression;
        }
        const solution = solveMath(recognition);
        analysis.math = { recognition, solution };
        setManualExpression(recognition.rawExpression);
      }

      if (shouldRunGeometry) {
        const shapes = recognizeShapes(simplified);
        analysis.geometry = shapes.flatMap((shape) => solveGeometry(shape));
      }

      setResult(analysis);
      setIsAnalyzing(false);
      setShowPanel(true);
    },
    [mode, strokes, manualExpression],
  );

  const handleAnalyze = useCallback(() => runAnalysis(), [runAnalysis]);
  const handleManualSolve = useCallback(() => runAnalysis(manualExpression), [runAnalysis, manualExpression]);

  return (
    <div className="app">
      <Toolbar
        tool={tool}
        color={color}
        lineWidth={lineWidth}
        mode={mode}
        onToolChange={setTool}
        onColorChange={setColor}
        onLineWidthChange={setLineWidth}
        onModeChange={setMode}
        onAnalyze={handleAnalyze}
        onSimplify={handleSimplify}
        onClear={handleClear}
        onUndo={handleUndo}
        isAnalyzing={isAnalyzing}
        showPanel={showPanel}
        onTogglePanel={() => setShowPanel((v) => !v)}
      />

      <main className="workspace">
        <div className="canvas-wrapper">
          <DrawingCanvas
            strokes={strokes}
            onStrokesChange={handleStrokesChange}
            tool={tool}
            color={color}
            lineWidth={lineWidth}
          />
        </div>
        {showPanel && (
          <ResultsPanel
            mode={mode}
            result={result}
            manualExpression={manualExpression}
            onManualExpressionChange={setManualExpression}
            onManualSolve={handleManualSolve}
            onClose={() => setShowPanel(false)}
          />
        )}
      </main>
    </div>
  );
}

export default App;