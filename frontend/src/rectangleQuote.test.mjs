// Run in the web container: node src/rectangleQuote.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('./rectangleQuote.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { toInches, fromInches, rectangleQuote, counterGeometry, quoteArea, shapeError, counterEdges, edgeQuote, outsideCorners, cornerQuote, sinkError, sinkRates } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
assert.deepEqual(fromInches(120.5), { feet: '10', inches: '0.5' });
assert.deepEqual(fromInches(23.99), { feet: '1', inches: '11.99' });
assert.equal(toInches(fromInches(30.5)), 30.5);

const budget = rectangleQuote(120, 24, 'Budget');
assert.equal(budget.area, 20);
assert.deepEqual(budget.lines.map(line => line.amount), [1600, 200, 400]);
assert.equal(budget.total, 2200);
assert.equal(rectangleQuote(120, 24, 'Mid-range').total, 3400);
assert.equal(rectangleQuote(120, 24, 'Premium').total, 4600);
assert.equal(toInches({ feet: '2', inches: '6.5' }), 30.5);
assert.equal(toInches({ feet: '0', inches: '6' }), 6);
for (const measurement of [
  { feet: '', inches: '0' }, { feet: '1', inches: '' },
  { feet: '-1', inches: '0' }, { feet: '1.5', inches: '0' },
  { feet: '1', inches: '12' }, { feet: '0', inches: '0' },
  { feet: 'Infinity', inches: '0' }, { feet: 'abc', inches: '0' },
]) assert.equal(toInches(measurement), null);
const fractional = rectangleQuote(30.5, 18.25, 'Budget');
assert.equal(fractional.area, 30.5 * 18.25 / 144);
assert.equal(fractional.total, Math.round(fractional.lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100);
for (const [shape, leftReturn, rightReturn, area] of [
  ['Rectangle', null, null, 20], ['L', 84, null, 30], ['U', 84, 84, 40], ['U', 84, 60, 36],
]) {
  const d = { shape, length: 120, depth: 24, leftReturn, rightReturn };
  const g = counterGeometry(d);
  assert.equal(g.area, area);
  assert.equal(quoteArea(g.area, 'Budget').total, area * 110);
  // Independently compare the rendered polygon's shoelace area with the billable area.
  const polygonArea = Math.abs(g.points.reduce((sum, a, i) => {
    const b = g.points[(i+1)%g.points.length];
    return sum+a[0]*b[1]-b[0]*a[1];
  }, 0)) / 288;
  assert.equal(polygonArea, area);
}
for (const d of [
  { shape: 'L', length: 120, depth: 24, leftReturn: 24, rightReturn: null },
  { shape: 'U', length: 48, depth: 24, leftReturn: 84, rightReturn: 84 },
  { shape: 'U', length: 120, depth: 24, leftReturn: 84, rightReturn: null },
  { shape: 'L', length: 24, depth: 24, leftReturn: 84, rightReturn: null },
]) {
  assert.ok(shapeError(d));
  assert.throws(() => counterGeometry(d));
}
console.log('Counter checks passed: rectangle/L/U and unequal returns, polygon areas, all tiers, conversion, and invalid layouts.');
const rectanglePoints = counterGeometry({ shape: 'Rectangle', length: 120, depth: 24, leftReturn: null, rightReturn: null }).points;
assert.deepEqual(counterEdges(rectanglePoints).map(e => e.feet), [10, 2, 10, 2]);
assert.deepEqual(edgeQuote(rectanglePoints, 1, 'Bevel'), { feet: 10, rate: 50, amount: 500 });
assert.equal(budget.total + edgeQuote(rectanglePoints, 1, 'Bevel').amount, 2700);
assert.equal(edgeQuote(rectanglePoints, 15, 'Bullnose').amount, 2400);
assert.equal(edgeQuote(rectanglePoints, 0, 'Bullnose').amount, 0);
assert.equal(edgeQuote(rectanglePoints, 15, 'Eased').amount, 0);
const resized = counterGeometry({ shape: 'Rectangle', length: 60, depth: 24, leftReturn: null, rightReturn: null }).points;
assert.equal(edgeQuote(resized, 1, 'Bevel').amount, 250);
const lPoints = counterGeometry({ shape: 'L', length: 120, depth: 24, leftReturn: 84, rightReturn: null }).points;
assert.deepEqual(counterEdges(lPoints).map(e => e.feet), [10, 2, 8, 5, 2, 7]);
assert.equal(edgeQuote(lPoints, (1 << 2) | (1 << 3), 'Bevel').amount, 650);
const uPoints = counterGeometry({ shape: 'U', length: 120, depth: 24, leftReturn: 84, rightReturn: 60 }).points;
assert.deepEqual(counterEdges(uPoints).map(e => e.feet), [10, 5, 2, 3, 6, 5, 2, 7]);
assert.equal(edgeQuote(uPoints, 255, 'Bevel').amount, 2000);
console.log('Edge checks passed: segment lengths, selections, all finishes, resize, L/U edges, and combined total.');
assert.deepEqual(outsideCorners(rectanglePoints).map(c => c.index), [0,1,2,3]);
assert.deepEqual(outsideCorners(lPoints).map(c => c.index), [0,1,2,3,4,5]);
assert.deepEqual(outsideCorners(lPoints).filter(c => c.outside).map(c => c.index), [0,1,2,4,5]);
assert.deepEqual(outsideCorners(uPoints).map(c => c.index), [0,1,2,3,4,5,6,7]);
assert.deepEqual(outsideCorners(uPoints).filter(c => c.outside).map(c => c.index), [0,1,2,3,6,7]);
assert.deepEqual(cornerQuote(rectanglePoints, 3), { count: 2, rate: 150, amount: 300 });
assert.equal(cornerQuote(rectanglePoints, 0).amount, 0);
assert.equal(cornerQuote(rectanglePoints, 15).amount, 600);
assert.equal(cornerQuote(lPoints, 1 << 3).amount, 150);
assert.equal(cornerQuote(uPoints, (1 << 4) | (1 << 5)).amount, 300);
assert.equal(cornerQuote(lPoints, 55).amount, 750);
assert.equal(cornerQuote(uPoints, 207).amount, 900);
assert.equal(budget.total + edgeQuote(rectanglePoints, 1, 'Bevel').amount + cornerQuote(rectanglePoints, 3).amount, 3000);
console.log('Corner checks passed: outside eligibility, excluded inside vertices, per-corner charges, and INR 3000 combined example.');
const validSink = { type: 'Undermount', width: 30, depth: 18, offset: 45 };
assert.equal(sinkError(validSink, 120, 24), null);
assert.equal(sinkError({ ...validSink, type: 'Drop-in' }, 120, 24), null);
assert.equal(sinkError({ type: 'None', width: null, depth: null, offset: null }, 24, 24), null);
for (const invalid of [
  { width: null }, { depth: 0 }, { width: NaN }, { offset: 0 },
  { offset: 91 }, { depth: 23 }, { width: 12001 },
]) assert.ok(sinkError({ ...validSink, ...invalid }, 120, 24));
assert.equal(sinkError({ ...validSink, width: 118, depth: 22, offset: 1 }, 120, 24), null);
assert.ok(sinkError(validSink, 60, 24));
assert.equal(3000 + sinkRates.Undermount, 4000);
assert.equal(3000 + sinkRates['Drop-in'], 3500);
assert.equal(budget.area, 20); // Billable area does not subtract the sink opening.
console.log('Sink checks passed: fit, boundary clearance, invalid values, resize rejection, flat charges, and INR 4000 example.');
