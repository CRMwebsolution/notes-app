import type { Mode, Tool } from '../types/drawing';
import { TapButton } from './TapButton';

interface ToolbarProps {
  tool: Tool;
  color: string;
  lineWidth: number;
  mode: Mode;
  onToolChange: (tool: Tool) => void;
  onColorChange: (color: string) => void;
  onLineWidthChange: (width: number) => void;
  onModeChange: (mode: Mode) => void;
  onAnalyze: () => void;
  onSimplify: () => void;
  onClear: () => void;
  onUndo: () => void;
  isAnalyzing: boolean;
  showPanel: boolean;
  onTogglePanel: () => void;
}

const COLORS = ['#1a1a2e', '#e94560', '#0f3460', '#16a34a', '#9333ea', '#ea580c'];
const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: 'pen', label: 'Pen', icon: '✏️' },
  { id: 'highlighter', label: 'Highlight', icon: '🖍️' },
  { id: 'eraser', label: 'Eraser', icon: '🧹' },
];

const MODES: { id: Mode; label: string }[] = [
  { id: 'draw', label: 'Notes' },
  { id: 'math', label: 'Math' },
  { id: 'geometry', label: 'Geometry' },
];

export function Toolbar({
  tool,
  color,
  lineWidth,
  mode,
  onToolChange,
  onColorChange,
  onLineWidthChange,
  onModeChange,
  onAnalyze,
  onSimplify,
  onClear,
  onUndo,
  isAnalyzing,
  showPanel,
  onTogglePanel,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <span className="brand-icon">✦</span>
        <div>
          <h1>Scribe</h1>
          <p>Smart handwritten notes</p>
        </div>
      </div>

      <div className="toolbar-section">
        <span className="toolbar-label">Mode</span>
        <div className="btn-group">
          {MODES.map((m) => (
            <TapButton
              key={m.id}
              className={`btn ${mode === m.id ? 'active' : ''}`}
              onTap={() => onModeChange(m.id)}
            >
              {m.label}
            </TapButton>
          ))}
        </div>
      </div>

      <div className="toolbar-section">
        <span className="toolbar-label">Tools</span>
        <div className="btn-group">
          {TOOLS.map((t) => (
            <TapButton
              key={t.id}
              className={`btn icon-btn ${tool === t.id ? 'active' : ''}`}
              onTap={() => onToolChange(t.id)}
              title={t.label}
            >
              {t.icon}
            </TapButton>
          ))}
        </div>
      </div>

      <div className="toolbar-section">
        <span className="toolbar-label">Color</span>
        <div className="color-picker">
          {COLORS.map((c) => (
            <TapButton
              key={c}
              className={`color-swatch ${color === c ? 'selected' : ''}`}
              style={{ background: c }}
              onTap={() => onColorChange(c)}
              aria-label={`Color ${c}`}
            >
              <span className="sr-only">{c}</span>
            </TapButton>
          ))}
        </div>
      </div>

      <div className="toolbar-section">
        <span className="toolbar-label">Size</span>
        <input
          type="range"
          min={1}
          max={12}
          value={lineWidth}
          onChange={(e) => onLineWidthChange(Number(e.target.value))}
          className="size-slider"
        />
      </div>

      <div className="toolbar-actions">
        <TapButton className="btn panel-toggle" onTap={onTogglePanel}>
          {showPanel ? 'Hide' : 'Results'}
        </TapButton>
        <TapButton className="btn" onTap={onUndo}>
          Undo
        </TapButton>
        <TapButton className="btn" onTap={onSimplify}>
          Simplify
        </TapButton>
        <TapButton
          className="btn btn-primary"
          onTap={onAnalyze}
          disabled={isAnalyzing}
        >
          {isAnalyzing ? 'Analyzing…' : 'Analyze'}
        </TapButton>
        <TapButton className="btn btn-danger" onTap={onClear}>
          Clear
        </TapButton>
      </div>
    </header>
  );
}