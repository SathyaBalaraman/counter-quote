import { useState } from 'react';
import { fromInches, normalizePolygon, slabLayout, type CounterDimensions } from '../rectangleQuote';

type Props = {
  dimensions: CounterDimensions;
  material: string;
  metric: boolean;
};

const SLAB_PRESETS = [
  { id: 'standard', label: 'Standard (120" × 72")', width: 120, height: 72 },
  { id: 'quartz', label: 'Quartz (120" × 63")', width: 120, height: 63 },
  { id: 'jumbo', label: 'Jumbo (130" × 78")', width: 130, height: 78 },
] as const;

function slabTone(material: string) {
  const key = material.toLocaleLowerCase();
  if (key.includes('granite')) return { fill: '#dde3e6', vein: '#b5c1c7' };
  if (key.includes('marble')) return { fill: '#f3f2ee', vein: '#d5d2c8' };
  if (key.includes('quartz')) return { fill: '#eef2f0', vein: '#cbd7d1' };
  return { fill: '#e8ece9', vein: '#c4cfc8' };
}

export function SlabLayout({ dimensions, material, metric }: Props) {
  const [presetId, setPresetId] = useState<string>('standard');
  const preset = SLAB_PRESETS.find(p => p.id === presetId) ?? SLAB_PRESETS[0];
  const layout = slabLayout(dimensions, preset.width, preset.height);
  const tone = slabTone(material);
  const customPoly = dimensions.shape === 'Custom' && dimensions.customPoints?.length
    ? normalizePolygon(dimensions.customPoints)
    : null;

  const label = (inches: number) => {
    if (metric) return `${(inches * 0.0254).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`;
    const m = fromInches(inches);
    return `${m.feet}' ${m.inches}"`;
  };

  return (
    <div className="slab-layout">
      <div className="slab-preset-bar">
        <label>
          <span>Slab size</span>
          <select value={presetId} onChange={e => setPresetId(e.target.value)} aria-label="Slab size">
            {SLAB_PRESETS.map(p => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="slab-stats">
        <div>
          <span>Slabs needed</span>
          <strong>{layout.slabCount} {layout.slabCount === 1 ? 'slab' : 'slabs'}</strong>
        </div>
        <div>
          <span>Slab size</span>
          <strong>{label(layout.slabWidth)} × {label(layout.slabHeight)}</strong>
        </div>
        <div>
          <span>Utilization</span>
          <strong>{layout.utilizationPercent}%</strong>
        </div>
        <div>
          <span>Est. waste</span>
          <strong>{layout.wastePercent}%</strong>
        </div>
      </div>

      <div className="slab-bins">
        {layout.slabs.map((pieces, slabIndex) => (
          <div key={slabIndex} className="slab-sheet-wrap">
            <div className="slab-sheet-title">
              <span>Slab {slabIndex + 1} — {material || 'Stone'}</span>
              <span>{label(layout.slabWidth)} × {label(layout.slabHeight)}</span>
            </div>
            <svg
              className="slab-svg"
              viewBox={`0 0 ${layout.slabWidth} ${layout.slabHeight}`}
              role="img"
              aria-label={`Slab ${slabIndex + 1} nesting layout with ${pieces.length} pieces`}
            >
              <defs>
                <pattern id={`vein-${slabIndex}`} width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
                  <path d="M0 12 Q6 8 12 12 T24 12" fill="none" stroke={tone.vein} strokeWidth="0.6" strokeOpacity="0.65" />
                </pattern>
              </defs>
              <rect x="0" y="0" width={layout.slabWidth} height={layout.slabHeight} fill={tone.fill} stroke="#9aa8a0" strokeWidth="0.8" />
              <rect x="0" y="0" width={layout.slabWidth} height={layout.slabHeight} fill={`url(#vein-${slabIndex})`} />
              {pieces.map((piece, idx) => (
                <g key={idx}>
                  {customPoly && piece.label === 'Custom top' && !piece.rotated ? (
                    <polygon
                      points={customPoly.map(([px, py]) => `${piece.x + px},${piece.y + py}`).join(' ')}
                      fill="#deedd9"
                      fillOpacity="0.86"
                      stroke="#145b37"
                      strokeWidth="0.9"
                    />
                  ) : (
                    <rect
                      x={piece.x}
                      y={piece.y}
                      width={piece.width}
                      height={piece.height}
                      fill="#deedd9"
                      fillOpacity="0.86"
                      stroke="#145b37"
                      strokeWidth="0.9"
                    />
                  )}
                  {piece.width >= 16 && piece.height >= 10 && (
                    <>
                      <text
                        x={piece.x + piece.width / 2}
                        y={piece.y + piece.height / 2 - 1.5}
                        textAnchor="middle"
                        className="slab-piece-name"
                      >
                        {piece.label}
                      </text>
                      <text
                        x={piece.x + piece.width / 2}
                        y={piece.y + piece.height / 2 + 4.5}
                        textAnchor="middle"
                        className="slab-piece-dim"
                      >
                        {label(piece.width)} × {label(piece.height)}
                      </text>
                    </>
                  )}
                </g>
              ))}
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}
