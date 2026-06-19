import type { AnalysisResult, Mode } from '../types/drawing';

interface ResultsPanelProps {
  mode: Mode;
  result: AnalysisResult | null;
  manualExpression: string;
  onManualExpressionChange: (value: string) => void;
  onManualSolve: () => void;
  onClose: () => void;
}

export function ResultsPanel({
  mode,
  result,
  manualExpression,
  onManualExpressionChange,
  onManualSolve,
  onClose,
}: ResultsPanelProps) {
  return (
    <aside className="results-panel">
      <div className="panel-header">
        <h2>Analysis</h2>
        <button type="button" className="btn panel-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {mode === 'math' && (
        <section className="result-section">
          <h3>Math Input</h3>
          <p className="hint">
            Draw an equation, then tap Analyze. You can also type or correct below.
          </p>
          <input
            type="text"
            className="expression-input"
            placeholder="e.g. 2*x + 4 = 10"
            value={manualExpression}
            onChange={(e) => onManualExpressionChange(e.target.value)}
          />
          <button type="button" className="btn btn-primary full-width" onClick={onManualSolve}>
            Solve
          </button>
        </section>
      )}

      {mode === 'geometry' && (
        <section className="result-section">
          <h3>Geometry</h3>
          <p className="hint">
            Draw shapes with clear sides — triangles, circles, rectangles. Analyze to measure and
            solve.
          </p>
        </section>
      )}

      {mode === 'draw' && (
        <section className="result-section">
          <h3>Notes</h3>
          <p className="hint">
            Draw freely. Use Simplify to clean up strokes, then Analyze for math or geometry
            detection.
          </p>
        </section>
      )}

      {!result && (
        <div className="empty-state">
          <span className="empty-icon">📝</span>
          <p>Draw something, then tap Analyze</p>
        </div>
      )}

      {result && (
        <>
          <section className="result-section">
            <h3>Simplification</h3>
            <p className="result-value">
              {result.simplifiedStrokeCount} strokes after cleanup
            </p>
          </section>

          {result.math && (
            <section className="result-section">
              <h3>Math Recognition</h3>
              <p className="result-meta">
                Confidence: {Math.round(result.math.recognition.confidence * 100)}%
              </p>
              <code className="result-code">{result.math.recognition.rawExpression || '—'}</code>
              {result.math.recognition.latex && (
                <p className="latex-preview">{result.math.recognition.latex}</p>
              )}

              <h3>Solution</h3>
              <p className="result-answer">{result.math.solution.result}</p>
              <ol className="steps-list">
                {result.math.solution.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>
          )}

          {result.geometry.length > 0 && (
            <section className="result-section">
              <h3>Geometry ({result.geometry.length} results)</h3>
              {result.geometry.map((g, i) => (
                <div key={i} className="geometry-card">
                  <span className="shape-badge">{g.shape.type}</span>
                  <p className="geo-question">{g.question}</p>
                  <p className="result-answer">{g.answer}</p>
                  <ol className="steps-list compact">
                    {g.steps.map((step, j) => (
                      <li key={j}>{step}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </section>
          )}

          {result.geometry.length === 0 && !result.math && (
            <section className="result-section">
              <p className="hint">
                No math or geometry detected. Switch to Math or Geometry mode and draw more
                distinctly.
              </p>
            </section>
          )}
        </>
      )}
    </aside>
  );
}