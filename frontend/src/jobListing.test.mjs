import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const folder = mkdtempSync(join(tmpdir(), 'counterquote-listing-'));
try {
  for (const name of ['rectangleQuote', 'jobListing']) {
    const source = readFileSync(new URL(`./${name}.ts`, import.meta.url), 'utf8');
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText.replace("'./rectangleQuote'", "'./rectangleQuote.mjs'");
    writeFileSync(join(folder, `${name}.mjs`), compiled);
  }
  const { summarizeJob, filterAndSortJobs } = await import(pathToFileURL(join(folder, 'jobListing.mjs')));
  const materials = [{ id: 1, name: 'Granite' }, { id: 2, name: 'Quartz' }, { id: 3, name: 'Marble' }];
  const basic = { id: 1, customerName: 'Sharma kitchen', material: 'Granite', quality: 'Budget', shape: 'Rectangle', lengthInches: 120, depthInches: 24, leftReturnInches: null, rightReturnInches: null, edgeFinish: 'Eased', exposedEdgeMask: 0, roundedCornerMask: 0, sinkType: 'None', sinkWidthInches: null, sinkDepthInches: null, sinkOffsetInches: null, createdDate: '2026-01-01T00:00:00Z', updatedDate: null, estimatedPrice: null };
  assert.equal(summarizeJob(basic, materials).price, 2200);
  assert.equal(summarizeJob(basic, materials).priceKind, 'current');
  assert.equal(summarizeJob({ ...basic, estimatedPrice: 2100 }, materials).price, 2100);
  assert.equal(summarizeJob({ ...basic, estimatedPrice: 2100 }, materials).priceKind, 'saved');
  assert.equal(summarizeJob({ ...basic, edgeFinish: 'Bevel', exposedEdgeMask: 1, roundedCornerMask: 3, sinkType: 'Undermount', sinkWidthInches: 30, sinkDepthInches: 18, sinkOffsetInches: 45 }, materials).price, 4000);
  for (const patch of [{ material: 'string' }, { lengthInches: null }, { quality: 'Unknown' }, { quality: 'toString' }, { edgeFinish: 'Unknown' }, { roundedCornerMask: 16 }, { lengthInches: NaN }, { sinkType: 'Undermount' }]) assert.equal(summarizeJob({ ...basic, ...patch }, materials).price, null);
  const jobs = [basic, { ...basic, id: 2, customerName: 'Sharma island', material: 'Quartz', shape: 'L', leftReturnInches: 84, updatedDate: '2026-03-01T00:00:00Z' }, { ...basic, id: 3, customerName: 'Patel counter', shape: 'U', leftReturnInches: 84, rightReturnInches: 60, estimatedPrice: 9000, updatedDate: '2026-02-01T00:00:00Z' }, { ...basic, id: 4, material: 'string' }];
  const filters = { search: '', material: '', shape: '', sort: 'recent' };
  const ids = options => filterAndSortJobs(jobs, materials, { ...filters, ...options }).map(row => row.job.id);
  assert.deepEqual(ids({ search: 'SHARMA', material: 'Quartz', shape: 'L' }), [2]);
  assert.deepEqual(ids({ search: '#002' }), [2]);
  assert.deepEqual(ids({ search: 'Patel', shape: 'Rectangle' }), []);
  assert.deepEqual(ids({ material: '__invalid' }), [4]);
  assert.deepEqual(ids({ sort: 'highest' }), [3,2,1,4]);
  assert.deepEqual(ids({ sort: 'lowest' }), [1,2,3,4]);
  assert.deepEqual(ids({ sort: 'recent' }), [2,3,4,1]);
  assert.deepEqual(ids({ sort: 'oldest' }), [4,1,3,2]);
  assert.equal(summarizeJob(jobs[1], materials).geometry.area, 30);
  assert.equal(summarizeJob(jobs[2], materials).geometry.area, 36);
  console.log('Job listing checks passed: saved/current price semantics, shared pricing, legacy handling, geometry, combined filters, IDs, and all sorts.');
} finally { rmSync(folder, { recursive: true, force: true }); }
