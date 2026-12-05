import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Icon, type IconName } from './Icon';
import { CounterPlan } from './CounterPlan';
import { CustomDrawCanvas } from './CustomDrawCanvas';
import { SlabLayout } from './SlabLayout';
import type { Job, NewJob } from '../api';
import { getMaterials } from '../api';
import { backsplashRate, cornerRate, counterEdges, counterGeometry, edgeRates, formatINR, fromInches, normalizePolygon, outsideCorners, parseCustomPoints, qualityRates, quoteCounter, shapeError, sinkError, sinkRates, templateRate, toInches, type EdgeFinish, type Measurement, type Quality, type Shape, type SinkType } from '../rectangleQuote';

type Props = {
  job?: Job;
  onSave: (job: NewJob) => Promise<Job>;
  onSaved?: (job: Job) => void;
  isPending: boolean;
  error: Error | null;
};

export function CounterEditor({ job, onSave, onSaved, isPending, error }: Props) {
  const [customerName, setCustomerName] = useState(job?.customerName ?? '');
  const [projectLocation, setProjectLocation] = useState(job?.projectLocation ?? '');
  const [installationArea, setInstallationArea] = useState<Job['installationArea']>(job?.installationArea ?? 'Kitchen');
  const [jobNotes, setJobNotes] = useState(job?.jobNotes ?? '');
  const [metric, setMetric] = useState(false);
  const [viewMode, setViewMode] = useState<'plan' | 'slab' | 'quote'>('plan');
  const [backsplashMask, setBacksplashMask] = useState(job?.backsplashMask ?? 0);
  const [includeTemplate, setIncludeTemplate] = useState(job?.includeTemplate ?? false);
  const [discountPercent, setDiscountPercent] = useState(String(job?.discountPercent ?? 0));
  const [gstPercent, setGstPercent] = useState(String(job?.gstPercent ?? 0));
  const [material, setMaterial] = useState(job?.material ?? '');
  const catalogue = useQuery({ queryKey: ['materials'], queryFn: getMaterials });
  const selectedMaterial = job ? material : material || catalogue.data?.[0]?.name || '';
  const materialValid = Boolean(catalogue.data?.some(item => item.name === selectedMaterial));
  const [quality, setQuality] = useState<Quality>(job?.quality ?? 'Budget');
  const [length, setLength] = useState<Measurement>(fromInches(job?.lengthInches ?? 120));
  const [depth, setDepth] = useState<Measurement>(fromInches(job?.depthInches ?? 24));
  const [shape, setShape] = useState<Shape>(job?.shape ?? 'Rectangle');
  const [customPoints, setCustomPoints] = useState<[number, number][]>(() => parseCustomPoints(job?.customPointsJson) ?? []);
  const [isDrawingCustom, setIsDrawingCustom] = useState(job?.shape === 'Custom' && !parseCustomPoints(job?.customPointsJson));
  const [snapAngle, setSnapAngle] = useState(true);
  const [leftReturn, setLeftReturn] = useState<Measurement>(fromInches(job?.leftReturnInches ?? 84));
  const [rightReturn, setRightReturn] = useState<Measurement>(fromInches(job?.rightReturnInches ?? 84));
  const [equalLegDepth, setEqualLegDepth] = useState(job?.leftLegWidthInches == null && job?.rightLegWidthInches == null);
  const [leftLegWidth, setLeftLegWidth] = useState<Measurement>(fromInches(job?.leftLegWidthInches ?? job?.depthInches ?? 24));
  const [rightLegWidth, setRightLegWidth] = useState<Measurement>(fromInches(job?.rightLegWidthInches ?? job?.depthInches ?? 24));
  const [edgeFinish, setEdgeFinish] = useState<EdgeFinish>(job?.edgeFinish ?? 'Eased');
  const [exposedEdgeMask, setExposedEdgeMask] = useState(job?.exposedEdgeMask ?? 0);
  const [roundedCornerMask, setRoundedCornerMask] = useState(job?.roundedCornerMask ?? 0);
  const [cornerRadius, setCornerRadius] = useState(String(job?.cornerRadiusInches ?? 1.5));
  const [sinkType, setSinkType] = useState<SinkType>(job?.sinkType ?? 'None');
  const [sinkWidth, setSinkWidth] = useState(String(job?.sinkWidthInches ?? 30));
  const [sinkDepth, setSinkDepth] = useState(String(job?.sinkDepthInches ?? 18));
  const [sinkOffset, setSinkOffset] = useState(String(job?.sinkOffsetInches ?? Math.max(1, ((job?.lengthInches ?? 120)-30)/2)));
  const [sinkOffsetY, setSinkOffsetY] = useState(job?.sinkOffsetYInches != null ? String(job.sinkOffsetYInches) : '');
  const snapshot = JSON.stringify({ customerName, projectLocation, installationArea, jobNotes, material, quality, length, depth, shape,
    customPoints: shape === 'Custom' ? customPoints : null,
    leftReturn: shape === 'L' || shape === 'U' ? leftReturn : null, rightReturn: shape === 'U' ? rightReturn : null,
    equalLegDepth,
    leftLegWidth: (shape === 'L' || shape === 'U') && !equalLegDepth ? leftLegWidth : null,
    rightLegWidth: shape === 'U' && !equalLegDepth ? rightLegWidth : null,
    edgeFinish, exposedEdgeMask, backsplashMask, roundedCornerMask, cornerRadius: roundedCornerMask ? cornerRadius : null, includeTemplate, discountPercent, gstPercent, sinkType,
    sinkWidth: sinkType !== 'None' ? sinkWidth : null, sinkDepth: sinkType !== 'None' ? sinkDepth : null,
    sinkOffset: sinkType !== 'None' ? sinkOffset : null, sinkOffsetY: sinkType !== 'None' ? sinkOffsetY : null });
  const [baseline, setBaseline] = useState(snapshot);
  const [hasSaved, setHasSaved] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const dirty = snapshot !== baseline;
  const allowNavigation = useRef(false);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    (dirty || isPending) && !allowNavigation.current &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search));
  useEffect(() => {
    if (!dirty && !isPending) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, isPending]);
  useEffect(() => {
    const dialog = leaveDialog.current;
    if (blocker.state === 'blocked' && dialog && !dialog.open) dialog.showModal();
    if (blocker.state !== 'blocked' && dialog?.open) dialog.close();
  }, [blocker.state]);
  const lengthInches = toInches(length);
  const depthInches = toInches(depth);
  const leftReturnInches = shape === 'L' || shape === 'U' ? toInches(leftReturn) : null;
  const rightReturnInches = shape === 'U' ? toInches(rightReturn) : null;
  const leftLegWidthInches = (shape !== 'L' && shape !== 'U') || equalLegDepth ? null : toInches(leftLegWidth);
  const rightLegWidthInches = shape !== 'U' || equalLegDepth ? null : toInches(rightLegWidth);
  const dimensions = {
    shape,
    length: lengthInches ?? 0,
    depth: depthInches ?? 0,
    leftReturn: leftReturnInches,
    rightReturn: rightReturnInches,
    leftLegWidth: leftLegWidthInches,
    rightLegWidth: rightLegWidthInches,
    customPoints: shape === 'Custom' ? customPoints : null,
  };
  const validationError = shape === 'Custom'
    ? shapeError(dimensions)
    : lengthInches === null || depthInches === null
      ? 'Enter whole feet and inches from 0 to 11.99. Each dimension must be between 0.01 and 12,000 inches.'
      : shapeError(dimensions);
  const geometry = validationError ? null : counterGeometry(dimensions);
  const sink = {
    type: sinkType,
    width: sinkType === 'None' || !sinkWidth.trim() ? null : Number(sinkWidth),
    depth: sinkType === 'None' || !sinkDepth.trim() ? null : Number(sinkDepth),
    offset: sinkType === 'None' || !sinkOffset.trim() ? null : Number(sinkOffset),
    offsetY: sinkType === 'None' || !sinkOffsetY.trim() ? null : Number(sinkOffsetY),
  };
  const sinkValidation = geometry ? sinkError(sink, dimensions) : null;
  const quoteExtras = {
    backsplashMask,
    includeTemplate,
    discountPercent: Math.max(0, Math.min(100, Number(discountPercent) || 0)),
    gstPercent: Math.max(0, Math.min(100, Number(gstPercent) || 0)),
  };
  const pricing = geometry && !sinkValidation ? quoteCounter(dimensions, quality, edgeFinish, exposedEdgeMask, roundedCornerMask, sinkType, quoteExtras) : null;
  const estimate = pricing?.base ?? null;
  const edges = geometry ? counterEdges(geometry.points) : [];
  const edgeEstimate = pricing?.edge ?? null;
  const backsplashEstimate = pricing?.backsplash ?? null;
  const corners = geometry ? outsideCorners(geometry.points) : [];
  const cornerEstimate = pricing?.corners ?? null;
  const total = pricing?.total ?? 0;
  const selectedEdgeCount = edges.filter(edge => Boolean(exposedEdgeMask & (1 << edge.index))).length;
  const selectedBacksplashCount = edges.filter(edge => Boolean(backsplashMask & (1 << edge.index))).length;
  const toggleBacksplash = (index: number) => {
    if (isPending) return;
    setBacksplashMask(mask => mask ^ (1 << index));
  };
  const handleDimensionChange = (field: 'length' | 'depth' | 'leftReturn' | 'rightReturn' | 'leftLegWidth' | 'rightLegWidth', inches: number) => {
    const next = fromInches(inches);
    if (field === 'length') setLength(next);
    else if (field === 'depth') setDepth(next);
    else if (field === 'leftReturn') setLeftReturn(next);
    else if (field === 'rightReturn') setRightReturn(next);
    else if (field === 'leftLegWidth') setLeftLegWidth(next);
    else if (field === 'rightLegWidth') setRightLegWidth(next);
  };
  const handleSinkChange = (next: { width?: number; depth?: number; offset?: number; offsetY?: number }) => {
    if (next.width !== undefined) setSinkWidth(String(Math.round(next.width * 100) / 100));
    if (next.depth !== undefined) setSinkDepth(String(Math.round(next.depth * 100) / 100));
    if (next.offset !== undefined) setSinkOffset(String(Math.round(next.offset * 100) / 100));
    if (next.offsetY !== undefined) setSinkOffsetY(String(Math.round(next.offsetY * 100) / 100));
  };
  const toggleCorner = (index: number) => {
    if (isPending) return;
    setRoundedCornerMask(mask => mask ^ (1 << index));
  };
  const toggleEdge = (index: number) => {
    if (isPending) return;
    setExposedEdgeMask(mask => mask ^ (1 << index));
  };
  const dimensionInputs = [
    { name: shape === 'Rectangle' ? 'Length' : 'Overall width', value: length, set: setLength },
    { name: shape !== 'Rectangle' && !equalLegDepth ? 'Top depth' : 'Depth', value: depth, set: setDepth },
    ...(shape !== 'Rectangle' ? [{ name: 'Left overall return', value: leftReturn, set: setLeftReturn }] : []),
    ...(shape === 'U' ? [{ name: 'Right overall return', value: rightReturn, set: setRightReturn }] : []),
    ...(shape !== 'Rectangle' && !equalLegDepth ? [{ name: 'Left leg width', value: leftLegWidth, set: setLeftLegWidth }] : []),
    ...(shape === 'U' && !equalLegDepth ? [{ name: 'Right leg width', value: rightLegWidth, set: setRightLegWidth }] : []),
  ];
  const parsedCornerRadius = Number(cornerRadius);
  const effectiveCornerRadius = Number.isFinite(parsedCornerRadius) && parsedCornerRadius >= 0.25 && parsedCornerRadius <= 24 ? parsedCornerRadius : 1.5;
  const customBoundsWidth = shape === 'Custom' && geometry ? geometry.width : lengthInches;
  const customBoundsHeight = shape === 'Custom' && geometry ? geometry.height : depthInches;
  const currentDesign = (): NewJob => ({ customerName: customerName.trim(), projectLocation: projectLocation.trim(), installationArea, jobNotes: jobNotes.trim(), material: selectedMaterial, quality, shape, customPointsJson: shape === 'Custom' ? JSON.stringify(normalizePolygon(customPoints)) : null, lengthInches: customBoundsWidth, depthInches: customBoundsHeight, leftReturnInches, rightReturnInches, leftLegWidthInches, rightLegWidthInches, edgeFinish, exposedEdgeMask, backsplashMask, roundedCornerMask, cornerRadiusInches: roundedCornerMask ? effectiveCornerRadius : null, includeTemplate, discountPercent: quoteExtras.discountPercent, gstPercent: quoteExtras.gstPercent, sinkType, sinkWidthInches: sink.width, sinkDepthInches: sink.depth, sinkOffsetInches: sink.offset, sinkOffsetYInches: sink.offsetY ?? null, estimatedPrice: total });
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (estimate && materialValid && customerName.trim() && (shape === 'Custom' ? Boolean(geometry) : (lengthInches !== null && depthInches !== null))) {
      try {
        const savedJob = await onSave(currentDesign());
        setBaseline(snapshot);
        setHasSaved(true);
        if (onSaved) { allowNavigation.current = true; onSaved(savedJob); }
        if (blocker.state === 'blocked') blocker.reset();
      } catch { /* The mutation error is displayed and the draft remains dirty. */ }
    }
  };
  const resetDesign = () => {
    if (!window.confirm('Reset the countertop to the default rectangle? Customer details will be kept.')) return;
    setShape('Rectangle'); setCustomPoints([]); setIsDrawingCustom(false); setLength(fromInches(120)); setDepth(fromInches(24));
    setLeftReturn(fromInches(84)); setRightReturn(fromInches(84));
    setEqualLegDepth(true); setLeftLegWidth(fromInches(24)); setRightLegWidth(fromInches(24));
    setMaterial(catalogue.data?.[0]?.name ?? ''); setQuality('Budget'); setEdgeFinish('Eased');
    setExposedEdgeMask(0); setBacksplashMask(0); setRoundedCornerMask(0); setCornerRadius('1.5'); setSinkType('None');
    setIncludeTemplate(false); setDiscountPercent('0'); setGstPercent('0');
    setSinkWidth('30'); setSinkDepth('18'); setSinkOffset('45'); setSinkOffsetY('');
  };
  const status = isPending ? 'Saving...' : dirty ? 'Unsaved changes' : hasSaved ? 'Changes saved' : job ? 'Saved job' : 'Draft — not saved';
  const cannotSave = isPending || !estimate || !materialValid || !customerName.trim();
  const downloadPdf = async () => {
    if (cannotSave || isExporting) return;
    const design = currentDesign();
    setIsExporting(true); setExportError(null);
    try {
      const { downloadEstimatePdf } = await import('../estimatePdf');
      await downloadEstimatePdf({ job: design, jobId: job?.id, draft: !job || dirty || job.lengthInches == null, extras: quoteExtras });
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'PDF download failed. Please try again.');
    } finally { setIsExporting(false); }
  };
  const rowIcons: Record<string, IconName> = { Material: 'material', Fabrication: 'tool', Installation: 'installation' };

  return <>
    {error && <p className="errors" role="alert">{error.message}</p>}
    {catalogue.isLoading && <div className="catalogue-skeleton" role="status" aria-label="Loading material catalogue"><span className="skeleton-line long" aria-hidden="true" /></div>}
    {catalogue.error && <div className="errors" role="alert">Material catalogue could not load. <button type="button" className="secondary-button" onClick={() => catalogue.refetch()}>Retry catalogue</button></div>}
    {catalogue.data && !materialValid && <p className="notice">Saved material “{material || 'Not selected'}” is not in the catalogue. Choose a valid material before saving. The original record has not been changed.</p>}
    {job && job.lengthInches === null && <p className="notice">No saved measurements yet. Adjust the layout and save.</p>}
    <form className="editor-shell reference-editor" onSubmit={handleSubmit}>
      <div className="mobile-estimate-bar">
        <div><strong>{estimate ? formatINR(total) : 'Check measurements'}</strong><small>{status}</small></div>
        <button type="submit" className="button" disabled={Boolean(cannotSave)}>{isPending ? 'Saving...' : job ? 'Save changes' : 'Save job'}</button>
      </div>
      <fieldset className="customer-bar form" disabled={isPending}>
        <legend className="sr-only">Customer details</legend>
        <h2><Icon name="customer" />Customer details</h2>
        <label><span>Customer name <span className="required-asterisk" aria-hidden="true">*</span></span>
          <input aria-label="Customer name" autoComplete="name" placeholder="e.g. Sharma kitchen" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required maxLength={200} />
        </label>
        <label>Project / Location<input placeholder="e.g. Anna Nagar, Chennai" value={projectLocation} onChange={(e) => setProjectLocation(e.target.value)} maxLength={200} /></label>
        <label>Installation area<select aria-label="Installation area" value={installationArea} onChange={(e) => setInstallationArea(e.target.value as Job['installationArea'])}><option>Kitchen</option><option>Bathroom</option><option>Other</option></select></label>
        <label>Job notes (optional)<input placeholder="e.g. L-shape kitchen with sink" value={jobNotes} onChange={(e) => setJobNotes(e.target.value)} maxLength={1000} /></label>
      </fieldset>
      <fieldset className="editor-fields rectangle-editor" disabled={isPending}>
        <div className="form rectangle-controls">
          <details className="option-section shape-section" open>
            <summary><Icon name="shape" /><span>Shape & dimensions</span><small>{shape === 'Rectangle' ? 'Rectangle' : `${shape}-shape`}</small></summary>
            <fieldset>
              <legend className="sr-only">Shape and dimensions</legend>
              <span className="control-label">Countertop shape</span>
              <div className="shape-picker" role="group" aria-label="Countertop shape">
                {(['Rectangle', 'L', 'U', 'Custom'] as Shape[]).map(option => <button type="button" key={option} className="shape-option" aria-pressed={shape === option} onClick={() => { if (option !== shape) { setShape(option); setExposedEdgeMask(0); setBacksplashMask(0); setRoundedCornerMask(0); if (option === 'Custom' && customPoints.length < 3) setIsDrawingCustom(true); else setIsDrawingCustom(false); } }}>
                  <svg viewBox="0 0 48 40" aria-hidden="true"><path d={option === 'Rectangle' ? 'M5 10H43V30H5Z' : option === 'L' ? 'M5 5H43V15H15V35H5Z' : option === 'U' ? 'M5 5H43V35H33V15H15V35H5Z' : 'M6 8H36L42 20V34H16V22H6Z'} /></svg>
                  {option === 'L' ? 'L-shape' : option === 'U' ? 'U-shape' : option}
                </button>)}
              </div>
              {shape === 'Custom' ? (
                <div className="custom-shape-controls">
                  <label className="edge-choice">
                    <input type="checkbox" checked={snapAngle} onChange={e => setSnapAngle(e.target.checked)} />
                    90° / 45° angle snap
                  </label>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setIsDrawingCustom(true);
                      setViewMode('plan');
                    }}
                  >
                    {customPoints.length >= 3 ? 'Redraw shape' : 'Draw on canvas'}
                  </button>
                </div>
              ) : (
                <>
                  <div className="dimension-grid">
                    {dimensionInputs.map(({ name, value, set }) => <fieldset key={name}>
                      <legend>{name}</legend>
                      <div className="measurement-inputs">
                        <label><span className="sr-only">{name} feet</span><div className="unit-input"><input type="number" min="0" step="1" required aria-label={`${name} feet`} aria-invalid={toInches(value) === null} aria-describedby={validationError ? 'dimensions-error' : undefined} value={value.feet} onChange={(e) => set({ ...value, feet: e.target.value })} /><span aria-hidden="true">ft</span></div></label>
                        <label><span className="sr-only">{name} inches</span><div className="unit-input"><input type="number" min="0" max="11.99" step="0.01" required aria-label={`${name} inches`} aria-invalid={toInches(value) === null} aria-describedby={validationError ? 'dimensions-error' : undefined} value={value.inches} onChange={(e) => set({ ...value, inches: e.target.value })} /><span aria-hidden="true">in</span></div></label>
                      </div>
                    </fieldset>)}
                  </div>
                  {(shape === 'L' || shape === 'U') && (
                    <label className="edge-choice">
                      <input
                        type="checkbox"
                        checked={equalLegDepth}
                        onChange={e => {
                          const nextEqual = e.target.checked;
                          setEqualLegDepth(nextEqual);
                          if (!nextEqual) {
                            setLeftLegWidth(depth);
                            setRightLegWidth(depth);
                          }
                        }}
                      />
                      Equal depth across all legs
                    </label>
                  )}
                  {(shape === 'L' || shape === 'U') && <p className="field-help">Returns include the top strip.{equalLegDepth ? ' All legs share one depth.' : ' Drag inner leg edges or edit widths below.'}</p>}
                </>
              )}
              {validationError && <p id="dimensions-error" className="errors" role="status">{validationError}</p>}
            </fieldset>
          </details>
          <details className="option-section">
            <summary><Icon name="material" /><span>Material & quality</span><small>{selectedMaterial ? `${selectedMaterial} · ${quality}` : quality}</small></summary>
            <fieldset><legend className="sr-only">Material and quality</legend>
              <label>Material<select aria-label="Material" value={selectedMaterial} aria-invalid={Boolean(catalogue.data && !materialValid)} onChange={(e) => setMaterial(e.target.value)}>{!materialValid && <option value={selectedMaterial} disabled>{selectedMaterial || 'Choose material'} — unavailable</option>}{catalogue.data?.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}</select></label>
              <label>Quality<select aria-label="Quality" value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>{(Object.keys(qualityRates) as Quality[]).map(q => <option key={q}>{q}</option>)}</select></label>
            </fieldset>
          </details>
          <details className="option-section">
            <summary><Icon name="edge" /><span>Edge finishing</span><small>{edgeFinish} · {selectedEdgeCount}</small></summary>
            <fieldset><legend className="sr-only">Exposed edges</legend>
              <p className="field-help">Leave wall edges unchecked.</p>
              <label>Edge finish<select aria-label="Edge finish" value={edgeFinish} onChange={(e) => setEdgeFinish(e.target.value as EdgeFinish)}>{(Object.keys(edgeRates) as EdgeFinish[]).map(finish => <option key={finish} value={finish}>{finish === 'Eased' ? 'Standard eased — included' : `${finish} — ₹${edgeRates[finish]}/linear ft`}</option>)}</select></label>
              <div className="edge-quick-actions">
                <button type="button" className="secondary-button" onClick={() => setExposedEdgeMask((1 << edges.length) - 1)}>Select all</button>
                <button type="button" className="secondary-button" onClick={() => setExposedEdgeMask(0)}>Clear</button>
              </div>
              <div className="edge-choices">{edges.map(edge => <label key={edge.index} className="edge-choice"><input type="checkbox" checked={Boolean(exposedEdgeMask & (1 << edge.index))} onChange={() => toggleEdge(edge.index)} />Edge {edge.index+1}: {edge.feet.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ft</label>)}</div>
            </fieldset>
          </details>
          <details className="option-section">
            <summary><Icon name="corner" /><span>Corners</span><small>{cornerEstimate?.count ?? 0} rounded</small></summary>
            <fieldset><legend className="sr-only">Rounded outside corners</legend>
              <p className="field-help">₹{cornerRate} per rounded corner.</p>
              {roundedCornerMask !== 0 && (
                <label>
                  Corner radius (in)
                  <input
                    type="number"
                    min="0.25"
                    max="24"
                    step="0.25"
                    value={cornerRadius}
                    onChange={e => setCornerRadius(e.target.value)}
                  />
                </label>
              )}
              <div className="edge-choices">{corners.map(corner => <label key={corner.index} className="edge-choice"><input type="checkbox" checked={Boolean(roundedCornerMask & (1 << corner.index))} onChange={() => toggleCorner(corner.index)} />Corner C{corner.index+1}</label>)}</div>
            </fieldset>
          </details>
          <details className="option-section">
            <summary><Icon name="sink" /><span>Sink cutout</span><small>{sinkType}</small></summary>
            <fieldset><legend className="sr-only">Sink cutout</legend>
              <label>Cutout type<select aria-label="Cutout type" value={sinkType} onChange={(e) => {
                const nextType = e.target.value as SinkType;
                if (sinkType === 'None' && nextType !== 'None' && geometry) {
                  const targetW = shape === 'Custom' ? geometry.width : dimensions.length;
                  const targetH = shape === 'Custom' ? geometry.height : dimensions.depth;
                  const sw = Math.min(30, Math.max(4, Math.floor(targetW - 2)));
                  const sd = Math.min(18, Math.max(4, Math.floor(targetH - 2)));
                  setSinkWidth(String(sw));
                  setSinkDepth(String(sd));
                  setSinkOffset(String(Math.max(1, Math.round((targetW - sw) / 2))));
                  setSinkOffsetY(String(Math.max(1, Math.round((targetH - sd) / 2))));
                }
                setSinkType(nextType);
              }}>{(Object.keys(sinkRates) as SinkType[]).map(type => <option key={type} value={type}>{type} — {formatINR(sinkRates[type])}</option>)}</select></label>
              {sinkType !== 'None' && <>
                {[{ name: 'Cutout width', value: sinkWidth, set: setSinkWidth }, { name: 'Cutout depth', value: sinkDepth, set: setSinkDepth }, { name: 'Offset from left edge', value: sinkOffset, set: setSinkOffset }].map(input => <label key={input.name}>{input.name} (in)<input type="number" min="0.01" max="12000" step="0.01" required aria-invalid={Boolean(sinkValidation)} aria-describedby={sinkValidation ? 'sink-error' : undefined} value={input.value} onChange={(e) => input.set(e.target.value)} /></label>)}
                <label>Offset from back edge (in)<input type="number" min="1" max="12000" step="0.01" placeholder="Centered" aria-invalid={Boolean(sinkValidation)} aria-describedby={sinkValidation ? 'sink-error' : undefined} value={sinkOffsetY} onChange={(e) => setSinkOffsetY(e.target.value)} /></label>
              </>}
              {sinkValidation && <p id="sink-error" className="errors" role="status">{sinkValidation}</p>}
            </fieldset>
          </details>
          <details className="option-section">
            <summary><Icon name="info" /><span>Backsplash & quote options</span><small>{selectedBacksplashCount > 0 ? `${selectedBacksplashCount} splash` : includeTemplate ? 'Template' : 'Standard'}</small></summary>
            <fieldset><legend className="sr-only">Backsplash and quote options</legend>
              <p className="field-help">4" Backsplash (₹{backsplashRate}/linear ft) along wall edges.</p>
              <div className="edge-choices">{edges.map(edge => <label key={edge.index} className="edge-choice"><input type="checkbox" checked={Boolean(backsplashMask & (1 << edge.index))} onChange={() => toggleBacksplash(edge.index)} />Edge {edge.index+1}: {edge.feet.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ft</label>)}</div>
              <label className="edge-choice"><input type="checkbox" checked={includeTemplate} onChange={(e) => setIncludeTemplate(e.target.checked)} />Include site template ({formatINR(templateRate)})</label>
              <div className="measurement-inputs">
                <label>Discount (%)<input type="number" min="0" max="100" step="1" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} /></label>
                <label>GST (%)<input type="number" min="0" max="100" step="1" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} /></label>
              </div>
            </fieldset>
          </details>
        </div>
        <div className="workbench-main">
          <section className="drawing-panel" aria-label="Countertop drawing, slab layout, and quote summary">
            <div className="panel-heading">
              <div className="view-tabs" role="group" aria-label="Workspace view">
                <button type="button" aria-pressed={viewMode === 'plan'} onClick={() => setViewMode('plan')}>1. Plan view</button>
                <button type="button" aria-pressed={viewMode === 'slab'} onClick={() => setViewMode('slab')}>2. Slab layout</button>
                <button type="button" aria-pressed={viewMode === 'quote'} onClick={() => setViewMode('quote')}>3. Quote summary</button>
              </div>
              {viewMode !== 'quote' && (
                <div className="panel-heading-actions">
                  <div className="unit-toggle" role="group" aria-label="Drawing display units">
                    <button type="button" aria-label="Feet and inches" aria-pressed={!metric} onClick={() => setMetric(false)}>ft / in</button>
                    <button type="button" aria-label="Meters" aria-pressed={metric} onClick={() => setMetric(true)}>m</button>
                  </div>
                  {viewMode === 'plan' && (
                    <button
                      type="button"
                      className="secondary-button icon-only-button"
                      aria-label="Reset countertop"
                      title="Reset countertop"
                      onClick={resetDesign}
                    >
                      <Icon name="reset" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {viewMode === 'quote' ? (
              <div className="quote-summary-view">
                <div className="quote-summary-head">
                  <div>
                    <h2>Quote estimate <span className="estimate-info" title="Provisional pricing. Final rates require shop confirmation."><Icon name="info" /></span></h2>
                    <strong className="quote-summary-total">{estimate ? formatINR(total) : 'Check measurements'}</strong>
                  </div>
                  <span className={dirty ? 'save-status is-dirty' : 'save-status'} role="status">{status}</span>
                </div>

                <section className="rectangle-estimate" aria-labelledby="estimate-title">
                  <details className="price-breakdown" open><summary><h3 id="estimate-title">Price breakdown</h3></summary>
                  {estimate ? <div className="estimate-table-scroll" role="region" aria-label="Itemized estimate" tabIndex={0}><table>
                    <caption className="sr-only">{selectedMaterial}, {quality}, {estimate.area.toLocaleString('en-IN', { maximumFractionDigits: 4 })} square feet</caption>
                    <thead className="sr-only"><tr><th scope="col">Item</th><th scope="col">Rate</th><th scope="col">Amount</th></tr></thead>
                    <tbody>{estimate.lines.map(line => <tr key={line.label}><th scope="row"><span className="quote-item"><Icon name={rowIcons[line.label]} /><span>{line.label}{line.label === 'Material' && <small>({selectedMaterial} / {quality})</small>}</span></span></th><td>{formatINR(line.rate)}<small>/sq ft</small></td><td>{formatINR(line.amount)}</td></tr>)}
                      {edgeEstimate && <tr><th scope="row"><span className="quote-item"><Icon name="edge" /><span>Edges <small>({edgeFinish}, {edgeEstimate.feet.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ft)</small></span></span></th><td>{formatINR(edgeEstimate.rate)}<small>/ft</small></td><td>{formatINR(edgeEstimate.amount)}</td></tr>}
                      {backsplashEstimate && backsplashEstimate.feet > 0 && <tr><th scope="row"><span className="quote-item"><Icon name="edge" /><span>4" Backsplash <small>({backsplashEstimate.feet.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ft)</small></span></span></th><td>{formatINR(backsplashEstimate.rate)}<small>/ft</small></td><td>{formatINR(backsplashEstimate.amount)}</td></tr>}
                      {cornerEstimate && <tr><th scope="row"><span className="quote-item"><Icon name="corner" /><span>Corners <small>({cornerEstimate.count} rounded)</small></span></span></th><td>{formatINR(cornerEstimate.rate)}<small>/corner</small></td><td>{formatINR(cornerEstimate.amount)}</td></tr>}
                      <tr><th scope="row"><span className="quote-item"><Icon name="sink" /><span>Sink cutout<small>{sinkType}</small></span></span></th><td>{sinkType === 'None' ? 'Not selected' : '1 cutout'}</td><td>{formatINR(sinkRates[sinkType])}</td></tr>
                      {pricing && pricing.template > 0 && <tr><th scope="row"><span className="quote-item"><Icon name="tool" /><span>Template</span></span></th><td>1 visit</td><td>{formatINR(pricing.template)}</td></tr>}
                      {pricing && pricing.discountAmount > 0 && <tr><th scope="row"><span className="quote-item"><span>Discount <small>({pricing.discountPercent}%)</small></span></span></th><td>—</td><td>-{formatINR(pricing.discountAmount)}</td></tr>}
                      {pricing && pricing.gstAmount > 0 && <tr><th scope="row"><span className="quote-item"><span>GST <small>({pricing.gstPercent}%)</small></span></span></th><td>—</td><td>{formatINR(pricing.gstAmount)}</td></tr>}
                    </tbody>
                  </table></div> : <p className="errors">{validationError || sinkValidation || 'Enter valid measurements to see an estimate.'}</p>}
                  </details>
                  <div className="quote-total"><span>Total estimate</span><strong>{estimate ? formatINR(total) : '—'}</strong></div>
                  {estimate && pricing && <p className="quote-deposit">50% Deposit on approval: <strong>{formatINR(pricing.depositAmount)}</strong></p>}
                </section>
                <p className="quote-footnote">Provisional INR pricing. Final rates require shop confirmation.</p>
                <div className="quote-summary-actions">
                  <Link className="secondary-button" to="/">{job ? 'Back to jobs' : 'Cancel'}</Link>
                  <button type="button" className="secondary-button" disabled={Boolean(cannotSave) || isExporting} aria-busy={isExporting} onClick={downloadPdf}><Icon name="download" />{isExporting ? 'Preparing PDF...' : 'Download PDF'}</button>
                  <button type="submit" className="button" disabled={Boolean(cannotSave)}><Icon name="check" />{isPending ? 'Saving...' : job ? 'Save changes' : 'Save job'}</button>
                </div>
                {exportError && <p className="errors pdf-export-error" role="alert">{exportError}</p>}
                {!customerName.trim() && <p className="field-help">Enter a customer name to save or download.</p>}
              </div>
            ) : shape === 'Custom' && (isDrawingCustom || customPoints.length < 3) && viewMode === 'plan' ? (
              <CustomDrawCanvas
                points={customPoints}
                metric={metric}
                snapAngle={snapAngle}
                onChange={setCustomPoints}
                onFinish={pts => {
                  setCustomPoints(normalizePolygon(pts));
                  setIsDrawingCustom(false);
                }}
              />
            ) : geometry ? (
              viewMode === 'plan' ? (
                <CounterPlan
                  geometry={geometry}
                  dimensions={dimensions}
                  metric={metric}
                  edgeMask={exposedEdgeMask}
                  backsplashMask={backsplashMask}
                  cornerMask={roundedCornerMask}
                  cornerRadius={effectiveCornerRadius}
                  sink={sinkType !== 'None' && !sinkValidation ? sink : null}
                  disabled={isPending}
                  onEdge={toggleEdge}
                  onCorner={toggleCorner}
                  onDimensionChange={handleDimensionChange}
                  onCornerRadiusChange={r => setCornerRadius(String(r))}
                  onSinkChange={handleSinkChange}
                  onCustomVertexChange={(idx, pt) => {
                    const next = [...geometry.points];
                    next[idx] = pt;
                    setCustomPoints(next);
                  }}
                />
              ) : (
                <SlabLayout dimensions={dimensions} material={selectedMaterial} metric={metric} />
              )
            ) : (
              <p className="preview-empty">Enter valid measurements to see the drawing.</p>
            )}
          </section>

          {viewMode !== 'quote' && (
            <>
              <dl className="drawing-facts">
                <div><dt><Icon name="rectangle" />Shape</dt><dd>{shape === 'Rectangle' ? shape : `${shape}-shape`}</dd></div>
                <div><dt><Icon name="installation" />Billable area</dt><dd>{geometry ? `${geometry.area.toLocaleString('en-IN', { maximumFractionDigits: 2 })} sq ft` : '—'}</dd></div>
                <div><dt><Icon name="corner" />Exposed edges</dt><dd>{edgeEstimate ? `${edgeEstimate.feet.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ft` : '—'}</dd></div>
                <div><dt><Icon name="corner" />Corners</dt><dd>{cornerEstimate?.count ? `${cornerEstimate.count} (${effectiveCornerRadius} in)` : 0}</dd></div>
                <div><dt><Icon name="sink" />Sink cutouts</dt><dd>{sinkType === 'None' ? 0 : 1}</dd></div>
              </dl>

              <div className="live-quote-bar">
                <div className="live-quote-info">
                  <span className="live-quote-label">Live estimate</span>
                  <strong className="live-quote-total">{estimate ? formatINR(total) : 'Check measurements'}</strong>
                  <span className={dirty ? 'save-status is-dirty' : 'save-status'} role="status">{status}</span>
                </div>
                <div className="live-quote-actions">
                  <button type="button" className="secondary-button" onClick={() => setViewMode('quote')}>Review quote →</button>
                  <button type="submit" className="button" disabled={Boolean(cannotSave)}><Icon name="check" />{isPending ? 'Saving...' : job ? 'Save changes' : 'Save job'}</button>
                </div>
              </div>
            </>
          )}
        </div>
      </fieldset>
    </form>
    <dialog ref={leaveDialog} className="leave-dialog" aria-labelledby="leave-title" onCancel={event => { event.preventDefault(); if (!isPending && blocker.state === 'blocked') blocker.reset(); }}><h2 id="leave-title">{isPending ? 'Saving your job' : 'Leave without saving?'}</h2><p>{isPending ? 'Wait for saving to finish before leaving.' : 'Your changes will be lost. Stay to save your design, or discard changes and leave.'}</p><div className="dialog-actions"><button type="button" className="button" autoFocus onClick={() => { if (blocker.state === 'blocked') blocker.reset(); }}>Stay here</button><button type="button" className="secondary-button" disabled={isPending} onClick={() => { if (blocker.state === 'blocked') blocker.proceed(); }}>Discard and leave</button></div></dialog>
  </>;
}
