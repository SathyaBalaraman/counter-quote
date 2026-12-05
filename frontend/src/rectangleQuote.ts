export const qualityRates = {
  Budget: { material: 80, fabrication: 10, installation: 20 },
  'Mid-range': { material: 130, fabrication: 15, installation: 25 },
  Premium: { material: 200, fabrication: 10, installation: 20 },
};

export type Quality = keyof typeof qualityRates;
export type Measurement = { feet: string; inches: string };
export type Shape = 'Rectangle' | 'L' | 'U';
export const edgeRates = { Eased: 0, Bevel: 50, Bullnose: 100 };
export type EdgeFinish = keyof typeof edgeRates;
export const sinkRates = { None: 0, 'Drop-in': 500, Undermount: 1000 };
export type SinkType = keyof typeof sinkRates;
export type SinkDesign = { type: SinkType; width: number | null; depth: number | null; offset: number | null };
export function sinkError(sink: SinkDesign, counterWidth: number, counterDepth: number): string | null {
  if (sink.type === 'None') return null;
  const { width, depth, offset } = sink;
  if (width === null || depth === null || offset === null || ![width, depth, offset].every(n => Number.isFinite(n) && n >= 0.01 && n <= 12000)) return 'Enter positive sink dimensions and a left offset in inches.';
  if (offset < 1 || offset + width > counterWidth - 1 || depth > counterDepth - 2) return 'Keep at least 1 inch around the cutout in the top run. Reduce the cutout or adjust its left offset.';
  return null;
}
export const cornerRate = 150;
export const backsplashRate = 65;
export const templateRate = 450;
export type QuoteExtras = {
  backsplashMask?: number;
  includeTemplate?: boolean;
  discountPercent?: number;
  gstPercent?: number;
};
export function outsideCorners(points: [number, number][]) {
  return points.map((point, index) => {
    const previous = points[(index+points.length-1)%points.length];
    const next = points[(index+1)%points.length];
    const turn = (point[0]-previous[0])*(next[1]-point[1]) - (point[1]-previous[1])*(next[0]-point[0]);
    return { point, index, outside: turn > 0 };
  }).filter(corner => corner.outside);
}
export function cornerQuote(points: [number, number][], mask: number) {
  const count = outsideCorners(points).filter(corner => mask & (1 << corner.index)).length;
  return { count, rate: cornerRate, amount: count * cornerRate };
}
export function counterEdges(points: [number, number][]) {
  return points.map((start, index) => {
    const end = points[(index + 1) % points.length];
    return { start, end, index, feet: Math.hypot(end[0]-start[0], end[1]-start[1])/12 };
  });
}
export function edgeQuote(points: [number, number][], mask: number, finish: EdgeFinish) {
  const feet = counterEdges(points).reduce((sum, edge) => sum + ((mask & (1 << edge.index)) ? edge.feet : 0), 0);
  return { feet, rate: edgeRates[finish], amount: Math.round((feet * edgeRates[finish] + Number.EPSILON) * 100) / 100 };
}
export function backsplashQuote(points: [number, number][], mask: number) {
  const feet = counterEdges(points).reduce((sum, edge) => sum + ((mask & (1 << edge.index)) ? edge.feet : 0), 0);
  return { feet, rate: backsplashRate, amount: Math.round((feet * backsplashRate + Number.EPSILON) * 100) / 100 };
}
export type CounterDimensions = {
  shape: Shape;
  length: number;
  depth: number;
  leftReturn: number | null;
  rightReturn: number | null;
  leftLegWidth?: number | null;
  rightLegWidth?: number | null;
};

export function shapeError(d: CounterDimensions): string | null {
  if (![d.length, d.depth].every(n => Number.isFinite(n) && n >= 0.01 && n <= 12000)) return 'Enter valid width and depth.';
  if (d.shape === 'Rectangle') return null;
  const lw = d.leftLegWidth ?? d.depth;
  const rw = d.shape === 'U' ? (d.rightLegWidth ?? d.depth) : 0;
  if (!Number.isFinite(lw) || lw < 0.01 || lw > 12000) return 'Enter a valid left leg width.';
  if (d.shape === 'U' && (!Number.isFinite(rw) || rw < 0.01 || rw > 12000)) return 'Enter a valid right leg width.';
  if (d.length <= lw + rw) return d.shape === 'U' ? 'Overall width must be greater than the combined left and right leg widths.' : 'Overall width must be greater than left leg width.';
  const returns = d.shape === 'U' ? [d.leftReturn, d.rightReturn] : [d.leftReturn];
  if (returns.some(n => n === null || !Number.isFinite(n) || n <= d.depth || n > 12000)) return 'Each overall return must be longer than the top depth and no more than 12,000 inches.';
  return null;
}

export function counterGeometry(d: CounterDimensions) {
  const error = shapeError(d);
  if (error) throw new Error(error);
  const { length: w, depth: t } = d;
  const l = d.leftReturn ?? t;
  const r = d.rightReturn ?? t;
  const lw = d.leftLegWidth ?? t;
  const rw = d.rightLegWidth ?? t;
  const points: [number, number][] = d.shape === 'Rectangle'
    ? [[0,0], [w,0], [w,t], [0,t]]
    : d.shape === 'L'
      ? [[0,0], [w,0], [w,t], [lw,t], [lw,l], [0,l]]
      : [[0,0], [w,0], [w,r], [w-rw,r], [w-rw,t], [lw,t], [lw,l], [0,l]];
  const area = (w*t + (d.shape === 'Rectangle' ? 0 : (l-t)*lw) + (d.shape === 'U' ? (r-t)*rw : 0)) / 144;
  return { points, area, height: d.shape === 'Rectangle' ? t : d.shape === 'L' ? l : Math.max(l, r) };
}

export function toInches({ feet, inches }: Measurement): number | null {
  if (!feet.trim() || !inches.trim()) return null;
  const ft = Number(feet);
  const inch = Number(inches);
  if (!Number.isFinite(ft) || !Number.isFinite(inch) || !Number.isInteger(ft) || ft < 0 || inch < 0 || inch >= 12) return null;
  const total = ft * 12 + inch;
  return Number.isFinite(total) && total >= 0.01 && total <= 12000 ? total : null;
}

export function fromInches(total: number): Measurement {
  const hundredths = Math.round(total * 100);
  return { feet: String(Math.floor(hundredths / 1200)), inches: String((hundredths % 1200) / 100) };
}

export function rectangleQuote(lengthInches: number, depthInches: number, quality: Quality) {
  const area = lengthInches * depthInches / 144;
  return quoteArea(area, quality);
}

export function quoteArea(area: number, quality: Quality) {
  const rates = qualityRates[quality];
  const round = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;
  const lines = [
    { label: 'Material', rate: rates.material, amount: round(area * rates.material) },
    { label: 'Fabrication', rate: rates.fabrication, amount: round(area * rates.fabrication) },
    { label: 'Installation', rate: rates.installation, amount: round(area * rates.installation) },
  ];
  return { area, lines, total: round(lines.reduce((sum, line) => sum + line.amount, 0)) };
}

export function quoteCounter(
  dimensions: CounterDimensions,
  quality: Quality,
  finish: EdgeFinish,
  edgeMask: number,
  cornerMask: number,
  sink: SinkType,
  extras: QuoteExtras = {},
) {
  const round = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;
  const geometry = counterGeometry(dimensions);
  const base = quoteArea(geometry.area, quality);
  const edge = edgeQuote(geometry.points, edgeMask, finish);
  const corners = cornerQuote(geometry.points, cornerMask);
  const backsplash = backsplashQuote(geometry.points, extras.backsplashMask ?? 0);
  const template = extras.includeTemplate ? templateRate : 0;
  const subtotal = round(base.total + edge.amount + corners.amount + sinkRates[sink] + backsplash.amount + template);
  const discountPercent = Math.max(0, Math.min(100, extras.discountPercent ?? 0));
  const discountAmount = round(subtotal * (discountPercent / 100));
  const afterDiscount = round(subtotal - discountAmount);
  const gstPercent = Math.max(0, Math.min(100, extras.gstPercent ?? 0));
  const gstAmount = round(afterDiscount * (gstPercent / 100));
  const total = round(afterDiscount + gstAmount);
  const depositAmount = round(total * 0.5);
  return { geometry, base, edge, corners, backsplash, template, subtotal, discountPercent, discountAmount, gstPercent, gstAmount, depositAmount, total };
}

export type SlabPiece = {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
};

export function slabLayout(dimensions: CounterDimensions, slabWidth = 120, slabHeight = 72) {
  const { length: w, depth: t } = dimensions;
  const lw = dimensions.leftLegWidth ?? t;
  const rw = dimensions.rightLegWidth ?? t;
  const rawPieces: { label: string; w: number; h: number }[] = [
    { label: 'Main run', w, h: t },
  ];
  if (dimensions.shape !== 'Rectangle' && dimensions.leftReturn && dimensions.leftReturn > t) {
    rawPieces.push({ label: 'Left return', w: dimensions.leftReturn - t, h: lw });
  }
  if (dimensions.shape === 'U' && dimensions.rightReturn && dimensions.rightReturn > t) {
    rawPieces.push({ label: 'Right return', w: dimensions.rightReturn - t, h: rw });
  }

  const kerf = 1;
  type Shelf = { y: number; height: number; x: number };
  type SlabBin = { pieces: SlabPiece[]; shelves: Shelf[] };
  const bins: SlabBin[] = [];

  const sorted = [...rawPieces].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h));
  for (const piece of sorted) {
    const orientations: { pw: number; ph: number; rotated: boolean }[] = [
      { pw: piece.w, ph: piece.h, rotated: false },
      { pw: piece.h, ph: piece.w, rotated: true },
    ];
    let placed = false;

    for (const bin of bins) {
      for (const { pw, ph, rotated } of orientations) {
        if (pw > slabWidth || ph > slabHeight) continue;
        for (const shelf of bin.shelves) {
          if (shelf.x + pw <= slabWidth && ph <= shelf.height) {
            bin.pieces.push({ label: piece.label, x: shelf.x, y: shelf.y, width: pw, height: ph, rotated });
            shelf.x += pw + kerf;
            placed = true;
            break;
          }
        }
        if (placed) break;
        const usedHeight = bin.shelves.reduce((sum, s) => Math.max(sum, s.y + s.height + kerf), 0);
        if (usedHeight + ph <= slabHeight) {
          bin.shelves.push({ y: usedHeight, height: ph, x: pw + kerf });
          bin.pieces.push({ label: piece.label, x: 0, y: usedHeight, width: pw, height: ph, rotated });
          placed = true;
          break;
        }
      }
      if (placed) break;
    }

    if (!placed) {
      const fit = orientations.find(o => o.pw <= slabWidth && o.ph <= slabHeight) ?? orientations[0];
      bins.push({
        pieces: [{ label: piece.label, x: 0, y: 0, width: Math.min(fit.pw, slabWidth), height: Math.min(fit.ph, slabHeight), rotated: fit.rotated }],
        shelves: [{ y: 0, height: Math.min(fit.ph, slabHeight), x: Math.min(fit.pw, slabWidth) + kerf }],
      });
    }
  }

  const geometry = counterGeometry(dimensions);
  const usedAreaSqFt = geometry.area;
  const slabCount = Math.max(1, bins.length);
  const totalSlabAreaSqFt = (slabCount * slabWidth * slabHeight) / 144;
  const utilizationPercent = Math.min(100, Math.round((usedAreaSqFt / totalSlabAreaSqFt) * 1000) / 10);
  const wastePercent = Math.max(0, Math.round((100 - utilizationPercent) * 10) / 10);
  return {
    slabWidth,
    slabHeight,
    slabs: bins.map(b => b.pieces),
    slabCount,
    usedAreaSqFt,
    totalSlabAreaSqFt,
    utilizationPercent,
    wastePercent,
  };
}

export const formatINR = (amount: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(amount);
