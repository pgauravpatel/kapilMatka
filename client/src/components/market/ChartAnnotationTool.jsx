import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import './ChartAnnotationTool.css';

export const ANNOTATION_COLORS = [
  { name: 'Coral Red', value: '#ff6b6b' },
  { name: 'Amber', value: '#ffb020' },
  { name: 'Emerald', value: '#00a878' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Purple', value: '#8b5cf6' },
  { name: 'Pink', value: '#f472b6' },
  { name: 'Gray', value: '#94a3b8' },
  { name: 'Orange', value: '#fb923c' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Lime', value: '#84cc16' },
  { name: 'Periwinkle', value: '#6366f1' },
  { name: 'Fuchsia', value: '#e879f9' },
];

export const ANNOTATION_SHAPES = [
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'heart', label: 'Heart' },
];

function ShapeGlyph({ shape, color = 'currentColor', filled = false, size }) {
  const fill = filled ? color : 'none';
  const fillOpacity = filled ? 0.2 : undefined;
  const strokeWidth = filled ? 2.6 : 2;
  const props = {
    viewBox: '0 0 40 40',
    'aria-hidden': 'true',
    ...(filled ? { preserveAspectRatio: 'none' } : {}),
    ...(size ? { width: size, height: size } : {}),
  };

  switch (shape) {
    case 'square':
      return (
        <svg {...props}>
          <rect
            x="4"
            y="4"
            width="32"
            height="32"
            rx="4"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    case 'triangle':
      return (
        <svg {...props}>
          <polygon
            points="20,4 36,34 4,34"
            strokeLinejoin="round"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    case 'star':
      return (
        <svg {...props}>
          <polygon
            points="20,3 25.1,13.4 36.6,15.1 28.3,23.2 30.3,34.7 20,29.3 9.7,34.7 11.7,23.2 3.4,15.1 14.9,13.4"
            strokeLinejoin="round"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    case 'diamond':
      return (
        <svg {...props}>
          <polygon
            points="20,3 37,20 20,37 3,20"
            strokeLinejoin="round"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    case 'heart':
      return (
        <svg {...props}>
          <path
            d="M20 35C20 35 4.5 25.6 4.5 14.4C4.5 9.4 8.3 5.5 13 5.5C15.9 5.5 18.5 7 20 9.4C21.5 7 24.1 5.5 27 5.5C31.7 5.5 35.5 9.4 35.5 14.4C35.5 25.6 20 35 20 35Z"
            strokeLinejoin="round"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    case 'circle':
    default:
      return (
        <svg {...props}>
          <circle
            cx="20"
            cy="20"
            r="16"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
  }
}

export function CellShapeOverlay({ marking }) {
  if (!marking) return null;
  return (
    <span className="chart-cell-marking" aria-hidden="true">
      <ShapeGlyph shape={marking.shape} color={marking.color} filled />
    </span>
  );
}

export function ChartConnectionOverlay({
  stageRef,
  connections,
  markings = {},
  mode,
  layoutVersion,
  onEraseConnection,
}) {
  const [geometry, setGeometry] = useState({ width: 0, height: 0, segments: [], shapes: [] });

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const width = stage.scrollWidth;
    const height = stage.scrollHeight;
    const stageRect = stage.getBoundingClientRect();
    const cellCenters = new Map();
    const cells = stage.querySelectorAll('[data-cell-anchor]');
    cells.forEach((cell) => {
      const id = cell.getAttribute('data-cell-id');
      if (!id) return;
      let rect = cell.getBoundingClientRect();
      if (cell.dataset.cellGroup === 'result') {
        const lastPart = cell.nextElementSibling?.nextElementSibling;
        if (lastPart) {
          const lastRect = lastPart.getBoundingClientRect();
          rect = { left: rect.left, top: rect.top, right: lastRect.right, bottom: lastRect.bottom, width: lastRect.right - rect.left, height: Math.max(rect.height, lastRect.height) };
        }
      }
      cellCenters.set(id, {
        x: rect.left - stageRect.left + rect.width / 2,
        y: rect.top - stageRect.top + rect.height / 2,
        width: rect.width,
        height: rect.height,
      });
    });

    const segments = [];
    const shapes = [];
    for (const [id, marking] of Object.entries(markings)) {
      const cell = cellCenters.get(id);
      if (cell) shapes.push({ ...cell, ...marking, id });
    }
    for (const connection of connections) {
      const start = cellCenters.get(connection.from);
      const end = cellCenters.get(connection.to);
      if (!start || !end) continue;
      segments.push({
        id: connection.id,
        color: connection.color,
        style: connection.style,
        x1: start.x,
        y1: start.y,
        x2: end.x,
        y2: end.y,
      });
    }

    setGeometry({ width, height, segments, shapes });
  }, [stageRef, connections, markings]);

  useLayoutEffect(() => {
    measure();
  }, [measure, layoutVersion]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;

    let frameId = null;
    const scheduleMeasure = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        frameId = null;
        measure();
      });
    };

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(scheduleMeasure)
      : null;
    if (resizeObserver) {
      resizeObserver.observe(stage);
      const table = stage.querySelector('table');
      if (table) resizeObserver.observe(table);
    }

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('orientationchange', scheduleMeasure);
    const scrollParent = stage.parentElement;
    scrollParent?.addEventListener('scroll', scheduleMeasure, { passive: true });
    document.fonts?.ready?.then(scheduleMeasure).catch(() => {});

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('orientationchange', scheduleMeasure);
      scrollParent?.removeEventListener('scroll', scheduleMeasure);
    };
  }, [stageRef, measure, layoutVersion]);

  if (!geometry.segments.length && !geometry.shapes.length) return null;

  const isEraser = mode === 'eraser';

  return (
    <svg
      className={`chart-connection-overlay${isEraser ? ' is-eraser' : ''}`}
      width={geometry.width || undefined}
      height={geometry.height || undefined}
      viewBox={geometry.width && geometry.height ? `0 0 ${geometry.width} ${geometry.height}` : undefined}
      aria-hidden={!isEraser}
    >
      {geometry.shapes.map((shape) => {
        const x = shape.x - shape.width * 0.475;
        const y = shape.y - shape.height * 0.475;
        const width = shape.width * 0.95;
        const height = shape.height * 0.95;
        const common = { fill: shape.color, fillOpacity: 0.2, stroke: shape.color, strokeWidth: 3, strokeLinejoin: 'round' };
        return <g key={shape.id} transform={`translate(${x} ${y}) scale(${width / 100} ${height / 100})`} {...common} pointerEvents="none">
          {shape.shape === 'circle' && <circle cx="50" cy="50" r="47" />}
          {shape.shape === 'square' && <rect x="3" y="3" width="94" height="94" rx="5" />}
          {shape.shape === 'triangle' && <polygon points="50,3 97,97 3,97" />}
          {shape.shape === 'diamond' && <polygon points="50,3 97,50 50,97 3,50" />}
          {shape.shape === 'star' && <polygon points="50,3 62,37 98,38 70,60 80,96 50,75 20,96 30,60 2,38 38,37" />}
          {shape.shape === 'heart' && <path d="M50 96C45 91 3 63 3 32C3 4 38 -5 50 20C62 -5 97 4 97 32C97 63 55 91 50 96Z" />}
        </g>;
      })}
      {geometry.segments.map((seg) => (
        <g key={seg.id}>
          <line
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke={seg.color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={seg.style === 'dashed' ? '7 5' : undefined}
            className="chart-connection-line"
          />
          {isEraser && (
            <line
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke="transparent"
              strokeWidth="18"
              strokeLinecap="round"
              className="chart-connection-hit"
              role="button"
              tabIndex={0}
              aria-label="Remove connection line"
              onClick={(event) => {
                event.stopPropagation();
                onEraseConnection(seg.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onEraseConnection(seg.id);
                }
              }}
            />
          )}
        </g>
      ))}
    </svg>
  );
}

function PaletteButtonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0 0 20c1.4 0 2.5-1.1 2.5-2.5 0-.6-.2-1.2-.6-1.6-.4-.4-.6-.9-.6-1.4 0-1.1.9-2 2-2H18c2.2 0 4-1.8 4-4 0-4.7-4.5-8.5-10-8.5zm-4.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-3.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4.5.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 3.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" />
    </svg>
  );
}

function PaintModeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0 0 20c1.4 0 2.5-1.1 2.5-2.5 0-.6-.2-1.2-.6-1.6-.4-.4-.6-.9-.6-1.4 0-1.1.9-2 2-2H18c2.2 0 4-1.8 4-4 0-4.7-4.5-8.5-10-8.5zm-4.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-3.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4.5.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 3.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" />
    </svg>
  );
}

function ConnectModeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <path d="M8.1 15.9 15.9 8.1" />
    </svg>
  );
}

function EraserModeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
      <path d="M22 21H7" />
      <path d="m5 11 9 9" />
    </svg>
  );
}

function UndoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 14 4 9l5-5" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export default function ChartAnnotationToolbar({
  isOpen,
  mode,
  selectedColor,
  selectedShape,
  lineStyle,
  pendingStartId,
  canUndo,
  canClear,
  onToggleOpen,
  onClosePopup,
  onSelectMode,
  onSelectColor,
  onSelectShape,
  onSelectLineStyle,
  onUndo,
  onClearAll,
  onCancelStatus,
}) {
  const displayMode = mode || 'paint';

  const statusText = mode === 'connect'
    ? (!selectedColor || !lineStyle
      ? `Choose ${!selectedColor && !lineStyle ? 'a color and line style' : !selectedColor ? 'a color' : 'a line style'} to connect cells`
      : pendingStartId ? 'Select destination cell' : 'Select first cell, then second cell to draw a line')
    : mode === 'paint' && !isOpen
      ? 'Paint mode active — tap any cell to mark'
      : mode === 'eraser' && !isOpen
        ? 'Eraser active — tap a marking or line to remove'
        : null;

  return (
    <>
      {statusText && (
        <div className="chart-tool-status" role="status" aria-live="polite">
          <span className="chart-tool-status-icon" aria-hidden="true">i</span>
          <span className="chart-tool-status-text">{statusText}</span>
                <button
            type="button"
            className="chart-tool-status-close"
            aria-label={pendingStartId ? 'Cancel selected start cell' : 'Exit drawing mode'}
            onClick={onCancelStatus}
          >
            ×
          </button>
        </div>
      )}

      <div className="chart-tool-fab-wrap">
        {isOpen && (
          <section className="chart-tool-popup" aria-label="Chart drawing and annotation toolbar">
            <div className="chart-tool-popup-head">
                <button
                type="button"
                className="chart-tool-close-btn"
                aria-label="Close drawing toolbar"
                onClick={onClosePopup}
              >
                ×
              </button>
            </div>

            <div className="chart-tool-modes" role="tablist" aria-label="Annotation mode">
                <button
                type="button"
                role="tab"
                aria-selected={displayMode === 'paint'}
                className={`chart-tool-mode-btn${displayMode === 'paint' ? ' is-active' : ''}`}
                onClick={() => onSelectMode('paint')}
              >
                <PaintModeIcon />
                <span>Paint</span>
              </button>
                <button
                type="button"
                role="tab"
                aria-selected={displayMode === 'connect'}
                className={`chart-tool-mode-btn${displayMode === 'connect' ? ' is-active' : ''}`}
                onClick={() => onSelectMode('connect')}
              >
                <ConnectModeIcon />
                <span>Connect</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={displayMode === 'eraser'}
                className={`chart-tool-mode-btn${displayMode === 'eraser' ? ' is-active' : ''}`}
                onClick={() => onSelectMode('eraser')}
              >
                <EraserModeIcon />
                <span>Eraser</span>
              </button>
            </div>

            {displayMode !== 'eraser' && (
              <div className="chart-tool-section">
                <h3 className="chart-tool-label">Choose Color</h3>
                <div className="chart-tool-colors" role="group" aria-label="Choose color">
                  {ANNOTATION_COLORS.map((swatch) => {
                    const active = selectedColor === swatch.value;
                    return (
                      <button
                        key={swatch.value}
                        type="button"
                        className={`chart-tool-swatch${active ? ' is-selected' : ''}`}
                        style={{ backgroundColor: swatch.value }}
                        aria-label={swatch.name}
                        aria-pressed={active}
                        title={swatch.name}
                        onClick={() => onSelectColor(swatch.value)}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {displayMode === 'paint' && (
              <div className="chart-tool-section">
                <h3 className="chart-tool-label">Choose Shape</h3>
                <div className="chart-tool-shapes" role="group" aria-label="Choose shape">
                  {ANNOTATION_SHAPES.map((shape) => {
                    const active = selectedShape === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        className={`chart-tool-shape-btn${active ? ' is-selected' : ''}`}
                        aria-pressed={active}
                        onClick={() => onSelectShape(shape.id)}
                      >
                        <ShapeGlyph shape={shape.id} color="#1e293b" size={22} />
                        <span>{shape.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {displayMode === 'connect' && (
              <div className="chart-tool-section">
                <h3 className="chart-tool-label">Line Style</h3>
                <div className="chart-tool-line-styles" role="group" aria-label="Line style">
                  <button
                    type="button"
                    className={`chart-tool-line-btn${lineStyle === 'solid' ? ' is-selected' : ''}`}
                    aria-pressed={lineStyle === 'solid'}
                    onClick={() => onSelectLineStyle('solid')}
                  >
                    <svg viewBox="0 0 40 8" width="34" height="8" aria-hidden="true">
                      <line x1="2" y1="4" x2="38" y2="4" stroke={selectedColor} strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    <span>Solid</span>
                  </button>
                  <button
                    type="button"
                    className={`chart-tool-line-btn${lineStyle === 'dashed' ? ' is-selected' : ''}`}
                    aria-pressed={lineStyle === 'dashed'}
                    onClick={() => onSelectLineStyle('dashed')}
                  >
                    <svg viewBox="0 0 40 8" width="34" height="8" aria-hidden="true">
                      <line x1="2" y1="4" x2="38" y2="4" stroke={selectedColor} strokeWidth="3" strokeLinecap="round" strokeDasharray="7 5" />
                    </svg>
                    <span>Dashed</span>
                  </button>
                </div>
                <p className="chart-tool-hint">
                  Tap a starting cell, then a destination cell to draw a straight line.
                </p>
              </div>
            )}

            {displayMode === 'eraser' && (
              <div className="chart-tool-section">
                <p className="chart-tool-eraser-note">
                  Tap any marked cell or connecting line on the chart to remove it.
                </p>
              </div>
            )}

            <div className="chart-tool-footer">
              <button
                type="button"
                className="chart-tool-action-btn"
                disabled={!canUndo}
                onClick={onUndo}
              >
                <UndoIcon />
                <span>Undo</span>
              </button>
              <button
                type="button"
                className="chart-tool-action-btn is-danger"
                disabled={!canClear}
                onClick={onClearAll}
              >
                <TrashIcon />
                <span>Clear All</span>
              </button>
            </div>
          </section>
        )}

        <button
          type="button"
          className={`chart-tool-fab${isOpen ? ' is-open' : ''}`}
          aria-label={isOpen ? 'Close drawing tools' : 'Open drawing tools'}
          aria-expanded={isOpen}
          title="Chart Drawing Tools"
          onClick={onToggleOpen}
        >
          <PaletteButtonIcon />
        </button>
      </div>

    </>
  );
}
