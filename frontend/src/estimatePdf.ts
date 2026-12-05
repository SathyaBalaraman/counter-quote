import { jsPDF } from 'jspdf';
import type { NewJob } from './api';
import { backsplashRate, counterEdges, formatINR, fromInches, outsideCorners, parseCustomPoints, quoteCounter, sinkError, sinkRates, templateRate, type QuoteExtras } from './rectangleQuote';
import regularFontUrl from './assets/fonts/NotoSans-Regular.ttf?url';
import boldFontUrl from './assets/fonts/NotoSans-Bold.ttf?url';

type ExportInput = { job: NewJob; jobId?: number; draft: boolean; extras?: QuoteExtras };
let fonts: Promise<string[]> | undefined;
const clean = (value: string) => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
const measure = (inches: number) => { const m = fromInches(inches); return `${m.feet} ft ${m.inches} in`; };

async function loadFont(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('The PDF font could not load. Please try again.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i+32768));
  return btoa(binary);
}

export async function downloadEstimatePdf({ job, jobId, draft, extras = {} }: ExportInput): Promise<void> {
  if (!job.customerName.trim() || job.lengthInches == null || job.depthInches == null) throw new Error('Enter a customer name and valid dimensions before downloading.');
  const customPoints = job.shape === 'Custom' ? parseCustomPoints(job.customPointsJson) : null;
  const dimensions = { shape: job.shape, length: job.lengthInches, depth: job.depthInches, leftReturn: job.leftReturnInches, rightReturn: job.rightReturnInches, leftLegWidth: job.leftLegWidthInches ?? null, rightLegWidth: job.rightLegWidthInches ?? null, customPoints };
  const sink = { type: job.sinkType, width: job.sinkWidthInches, depth: job.sinkDepthInches, offset: job.sinkOffsetInches, offsetY: job.sinkOffsetYInches ?? null };
  const invalidSink = sinkError(sink, dimensions);
  if (invalidSink) throw new Error(invalidSink);
  const quote = quoteCounter(dimensions, job.quality, job.edgeFinish, job.exposedEdgeMask, job.roundedCornerMask, job.sinkType, extras);
  fonts ??= Promise.all([loadFont(regularFontUrl), loadFont(boldFontUrl)]).catch(error => { fonts = undefined; throw error; });
  const [regular, bold] = await fonts;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS('NotoSans-Regular.ttf', regular);
  doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
  doc.addFileToVFS('NotoSans-Bold.ttf', bold);
  doc.addFont('NotoSans-Bold.ttf', 'NotoSans', 'bold');
  doc.setProperties({ title: `Countertop estimate - ${clean(job.customerName)}`, subject: 'Counter Quote provisional INR estimate', creator: 'Counter Quote' });
  const ink = '#24332d', muted = '#52616a', green = '#145b37', rule = '#d8dee1';
  const left = 16, right = 194, width = right-left;
  let y = 20;
  const font = (size = 10, weight: 'normal' | 'bold' = 'normal', color = ink) => { doc.setFont('NotoSans', weight); doc.setFontSize(size); doc.setTextColor(color); };
  const ensure = (height: number) => {
    if (y+height <= 276) return false;
    doc.addPage(); y = 20;
    font(9, 'bold', green); doc.text('Counter Quote / Estimate continued', left, 12);
    return true;
  };
  const text = (value: string, size = 9, color = ink) => {
    font(size, 'normal', color);
    const lines: string[] = doc.splitTextToSize(clean(value), width);
    for (const line of lines) { ensure(4.5); font(size, 'normal', color); doc.text(line, left, y); y += 4.5; }
  };
  const heading = (value: string) => { ensure(14); font(11, 'bold'); doc.text(value, left, y); y += 8; };

  doc.setFillColor(green); doc.rect(left, 15, 3, 11, 'F');
  font(19, 'bold', green); doc.text('Counter Quote', left+8, 23);
  font(9, 'normal', muted); doc.text(new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date()), right, 21, { align: 'right' });
  y = 35; font(15, 'bold'); doc.text('Countertop estimate', left, y); y += 7;
  text(`${jobId ? `Job #${jobId}` : 'New job'} / ${draft ? 'DRAFT - current unsaved design' : 'Saved design - current demo rates'}`, 9, muted);
  y += 5;
  heading('Customer details');
  text(`Customer: ${job.customerName}`);
  if (job.projectLocation) text(`Project / Location: ${job.projectLocation}`);
  text(`Installation area: ${job.installationArea}`);
  text(`Material: ${job.material} / Quality: ${job.quality}`);
  y += 5;

  ensure(84);
  heading('Countertop plan');
  const planTop = y;
  doc.setDrawColor(rule); doc.setFillColor('#fafbf9'); doc.roundedRect(left, planTop, width, 58, 2, 2, 'FD');
  const planWidth = quote.geometry.width || dimensions.length;
  const scale = Math.min(145 / planWidth, 34 / quote.geometry.height);
  const px = left + (width - planWidth * scale) / 2;
  const py = planTop+13+(34-quote.geometry.height*scale)/2;
  const points = quote.geometry.points;
  doc.setFillColor('#deedd9'); doc.setDrawColor(green); doc.setLineWidth(0.4);
  doc.lines(points.map((point, index) => {
    const next = points[(index+1)%points.length];
    return [(next[0]-point[0])*scale, (next[1]-point[1])*scale];
  }), px, py, [1,1], 'FD', true);
  for (const edge of counterEdges(points)) {
    if (!(job.exposedEdgeMask & (1 << edge.index))) continue;
    doc.setDrawColor(green); doc.setLineWidth(1);
    doc.line(px+edge.start[0]*scale, py+edge.start[1]*scale, px+edge.end[0]*scale, py+edge.end[1]*scale);
    font(6, 'bold', green); doc.text(`E${edge.index+1}`, px+(edge.start[0]+edge.end[0])*scale/2, py+(edge.start[1]+edge.end[1])*scale/2-2, { align: 'center' });
  }
  doc.setLineWidth(0.35);
  for (const corner of outsideCorners(points)) {
    const selected = Boolean(job.roundedCornerMask & (1 << corner.index));
    doc.setFillColor(selected ? green : '#ffffff');
    doc.circle(px+corner.point[0]*scale, py+corner.point[1]*scale, 1.2, 'FD');
  }
  if (job.sinkType !== 'None') {
    const sinkY = job.sinkOffsetYInches ?? (dimensions.depth - job.sinkDepthInches!) / 2;
    doc.setFillColor('#ffffff'); doc.setDrawColor(muted); doc.setLineWidth(0.3);
    doc.rect(px+job.sinkOffsetInches!*scale, py+sinkY*scale, job.sinkWidthInches!*scale, job.sinkDepthInches!*scale, 'FD');
  }
  font(8, 'normal'); doc.text(`${job.shape === 'Rectangle' ? 'Length' : 'Width'}: ${measure(dimensions.length)}`, 105, planTop+8, { align: 'center' });
  font(7, 'normal', muted); doc.text(`Depth: ${measure(dimensions.depth)} / Scaled to fit`, 105, planTop+54, { align: 'center' });
  y = planTop+65;
  if (job.shape === 'L' || job.shape === 'U') text(`Overall returns: left ${measure(job.leftReturnInches!)}${job.shape === 'U' ? ` / right ${measure(job.rightReturnInches!)}` : ''}`, 8, muted);
  text(`Shape: ${job.shape === 'Rectangle' ? 'Rectangle' : job.shape === 'Custom' ? 'Custom' : `${job.shape}-shape`} / Billable area: ${quote.base.area.toLocaleString('en-IN', { maximumFractionDigits: 4 })} sq ft`, 9);
  y += 5;

  const rows = [
    ...quote.base.lines.map(line => ({ name: line.label, quantity: `${quote.base.area.toLocaleString('en-IN', { maximumFractionDigits: 4 })} sq ft`, rate: `${formatINR(line.rate)}/sq ft`, amount: line.amount })),
    { name: `${job.edgeFinish} edges`, quantity: `${quote.edge.feet.toLocaleString('en-IN', { maximumFractionDigits: 3 })} linear ft`, rate: `${formatINR(quote.edge.rate)}/ft`, amount: quote.edge.amount },
    ...(quote.backsplash.feet > 0 ? [{ name: '4" Backsplash', quantity: `${quote.backsplash.feet.toLocaleString('en-IN', { maximumFractionDigits: 3 })} linear ft`, rate: `${formatINR(backsplashRate)}/ft`, amount: quote.backsplash.amount }] : []),
    { name: 'Rounded corners', quantity: quote.corners.count > 0 ? `${quote.corners.count} selected (${job.cornerRadiusInches ?? 1.5} in)` : '0 selected', rate: `${formatINR(quote.corners.rate)}/corner`, amount: quote.corners.amount },
    { name: 'Sink cutout', quantity: job.sinkType, rate: job.sinkType === 'None' ? 'Not selected' : '1 cutout', amount: sinkRates[job.sinkType] },
    ...(quote.template > 0 ? [{ name: 'Template', quantity: '1 visit', rate: formatINR(templateRate), amount: quote.template }] : []),
  ];
  const tableHeader = () => {
    ensure(18); font(10, 'bold'); doc.text('Price breakdown', left, y); y += 7;
    doc.setFillColor('#eff3ed'); doc.rect(left, y-4, width, 8, 'F'); font(8, 'bold', muted);
    doc.text('Item', left+2, y+1); doc.text('Quantity / option', 78, y+1); doc.text('Rate', 125, y+1); doc.text('Amount', right-2, y+1, { align: 'right' }); y += 10;
  };
  tableHeader();
  for (const row of rows) {
    if (ensure(8)) tableHeader();
    font(8); doc.text(row.name, left+2, y); doc.text(row.quantity, 78, y); doc.text(row.rate, 125, y); doc.text(formatINR(row.amount), right-2, y, { align: 'right' });
    doc.setDrawColor(rule); doc.setLineWidth(0.2); doc.line(left, y+3, right, y+3); y += 8;
  }
  if (quote.discountAmount > 0 || quote.gstAmount > 0) {
    ensure(12);
    font(8, 'normal', muted);
    doc.text('Subtotal', left + 2, y);
    doc.text(formatINR(quote.subtotal), right - 2, y, { align: 'right' });
    y += 6;
    if (quote.discountAmount > 0) {
      doc.text(`Discount (${quote.discountPercent}%)`, left + 2, y);
      doc.text(`-${formatINR(quote.discountAmount)}`, right - 2, y, { align: 'right' });
      y += 6;
    }
    if (quote.gstAmount > 0) {
      doc.text(`GST (${quote.gstPercent}%)`, left + 2, y);
      doc.text(formatINR(quote.gstAmount), right - 2, y, { align: 'right' });
      y += 6;
    }
  }
  ensure(22); doc.setFillColor('#e5f2e1'); doc.roundedRect(left, y-2, width, 12, 2, 2, 'F');
  font(11, 'bold', green); doc.text('Total estimate', left+4, y+6); doc.text(formatINR(quote.total), right-4, y+6, { align: 'right' }); y += 15;
  font(8, 'bold', muted); doc.text(`50% Deposit due on approval: ${formatINR(quote.depositAmount)}`, left + 2, y); y += 7;
  if (job.sinkType !== 'None') text(`Sink cutout: ${measure(job.sinkWidthInches!)} x ${measure(job.sinkDepthInches!)}; left offset ${measure(job.sinkOffsetInches!)}.`, 8, muted);
  if (job.jobNotes.trim()) { y += 3; text(`Job notes: ${job.jobNotes}`, 9); }
  y += 2;
  const conditions = 'Provisional INR estimate. Shop must confirm measurements, clearances and rates. Gross area includes cutouts; corners are schematic. Export does not save changes.';
  font(8); ensure(doc.splitTextToSize(conditions, width).length * 4.5 + 18);
  text(conditions, 8, muted);
  y += 6;
  doc.setDrawColor(rule); doc.setLineWidth(0.3);
  doc.line(left, y + 6, left + 75, y + 6);
  doc.line(right - 55, y + 6, right, y + 6);
  font(8, 'normal', muted);
  doc.text('Customer signature', left, y + 11);
  doc.text('Date', right - 55, y + 11);
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setDrawColor(rule); doc.line(left, 283, right, 283); font(8, 'normal', muted);
    doc.text('Counter Quote / Provisional estimate', left, 289); doc.text(`${page} / ${pages}`, right, 289, { align: 'right' });
  }
  const safeName = job.customerName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 60) || 'customer';
  doc.save(`counter-quote-${jobId ? `${jobId}-` : ''}${safeName}${draft ? '-draft' : ''}.pdf`);
}
