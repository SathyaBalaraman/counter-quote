import type { Job, Material } from './api';
import { counterGeometry, edgeRates, outsideCorners, parseCustomPoints, qualityRates, quoteCounter, shapeError, sinkError, sinkRates } from './rectangleQuote';

export type JobSummary = { geometry: ReturnType<typeof counterGeometry> | null; price: number | null; priceKind: 'saved' | 'current' | 'unavailable'; issue: string | null };
export function summarizeJob(job: Job, materials: Material[]): JobSummary {
  const empty: JobSummary = { geometry: null, price: null, priceKind: 'unavailable', issue: null };
  const customPoints = job.shape === 'Custom' ? parseCustomPoints(job.customPointsJson) : null;
  if (job.shape === 'Custom' && !customPoints) return { ...empty, issue: 'Draw custom shape' };
  if (job.shape !== 'Custom' && (!['Rectangle', 'L', 'U'].includes(job.shape) || job.lengthInches == null || job.depthInches == null)) return { ...empty, issue: 'Measurements not saved' };
  const dimensions = { shape: job.shape, length: job.lengthInches ?? 0, depth: job.depthInches ?? 0, leftReturn: job.leftReturnInches, rightReturn: job.rightReturnInches, leftLegWidth: job.leftLegWidthInches ?? null, rightLegWidth: job.rightLegWidthInches ?? null, customPoints };
  if (shapeError(dimensions)) return { ...empty, issue: 'Review measurements' };
  const geometry = counterGeometry(dimensions);
  if (!materials.some(material => material.name === job.material)) return { ...empty, geometry, issue: 'Review material' };
  if (!Object.hasOwn(qualityRates, job.quality) || !Object.hasOwn(edgeRates, job.edgeFinish) || !Object.hasOwn(sinkRates, job.sinkType)) return { ...empty, geometry, issue: 'Review price options' };
  const validCorners = outsideCorners(geometry.points).reduce((mask, corner) => mask | (1 << corner.index), 0);
  if (!Number.isInteger(job.exposedEdgeMask) || job.exposedEdgeMask < 0 || job.exposedEdgeMask >= (1 << geometry.points.length) || !Number.isInteger(job.roundedCornerMask) || job.roundedCornerMask < 0 || (job.roundedCornerMask & ~validCorners) !== 0 || sinkError({ type: job.sinkType, width: job.sinkWidthInches, depth: job.sinkDepthInches, offset: job.sinkOffsetInches, offsetY: job.sinkOffsetYInches ?? null }, dimensions)) return { ...empty, geometry, issue: 'Review price options' };
  if (typeof job.estimatedPrice === 'number' && Number.isFinite(job.estimatedPrice) && job.estimatedPrice > 0) return { geometry, price: job.estimatedPrice, priceKind: 'saved', issue: null };
  const quote = quoteCounter(dimensions, job.quality, job.edgeFinish, job.exposedEdgeMask, job.roundedCornerMask, job.sinkType, {
    backsplashMask: job.backsplashMask ?? 0,
    includeTemplate: job.includeTemplate ?? false,
    discountPercent: job.discountPercent ?? 0,
    gstPercent: job.gstPercent ?? 0,
  });
  return { geometry, price: quote.total, priceKind: 'current', issue: null };
}
export type JobStatus = 'quoted' | 'draft';
export function jobStatus(summary: JobSummary): JobStatus {
  return summary.price !== null ? 'quoted' : 'draft';
}
export type ListingFilters = { search: string; material: string; shape: string; status?: string; sort: string };
export function jobTimestamp(job: Job): number | null {
  const value = Date.parse(job.updatedDate || job.createdDate);
  return Number.isFinite(value) ? value : null;
}
export function filterAndSortJobs(jobs: Job[], materials: Material[], filters: ListingFilters) {
  const search = filters.search.trim().replace(/^#/, '').toLocaleLowerCase();
  const rows = jobs.map(job => ({ job, summary: summarizeJob(job, materials) })).filter(({ job, summary }) => (!search || (job.customerName || '').toLocaleLowerCase().includes(search) || String(job.id).includes(search) || String(job.id).padStart(3, '0').includes(search)) && (!filters.material || (filters.material === '__invalid' ? !materials.some(m => m.name === job.material) : job.material === filters.material)) && (!filters.shape || job.shape === filters.shape) && (!filters.status || jobStatus(summary) === filters.status));
  return rows.sort((a, b) => {
    if (filters.sort === 'highest' || filters.sort === 'lowest') {
      if (a.summary.price === null) return b.summary.price === null ? b.job.id-a.job.id : 1;
      if (b.summary.price === null) return -1;
      return (filters.sort === 'highest' ? b.summary.price-a.summary.price : a.summary.price-b.summary.price) || b.job.id-a.job.id;
    }
    const first = jobTimestamp(a.job), second = jobTimestamp(b.job);
    if (first === null) return second === null ? b.job.id-a.job.id : 1;
    if (second === null) return -1;
    return (filters.sort === 'oldest' ? first-second : second-first) || b.job.id-a.job.id;
  });
}
