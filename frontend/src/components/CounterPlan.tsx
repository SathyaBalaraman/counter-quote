import { useId, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { counterEdges, counterGeometry, fromInches, outsideCorners, shapeError, sinkError, toInches, type CounterDimensions, type SinkDesign } from '../rectangleQuote';

type DimensionField = 'length' | 'depth' | 'leftReturn' | 'rightReturn' | 'leftLegWidth' | 'rightLegWidth';

type Props = {
  geometry: ReturnType<typeof counterGeometry>;
  dimensions: CounterDimensions;
  metric: boolean;
  edgeMask: number;
  backsplashMask?: number;
  cornerMask: number;
  cornerRadius?: number;
  sink: SinkDesign | null;
  disabled: boolean;
  onEdge: (index: number) => void;
  onCorner: (index: number) => void;
  onDimensionChange?: (field: DimensionField, inches: number) => void;
  onCornerRadiusChange?: (inches: number) => void;
  onSinkChange?: (next: { width?: number; depth?: number; offset?: number; offsetY?: number }) => void;
  onCustomVertexChange?: (index: number, point: [number, number]) => void;
};

function buildCounterPath(points: [number, number][], cornerMask: number, radiusInches: number, ox: number, oy: number, scale: number) {
  if (points.length === 0) return '';
  const n = points.length;
  const rPx = Math.max(0, radiusInches * scale);
  const parts: string[] = [];

  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];
    const cx = ox + curr[0] * scale;
    const cy = oy + curr[1] * scale;

    if (rPx > 0 && (cornerMask & (1 << i))) {
      const dx1 = prev[0] - curr[0];
      const dy1 = prev[1] - curr[1];
      const len1 = Math.hypot(dx1, dy1) * scale;
      const dx2 = next[0] - curr[0];
      const dy2 = next[1] - curr[1];
      const len2 = Math.hypot(dx2, dy2) * scale;
      const r = Math.min(rPx, len1 / 2, len2 / 2);
      const p1x = cx + (dx1 * scale / len1) * r;
      const p1y = cy + (dy1 * scale / len1) * r;
      const p2x = cx + (dx2 * scale / len2) * r;
      const p2y = cy + (dy2 * scale / len2) * r;
      parts.push(i === 0 ? `M ${p1x} ${p1y}` : `L ${p1x} ${p1y}`);
      parts.push(`Q ${cx} ${cy} ${p2x} ${p2y}`);
    } else {
      parts.push(i === 0 ? `M ${cx} ${cy}` : `L ${cx} ${cy}`);
    }
  }
  parts.push('Z');
  return parts.join(' ');
}

type DragState =
  | {
      kind: 'dimension';
      field: DimensionField;
      axis: 'x' | 'y';
      invert?: boolean;
      startClient: number;
      startInches: number;
      startScale: number;
    }
  | {
      kind: 'sink';
      mode: 'move';
      startClientX: number;
      startClientY: number;
      startOffsetX: number;
      startOffsetY: number;
      startScale: number;
    }
  | {
      kind: 'sink';
      mode: 'width' | 'depth';
      startClient: number;
      startValue: number;
      startScale: number;
    }
  | {
      kind: 'vertex';
      index: number;
      startClientX: number;
      startClientY: number;
      startPoint: [number, number];
      startScale: number;
    };

export function CounterPlan({
  geometry,
  dimensions,
  metric,
  edgeMask,
  backsplashMask = 0,
  cornerMask,
  cornerRadius = 1.5,
  sink,
  disabled,
  onEdge,
  onCorner,
  onDimensionChange,
  onCornerRadiusChange,
  onSinkChange,
  onCustomVertexChange,
}: Props) {
  const arrowId = `dimension-${useId().replace(/:/g, '')}`;
  const [drag, setDrag] = useState<DragState | null>(null);
  const [editingField, setEditingField] = useState<DimensionField | 'cornerRadius' | null>(null);
  const [editFeet, setEditFeet] = useState('');
  const [editInches, setEditInches] = useState('');
  const [editMetric, setEditMetric] = useState('');

  const planWidth = geometry.width || dimensions.length;
  const fitScale = Math.min(430 / Math.max(planWidth, 108), 230 / Math.max(geometry.height, 36));
  const scale = drag ? drag.startScale : fitScale;
  const w = planWidth * scale;
  const h = geometry.height * scale;
  const x = (640 - w) / 2;
  const y = (420 - h) / 2;

  const label = (inches: number) => {
    if (metric) return `${(inches * 0.0254).toLocaleString('en-IN', { maximumFractionDigits: 3 })} m`;
    const m = fromInches(inches);
    return `${m.feet} ft ${m.inches} in`;
  };

  const commitIfValid = (field: DimensionField, nextInches: number) => {
    if (!onDimensionChange || disabled) return;
    const rounded = Math.round(nextInches * 100) / 100;
    const candidate: CounterDimensions = { ...dimensions, [field]: rounded };
    if (!shapeError(candidate)) {
      onDimensionChange(field, rounded);
    }
  };

  const startDrag = (field: DimensionField, axis: 'x' | 'y', startInches: number, invert = false) => (event: ReactPointerEvent<SVGGElement>) => {
    if (disabled || !onDimensionChange) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      kind: 'dimension',
      field,
      axis,
      invert,
      startClient: axis === 'x' ? event.clientX : event.clientY,
      startInches,
      startScale: fitScale,
    });
  };

  const startSinkMove = () => (event: ReactPointerEvent<SVGElement>) => {
    if (disabled || !onSinkChange || !sink || sink.offset == null || sink.depth == null) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const currentY = sink.offsetY ?? (dimensions.depth - sink.depth) / 2;
    setDrag({
      kind: 'sink',
      mode: 'move',
      startClientX: event.clientX,
      startClientY: event.clientY,
      startOffsetX: sink.offset,
      startOffsetY: currentY,
      startScale: fitScale,
    });
  };

  const startSinkDrag = (mode: 'width' | 'depth', startValue: number) => (event: ReactPointerEvent<SVGElement>) => {
    if (disabled || !onSinkChange || !sink) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      kind: 'sink',
      mode,
      startClient: mode === 'depth' ? event.clientY : event.clientX,
      startValue,
      startScale: fitScale,
    });
  };

  const startVertexDrag = (index: number, point: [number, number]) => (event: ReactPointerEvent<SVGCircleElement>) => {
    if (disabled || !onCustomVertexChange) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      kind: 'vertex',
      index,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startPoint: point,
      startScale: fitScale,
    });
  };

  const onDragMove = (event: ReactPointerEvent<SVGElement>) => {
    if (!drag) return;
    const svg = event.currentTarget.ownerSVGElement;
    const rect = svg?.getBoundingClientRect();

    if (drag.kind === 'vertex') {
      if (!onCustomVertexChange) return;
      const pxPerX = rect ? rect.width / 640 : 1;
      const pxPerY = rect ? rect.height / 420 : 1;
      const dx = Math.round((event.clientX - drag.startClientX) / (drag.startScale * pxPerX));
      const dy = Math.round((event.clientY - drag.startClientY) / (drag.startScale * pxPerY));
      onCustomVertexChange(drag.index, [Math.max(0, drag.startPoint[0] + dx), Math.max(0, drag.startPoint[1] + dy)]);
      return;
    }

    if (drag.kind === 'dimension') {
      const isY = drag.axis === 'y';
      const pxPerSvgUnit = rect ? (isY ? rect.height / 420 : rect.width / 640) : 1;
      const deltaPx = (isY ? event.clientY : event.clientX) - drag.startClient;
      const rawDelta = Math.round(deltaPx / (drag.startScale * pxPerSvgUnit));
      const deltaInches = drag.invert ? -rawDelta : rawDelta;
      commitIfValid(drag.field, Math.max(1, drag.startInches + deltaInches));
      return;
    }

    if (!onSinkChange || !sink || sink.width == null || sink.depth == null || sink.offset == null) return;
    const pxPerX = rect ? rect.width / 640 : 1;
    const pxPerY = rect ? rect.height / 420 : 1;

    if (drag.mode === 'move') {
      const deltaX = Math.round((event.clientX - drag.startClientX) / (drag.startScale * pxPerX));
      const deltaY = Math.round((event.clientY - drag.startClientY) / (drag.startScale * pxPerY));
      const maxOffsetX = Math.max(1, dimensions.length - sink.width - 1);
      const maxHeight = dimensions.shape === 'Rectangle' ? dimensions.depth : Math.max(dimensions.leftReturn ?? dimensions.depth, dimensions.rightReturn ?? dimensions.depth);
      const maxOffsetY = Math.max(1, maxHeight - sink.depth - 1);
      const nextX = Math.max(1, Math.min(maxOffsetX, drag.startOffsetX + deltaX));
      const nextY = Math.max(1, Math.min(maxOffsetY, drag.startOffsetY + deltaY));
      if (!sinkError({ ...sink, offset: nextX, offsetY: nextY }, dimensions)) {
        onSinkChange({ offset: nextX, offsetY: nextY });
      } else if (!sinkError({ ...sink, offset: nextX }, dimensions)) {
        onSinkChange({ offset: nextX });
      } else if (!sinkError({ ...sink, offsetY: nextY }, dimensions)) {
        onSinkChange({ offsetY: nextY });
      }
    } else if (drag.mode === 'width') {
      const rawDelta = Math.round((event.clientX - drag.startClient) / (drag.startScale * pxPerX));
      const nextW = Math.max(4, drag.startValue + rawDelta);
      if (!sinkError({ ...sink, width: nextW }, dimensions)) {
        onSinkChange({ width: nextW });
      }
    } else {
      const rawDelta = Math.round((event.clientY - drag.startClient) / (drag.startScale * pxPerY));
      const nextD = Math.max(4, drag.startValue + rawDelta);
      if (!sinkError({ ...sink, depth: nextD }, dimensions)) {
        onSinkChange({ depth: nextD });
      }
    }
  };

  const endDrag = (event: ReactPointerEvent<SVGElement>) => {
    if (!drag) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDrag(null);
  };

  const beginEdit = (field: DimensionField | 'cornerRadius', currentInches: number) => {
    if (disabled) return;
    if (field === 'cornerRadius' && !onCornerRadiusChange) return;
    if (field !== 'cornerRadius' && !onDimensionChange) return;
    setEditingField(field);
    if (metric) {
      setEditMetric(String(Math.round(currentInches * 0.0254 * 1000) / 1000));
    } else if (field === 'cornerRadius') {
      setEditInches(String(Math.round(currentInches * 100) / 100));
    } else {
      const m = fromInches(currentInches);
      setEditFeet(m.feet);
      setEditInches(m.inches);
    }
  };

  const commitEdit = () => {
    if (!editingField) return;
    if (editingField === 'cornerRadius') {
      const parsed = Number(metric ? editMetric : editInches);
      if (Number.isFinite(parsed) && onCornerRadiusChange) {
        const inches = metric ? parsed / 0.0254 : parsed;
        const clamped = Math.max(0.25, Math.min(24, Math.round(inches * 100) / 100));
        onCornerRadiusChange(clamped);
      }
      setEditingField(null);
      return;
    }
    if (metric) {
      const parsed = Number(editMetric);
      if (Number.isFinite(parsed) && parsed > 0) {
        commitIfValid(editingField, parsed / 0.0254);
      }
    } else {
      const total = toInches({ feet: editFeet, inches: editInches });
      if (total !== null) {
        commitIfValid(editingField, total);
      }
    }
    setEditingField(null);
  };

  const renderInlineEditor = (field: DimensionField | 'cornerRadius', cx: number, cy: number) => {
    if (editingField !== field) return null;
    const singleUnit = metric || field === 'cornerRadius';
    const width = singleUnit ? 120 : 186;
    const boxX = Math.max(8, Math.min(640 - width - 8, cx - width / 2));
    const boxY = Math.max(8, Math.min(420 - 40, cy - 18));
    return (
      <foreignObject x={boxX} y={boxY} width={width} height="36">
        <div
          className="plan-inline-edit"
          onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              commitEdit();
            }
          }}
        >
          {singleUnit ? (
            <>
              <input
                type="number"
                step="any"
                min={field === 'cornerRadius' ? '0.25' : '0.01'}
                max={field === 'cornerRadius' ? '24' : undefined}
                autoFocus
                aria-label={`Edit ${field} in ${metric ? 'meters' : 'inches'}`}
                value={metric ? editMetric : editInches}
                onChange={e => (metric ? setEditMetric(e.target.value) : setEditInches(e.target.value))}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitEdit();
                  } else if (e.key === 'Escape') {
                    setEditingField(null);
                  }
                }}
              />
              <span>{metric ? 'm' : 'in'}</span>
            </>
          ) : (
            <>
              <input
                type="number"
                min="0"
                step="1"
                autoFocus
                aria-label={`Edit ${field} feet`}
                value={editFeet}
                onChange={e => setEditFeet(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitEdit();
                  } else if (e.key === 'Escape') {
                    setEditingField(null);
                  }
                }}
              />
              <span>ft</span>
              <input
                type="number"
                min="0"
                max="11.99"
                step="0.01"
                aria-label={`Edit ${field} inches`}
                value={editInches}
                onChange={e => setEditInches(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitEdit();
                  } else if (e.key === 'Escape') {
                    setEditingField(null);
                  }
                }}
              />
              <span>in</span>
            </>
          )}
        </div>
      </foreignObject>
    );
  };

  const verticalDimension = (field: DimensionField, atX: number, heightInches: number, text: string) => (
    <g className="dimension-lines">
      <line x1={atX} y1={y} x2={atX} y2={y + heightInches * scale} markerStart={`url(#${arrowId})`} markerEnd={`url(#${arrowId})`} />
      <line x1={atX - 5} y1={y} x2={atX + 5} y2={y} />
      <line x1={atX - 5} y1={y + heightInches * scale} x2={atX + 5} y2={y + heightInches * scale} />
      {editingField !== field && (
        <text
          x={atX - 12}
          y={y + (heightInches * scale) / 2}
          textAnchor="middle"
          className={onDimensionChange && !disabled ? 'dimension-editable' : undefined}
          transform={`rotate(-90 ${atX - 12} ${y + (heightInches * scale) / 2})`}
          onClick={() => beginEdit(field, heightInches)}
        >
          {text}
        </text>
      )}
      {renderInlineEditor(field, atX - 12, y + (heightInches * scale) / 2)}
    </g>
  );

  const depthY = y + dimensions.depth * scale;
  const lw = dimensions.leftLegWidth ?? dimensions.depth;
  const rw = dimensions.rightLegWidth ?? dimensions.depth;
  const independentLegs = dimensions.leftLegWidth != null || dimensions.rightLegWidth != null;

  return (
    <svg className="counter-plan" viewBox="0 0 640 420" role="group" aria-label={`${dimensions.shape} countertop, ${label(dimensions.length)} wide. Drag handles to resize, click labels to edit, or select edges and corners.`}>
      <defs>
        <marker id={arrowId} markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
          <path className="dimension-arrow" d="M6 3 0 0 0 6Z" />
        </marker>
      </defs>

      {dimensions.shape !== 'Custom' && (
        <>
          <g className="dimension-lines">
            <line x1={x + 5} y1={y - 38} x2={x + w - 5} y2={y - 38} markerStart={`url(#${arrowId})`} markerEnd={`url(#${arrowId})`} />
            <line x1={x} y1={y - 44} x2={x} y2={y - 32} />
            <line x1={x + w} y1={y - 44} x2={x + w} y2={y - 32} />
            {editingField !== 'length' && (
              <text
                x="320"
                y={y - 54}
                textAnchor="middle"
                className={onDimensionChange && !disabled ? 'dimension-editable' : undefined}
                onClick={() => beginEdit('length', dimensions.length)}
              >
                {dimensions.shape === 'Rectangle' ? 'Length' : 'Width'}: {label(dimensions.length)}
              </text>
            )}
            {renderInlineEditor('length', 320, y - 56)}
          </g>

          {verticalDimension(
            dimensions.shape === 'Rectangle' ? 'depth' : 'leftReturn',
            x - 35,
            dimensions.shape === 'Rectangle' ? dimensions.depth : dimensions.leftReturn!,
            `${dimensions.shape === 'Rectangle' ? 'Depth' : 'Left'}: ${label(dimensions.shape === 'Rectangle' ? dimensions.depth : dimensions.leftReturn!)}`,
          )}
          {dimensions.shape === 'U' && verticalDimension('rightReturn', x + w + 48, dimensions.rightReturn!, `Right: ${label(dimensions.rightReturn!)}`)}
        </>
      )}

      <path className="counter-surface" d={buildCounterPath(geometry.points, cornerMask, cornerRadius, x, y, scale)} />

      {sink && (() => {
        const sinkY = sink.offsetY ?? (dimensions.depth - sink.depth!) / 2;
        return (
          <g role="img" aria-label={`${sink.type} cutout, ${sink.width} by ${sink.depth} inches, ${sink.offset} inches from left`}>
            <rect
              className={onSinkChange && !disabled ? 'sink-cutout is-draggable' : 'sink-cutout'}
              x={x + sink.offset! * scale}
              y={y + sinkY * scale}
              width={sink.width! * scale}
              height={sink.depth! * scale}
              rx="3"
              onPointerDown={startSinkMove()}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
            />
            {onSinkChange && !disabled && (
              <>
                <g
                  className="sink-handle is-ew"
                  onPointerDown={startSinkDrag('width', sink.width!)}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                >
                  <title>Drag to resize sink width (1 in steps)</title>
                  <rect
                    x={x + (sink.offset! + sink.width!) * scale - 3}
                    y={y + (sinkY + sink.depth! / 2) * scale - 8}
                    width="6"
                    height="16"
                    rx="3"
                  />
                </g>
                <g
                  className="sink-handle is-ns"
                  onPointerDown={startSinkDrag('depth', sink.depth!)}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                >
                  <title>Drag to resize sink depth (1 in steps)</title>
                  <rect
                    x={x + (sink.offset! + sink.width! / 2) * scale - 8}
                    y={y + (sinkY + sink.depth!) * scale - 3}
                    width="16"
                    height="6"
                    rx="3"
                  />
                </g>
              </>
            )}
            <title>{sink.type}: {label(sink.width!)} × {label(sink.depth!)} (drag to move or resize)</title>
          </g>
        );
      })()}

      {counterEdges(geometry.points).map(edge => {
        const selected = Boolean(edgeMask & (1 << edge.index));
        const hasBacksplash = Boolean(backsplashMask & (1 << edge.index));
        const n = geometry.points.length;
        const nextIndex = (edge.index + 1) % n;
        const dx = edge.end[0] - edge.start[0];
        const dy = edge.end[1] - edge.start[1];
        const lenPx = Math.hypot(dx, dy) * scale;
        const rPx = Math.min(Math.max(0, cornerRadius * scale), lenPx / 2);
        const trimStart = (cornerMask & (1 << edge.index)) ? rPx : 0;
        const trimEnd = (cornerMask & (1 << nextIndex)) ? rPx : 0;
        const ux = lenPx > 0 ? (dx * scale) / lenPx : 0;
        const uy = lenPx > 0 ? (dy * scale) / lenPx : 0;
        const x1 = x + edge.start[0] * scale + ux * trimStart;
        const y1 = y + edge.start[1] * scale + uy * trimStart;
        const x2 = x + edge.end[0] * scale - ux * trimEnd;
        const y2 = y + edge.end[1] * scale - uy * trimEnd;
        const mx = x + ((edge.start[0] + edge.end[0]) * scale) / 2;
        const my = y + ((edge.start[1] + edge.end[1]) * scale) / 2;
        return (
          <g key={edge.index}>
            {hasBacksplash && <line className="edge-backsplash" x1={x1} y1={y1} x2={x2} y2={y2} />}
            <line className={selected ? 'edge-visible selected' : 'edge-visible'} x1={x1} y1={y1} x2={x2} y2={y2} />
            <line
              className="edge-hit"
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-disabled={disabled}
              aria-pressed={selected}
              aria-label={`Edge ${edge.index + 1}, ${label(edge.feet * 12)}, ${selected ? 'exposed' : 'not selected'}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              onClick={() => onEdge(edge.index)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onEdge(edge.index); } }}
            />
            <text className={selected ? 'edge-number' : 'edge-number is-muted'} x={mx} y={my - 8} textAnchor="middle">
              {dimensions.shape === 'Custom' ? `E${edge.index + 1} (${label(edge.feet * 12)})` : `E${edge.index + 1}`}
            </text>
          </g>
        );
      })}

      {outsideCorners(geometry.points).map(corner => {
        const selected = Boolean(cornerMask & (1 << corner.index));
        const cx = x + corner.point[0] * scale, cy = y + corner.point[1] * scale;
        return (
          <g key={corner.index}>
            <circle
              className="corner-hit"
              cx={cx}
              cy={cy}
              r="15"
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-disabled={disabled}
              aria-pressed={selected}
              aria-label={`Corner C${corner.index + 1}, ${selected ? `rounded ${cornerRadius} in` : 'standard'}`}
              onClick={() => onCorner(corner.index)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCorner(corner.index); } }}
            />
            <text
              className={selected ? 'corner-number is-selected' : 'corner-number'}
              x={cx + (corner.outside ? 12 : 10)}
              y={cy + (corner.outside ? (corner.point[1] === 0 ? -10 : 20) : 18)}
            >
              {selected ? `C${corner.index + 1} (R${metric ? label(cornerRadius) : `${cornerRadius}"`})` : `C${corner.index + 1}`}
            </text>
          </g>
        );
      })}

      {dimensions.shape === 'Custom' && onCustomVertexChange && !disabled && geometry.points.map((pt, idx) => (
        <circle
          key={`v-${idx}`}
          className="custom-vertex-handle"
          cx={x + pt[0] * scale}
          cy={y + pt[1] * scale}
          r="5"
          onPointerDown={startVertexDrag(idx, pt)}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
        >
          <title>Drag corner C{idx + 1} to reshape (1 in steps)</title>
        </circle>
      ))}

      {dimensions.shape !== 'Custom' && onDimensionChange && !disabled && (
        <>
          <g
            className="resize-handle is-ew"
            onPointerDown={startDrag('length', 'x', dimensions.length)}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
          >
            <title>Drag to adjust {dimensions.shape === 'Rectangle' ? 'length' : 'width'} (1 in steps)</title>
            <rect
              x={x + w - 4}
              y={
                dimensions.shape === 'U'
                  ? y + (dimensions.rightReturn! * scale) / 2 + 16
                  : y + (dimensions.depth * scale) / 2 - 12
              }
              width="8"
              height="24"
              rx="4"
            />
          </g>

          <g
            className="resize-handle is-ns"
            onPointerDown={startDrag('depth', 'y', dimensions.depth)}
            onPointerMove={onDragMove}
            onPointerUp={endDrag}
          >
            <title>
              {dimensions.shape === 'Rectangle'
                ? 'Drag to adjust depth (1 in steps)'
                : independentLegs
                  ? 'Drag to adjust top run depth (1 in steps)'
                  : 'Drag to adjust shared depth across all legs (1 in steps)'}
            </title>
            <rect x={x + w / 2 - 12} y={depthY - 4} width="24" height="8" rx="4" />
          </g>

          {(dimensions.shape === 'L' || dimensions.shape === 'U') && (
            <g
              className="resize-handle is-ns"
              onPointerDown={startDrag('leftReturn', 'y', dimensions.leftReturn!)}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
            >
              <title>Drag to adjust left return (1 in steps)</title>
              <rect x={x + (lw * scale) / 2 - 12} y={y + dimensions.leftReturn! * scale - 4} width="24" height="8" rx="4" />
            </g>
          )}

          {dimensions.shape !== 'Rectangle' && dimensions.leftLegWidth != null && (
            <g
              className="resize-handle is-ew"
              onPointerDown={startDrag('leftLegWidth', 'x', lw)}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
            >
              <title>Drag to adjust left leg width (1 in steps)</title>
              <rect x={x + lw * scale - 4} y={y + ((dimensions.depth + dimensions.leftReturn!) * scale) / 2 - 12} width="8" height="24" rx="4" />
            </g>
          )}

          {dimensions.shape === 'U' && (
            <g
              className="resize-handle is-ns"
              onPointerDown={startDrag('rightReturn', 'y', dimensions.rightReturn!)}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
            >
              <title>Drag to adjust right return (1 in steps)</title>
              <rect x={x + w - (rw * scale) / 2 - 12} y={y + dimensions.rightReturn! * scale - 4} width="24" height="8" rx="4" />
            </g>
          )}

          {dimensions.shape === 'U' && dimensions.rightLegWidth != null && (
            <g
              className="resize-handle is-ew"
              onPointerDown={startDrag('rightLegWidth', 'x', rw, true)}
              onPointerMove={onDragMove}
              onPointerUp={endDrag}
            >
              <title>Drag to adjust right leg width (1 in steps)</title>
              <rect x={x + w - rw * scale - 4} y={y + ((dimensions.depth + dimensions.rightReturn!) * scale) / 2 - 12} width="8" height="24" rx="4" />
            </g>
          )}
        </>
      )}

      {(dimensions.shape === 'L' || dimensions.shape === 'U') && (
        <text
          x="320"
          y={y + h + 44}
          textAnchor="middle"
          className={onDimensionChange && !disabled ? 'dimension-editable' : undefined}
          onClick={() => beginEdit('depth', dimensions.depth)}
        >
          {independentLegs ? 'Top depth' : 'Shared depth'}: {label(dimensions.depth)}
        </text>
      )}

      {cornerMask !== 0 && onCornerRadiusChange && !disabled && (
        <>
          {editingField !== 'cornerRadius' && (
            <text
              x="320"
              y={dimensions.shape === 'L' || dimensions.shape === 'U' ? y + h + 68 : y + h + 44}
              textAnchor="middle"
              className="dimension-editable"
              onClick={() => beginEdit('cornerRadius', cornerRadius)}
            >
              Corner radius: {metric ? label(cornerRadius) : `${cornerRadius} in`}
            </text>
          )}
          {renderInlineEditor('cornerRadius', 320, dimensions.shape === 'L' || dimensions.shape === 'U' ? y + h + 66 : y + h + 42)}
        </>
      )}
    </svg>
  );
}
