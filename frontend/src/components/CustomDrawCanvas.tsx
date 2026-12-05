import { useState, type MouseEvent as ReactMouseEvent } from 'react';
import { fromInches } from '../rectangleQuote';

type Props = {
  points: [number, number][];
  metric: boolean;
  snapAngle: boolean;
  onChange: (points: [number, number][]) => void;
  onFinish: (points: [number, number][]) => void;
};

const CANVAS_W = 144; // 12 ft in inches
const CANVAS_H = 96;  // 8 ft in inches

export function CustomDrawCanvas({ points, metric, snapAngle, onChange, onFinish }: Props) {
  const [cursor, setCursor] = useState<[number, number] | null>(null);

  const formatLen = (inches: number) => {
    if (metric) return `${(inches * 0.0254).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`;
    const m = fromInches(inches);
    return `${m.feet} ft ${m.inches} in`;
  };

  const snapPoint = (rawX: number, rawY: number): [number, number] => {
    let x = Math.max(0, Math.min(CANVAS_W, Math.round(rawX)));
    let y = Math.max(0, Math.min(CANVAS_H, Math.round(rawY)));

    if (snapAngle && points.length > 0) {
      const [px, py] = points[points.length - 1];
      const dx = x - px;
      const dy = y - py;
      const dist = Math.hypot(dx, dy);
      if (dist > 0) {
        const angle = Math.atan2(dy, dx);
        const step = Math.PI / 4; // 45 deg increments (0, 45, 90, 135, ...)
        const snappedAngle = Math.round(angle / step) * step;
        x = Math.max(0, Math.min(CANVAS_W, Math.round(px + Math.cos(snappedAngle) * dist)));
        y = Math.max(0, Math.min(CANVAS_H, Math.round(py + Math.sin(snappedAngle) * dist)));
      }
    }
    return [x, y];
  };

  const toCanvasCoords = (event: ReactMouseEvent<SVGSVGElement>): [number, number] => {
    const rect = event.currentTarget.getBoundingClientRect();
    const rawX = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    const rawY = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
    return snapPoint(rawX, rawY);
  };

  const isClosingFirstPoint = (pt: [number, number]) => {
    if (points.length < 3) return false;
    const [fx, fy] = points[0];
    return Math.hypot(pt[0] - fx, pt[1] - fy) <= 4;
  };

  const handleClick = (event: ReactMouseEvent<SVGSVGElement>) => {
    const pt = toCanvasCoords(event);
    if (isClosingFirstPoint(pt)) {
      onFinish(points);
      return;
    }
    const last = points[points.length - 1];
    if (last && last[0] === pt[0] && last[1] === pt[1]) return;
    onChange([...points, pt]);
  };

  const handleMove = (event: ReactMouseEvent<SVGSVGElement>) => {
    setCursor(toCanvasCoords(event));
  };

  const last = points[points.length - 1];
  const previewLen = last && cursor ? Math.hypot(cursor[0] - last[0], cursor[1] - last[1]) : 0;
  const closing = cursor ? isClosingFirstPoint(cursor) : false;

  return (
    <div className="custom-draw-wrap">
      <div className="custom-draw-toolbar">
        <span className="muted">
          {points.length === 0
            ? 'Click on the grid to place your first corner (12 ft × 8 ft canvas).'
            : points.length < 3
              ? `${points.length} point${points.length === 1 ? '' : 's'} placed — add at least ${3 - points.length} more.`
              : 'Click the green start dot (C1) or Finish shape to close the countertop.'}
        </span>
        <div className="custom-draw-buttons">
          <button type="button" className="secondary-button" disabled={points.length === 0} onClick={() => onChange(points.slice(0, -1))}>
            Undo
          </button>
          <button type="button" className="secondary-button" disabled={points.length === 0} onClick={() => onChange([])}>
            Clear
          </button>
          <button type="button" className="button" disabled={points.length < 3} onClick={() => onFinish(points)}>
            Finish shape
          </button>
        </div>
      </div>

      <svg
        className="custom-draw-svg"
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        role="application"
        aria-label="Custom countertop drawing grid. Click to place corners, click first corner to close."
        onMouseMove={handleMove}
        onMouseLeave={() => setCursor(null)}
        onClick={handleClick}
      >
        <defs>
          <pattern id="minor-grid" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M 6 0 L 0 0 0 6" fill="none" stroke="#e5ebe8" strokeWidth="0.25" />
          </pattern>
          <pattern id="major-grid" width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill="url(#minor-grid)" />
            <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#cfd9d3" strokeWidth="0.4" />
          </pattern>
        </defs>
        <rect width={CANVAS_W} height={CANVAS_H} fill="url(#major-grid)" />

        {points.length >= 2 && (
          <polyline
            fill="none"
            stroke="#145b37"
            strokeWidth="0.9"
            points={points.map(([px, py]) => `${px},${py}`).join(' ')}
          />
        )}

        {last && cursor && (
          <>
            <line
              x1={last[0]}
              y1={last[1]}
              x2={closing ? points[0][0] : cursor[0]}
              y2={closing ? points[0][1] : cursor[1]}
              stroke="#145b37"
              strokeWidth="0.7"
              strokeDasharray="2 1.5"
            />
            {previewLen > 0 && (
              <text
                x={(last[0] + (closing ? points[0][0] : cursor[0])) / 2}
                y={(last[1] + (closing ? points[0][1] : cursor[1])) / 2 - 2}
                textAnchor="middle"
                className="custom-draw-readout"
              >
                {formatLen(previewLen)}
              </text>
            )}
          </>
        )}

        {points.map(([px, py], idx) => (
          <g key={idx}>
            <circle
              cx={px}
              cy={py}
              r={idx === 0 && closing ? 2.4 : 1.5}
              fill={idx === 0 ? '#145b37' : '#ffffff'}
              stroke="#145b37"
              strokeWidth="0.6"
            />
            <text x={px + 2} y={py - 1.5} className="custom-draw-label">
              C{idx + 1}
            </text>
          </g>
        ))}

        {cursor && !closing && (
          <circle cx={cursor[0]} cy={cursor[1]} r="1.2" fill="#145b37" fillOpacity="0.45" />
        )}
      </svg>
    </div>
  );
}
