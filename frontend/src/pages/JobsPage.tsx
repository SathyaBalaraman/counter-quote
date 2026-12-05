import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createJob, deleteJob, getJobs, getMaterials, type Job } from '../api';
import { filterAndSortJobs, jobStatus, summarizeJob } from '../jobListing';
import { formatINR } from '../rectangleQuote';

const PAGE_SIZE = 10;

function displayDate(value?: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(value));
}

function PlaceholderShape({ shape }: { shape: string }) {
  if (shape === 'L') {
    return (
      <svg className="shape-thumbnail is-placeholder" viewBox="0 0 48 34" aria-hidden="true">
        <polygon points="6,4 22,4 22,18 42,18 42,30 6,30" />
      </svg>
    );
  }
  if (shape === 'U') {
    return (
      <svg className="shape-thumbnail is-placeholder" viewBox="0 0 48 34" aria-hidden="true">
        <polygon points="6,4 18,4 18,20 30,20 30,4 42,4 42,30 6,30" />
      </svg>
    );
  }
  return (
    <svg className="shape-thumbnail is-placeholder" viewBox="0 0 48 34" aria-hidden="true">
      <rect x="6" y="7" width="36" height="20" rx="1" />
    </svg>
  );
}

export function JobsPage() {
  const queryClient = useQueryClient();
  const jobsQuery = useQuery({ queryKey: ['jobs'], queryFn: getJobs });
  const materialsQuery = useQuery({ queryKey: ['materials'], queryFn: getMaterials });
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [jobToDelete, setJobToDelete] = useState<Job | null>(null);
  const [exportingJobId, setExportingJobId] = useState<number | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const filterWrapRef = useRef<HTMLDivElement>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteJob(id),
    onSuccess: async () => {
      setJobToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (source: Job) => createJob({
      customerName: `${source.customerName || 'Job'} (Copy)`.slice(0, 200),
      projectLocation: source.projectLocation,
      installationArea: source.installationArea,
      jobNotes: source.jobNotes,
      material: source.material,
      estimatedPrice: source.estimatedPrice ?? null,
      quality: source.quality,
      lengthInches: source.lengthInches,
      depthInches: source.depthInches,
      shape: source.shape,
      customPointsJson: source.customPointsJson ?? null,
      leftReturnInches: source.leftReturnInches,
      rightReturnInches: source.rightReturnInches,
      leftLegWidthInches: source.leftLegWidthInches ?? null,
      rightLegWidthInches: source.rightLegWidthInches ?? null,
      edgeFinish: source.edgeFinish,
      exposedEdgeMask: source.exposedEdgeMask,
      backsplashMask: source.backsplashMask ?? 0,
      roundedCornerMask: source.roundedCornerMask,
      cornerRadiusInches: source.cornerRadiusInches ?? null,
      includeTemplate: source.includeTemplate ?? false,
      discountPercent: source.discountPercent ?? 0,
      gstPercent: source.gstPercent ?? 0,
      sinkType: source.sinkType,
      sinkWidthInches: source.sinkWidthInches,
      sinkDepthInches: source.sinkDepthInches,
      sinkOffsetInches: source.sinkOffsetInches,
      sinkOffsetYInches: source.sinkOffsetYInches ?? null,
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (jobToDelete && !dialog.open) dialog.showModal();
    if (!jobToDelete && dialog.open) dialog.close();
  }, [jobToDelete]);

  useEffect(() => {
    if (!filtersOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(event.target as Node)) {
        setFiltersOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filtersOpen]);

  const filters = {
    search: params.get('search') || '',
    material: params.get('material') || '',
    shape: params.get('shape') || '',
    status: params.get('status') || '',
    sort: params.get('sort') || 'recent',
  };

  const setFilter = (name: string, value: string) => {
    // Read the latest URL so rapid changes cannot overwrite a pending filter update.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value); else next.delete(name);
    next.delete('page');
    setParams(next, { replace: true });
  };

  const setPage = (nextPage: number) => {
    const next = new URLSearchParams(window.location.search);
    if (nextPage > 1) next.set('page', String(nextPage)); else next.delete('page');
    setParams(next, { replace: true });
  };

  const clearAllFilters = () => setParams({}, { replace: true });

  const handleDownloadPdf = async (job: Job) => {
    if (exportingJobId !== null) return;
    setExportingJobId(job.id);
    setExportError(null);
    try {
      const { downloadEstimatePdf } = await import('../estimatePdf');
      await downloadEstimatePdf({
        job,
        jobId: job.id,
        draft: false,
        extras: {
          backsplashMask: job.backsplashMask ?? 0,
          includeTemplate: job.includeTemplate ?? false,
          discountPercent: job.discountPercent ?? 0,
          gstPercent: job.gstPercent ?? 0,
        },
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'PDF download failed. Please try again.');
    } finally {
      setExportingJobId(null);
    }
  };

  const jobs = jobsQuery.data ?? [];
  const materials = materialsQuery.data ?? [];
  const rows = filterAndSortJobs(jobs, materials, filters);
  const error = jobsQuery.error || materialsQuery.error;
  const loading = jobsQuery.isLoading || materialsQuery.isLoading;
  const retrying = jobsQuery.isFetching || materialsQuery.isFetching;
  const hasOtherFilters = Boolean(filters.search || filters.material || filters.shape || filters.sort !== 'recent');
  const hasFilters = Boolean(hasOtherFilters || filters.status);
  const activePopoverFilters = [filters.material, filters.shape, filters.sort !== 'recent' ? filters.sort : ''].filter(Boolean).length;
  const hasUnlisted = jobs.some(job => !materials.some(m => m.name === job.material));

  const allSummaries = jobs.map(job => summarizeJob(job, materials));
  const quotedCount = allSummaries.filter(summary => jobStatus(summary) === 'quoted').length;
  const draftCount = jobs.length - quotedCount;

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const rawPage = Number.parseInt(params.get('page') || '1', 10);
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, totalPages) : 1;
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pagedRows = rows.slice(startIndex, startIndex + PAGE_SIZE);
  const showingFrom = rows.length === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + PAGE_SIZE, rows.length);

  return (
    <section className="jobs-listing" aria-labelledby="jobs-title">
      <div className="page-heading">
        <h1 id="jobs-title">Your jobs</h1>
        <Link to="/jobs/new" className="button">+ Create job</Link>
      </div>

      {error ? (
        <section className="state-card is-error" role="alert">
          <h2>Jobs couldn’t load</h2>
          <p className="muted">{error.message}</p>
          <div className="state-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={retrying}
              onClick={() => {
                if (jobsQuery.error) jobsQuery.refetch();
                if (materialsQuery.error) materialsQuery.refetch();
              }}
            >
              {retrying ? 'Retrying...' : 'Try again'}
            </button>
          </div>
        </section>
      ) : loading ? (
        <div className="jobs-grid" role="status" aria-label="Loading jobs">
          {[0, 1, 2, 3].map(index => (
            <div className="job-card skeleton-card" key={index} aria-hidden="true">
              <div className="job-card-top">
                <span className="skeleton-line short" />
                <span className="skeleton-line short" />
              </div>
              <div className="job-card-body">
                <div className="skeleton-box" />
                <div className="job-card-meta">
                  <span className="skeleton-line medium" />
                  <span className="skeleton-line long" />
                </div>
              </div>
              <div className="job-card-footer">
                <span className="skeleton-line short" />
              </div>
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <section className="empty-state state-card">
          <svg className="empty-icon" viewBox="0 0 48 40" width="48" height="40" aria-hidden="true">
            <path d="M5 5h38v12H19v18H5Z" />
          </svg>
          <h2>No jobs yet</h2>
          <p className="muted">Create your first countertop quote to get started.</p>
          <div className="state-actions">
            <Link to="/jobs/new" className="secondary-button">+ Create job</Link>
          </div>
        </section>
      ) : (
        <>
          <div className="listing-controls-bar">
            <div className="status-tabs" role="group" aria-label="Filter by job status">
              <button type="button" className="status-tab" aria-pressed={filters.status === ''} onClick={() => setFilter('status', '')}>
                All jobs <span className="status-count">{jobs.length}</span>
              </button>
              <button type="button" className="status-tab" aria-pressed={filters.status === 'quoted'} onClick={() => setFilter('status', 'quoted')}>
                Quoted <span className="status-count">{quotedCount}</span>
              </button>
              <button type="button" className="status-tab" aria-pressed={filters.status === 'draft'} onClick={() => setFilter('status', 'draft')}>
                Drafts <span className="status-count">{draftCount}</span>
              </button>
            </div>

            <div className="listing-actions" role="search" aria-label="Find saved jobs">
              <input
                type="search"
                className="compact-search"
                aria-label="Search jobs"
                value={filters.search}
                placeholder="Search name or #ID"
                onChange={event => setFilter('search', event.target.value)}
              />

              <div className="filter-popover-wrap" ref={filterWrapRef}>
                <button
                  type="button"
                  className={`secondary-button filter-toggle${activePopoverFilters > 0 ? ' is-active' : ''}`}
                  aria-expanded={filtersOpen}
                  aria-controls="jobs-filter-popover"
                  onClick={() => setFiltersOpen(open => !open)}
                >
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                    <path d="M3 5h14M6 10h8M8.5 15h3" />
                  </svg>
                  <span>Filters</span>
                  {activePopoverFilters > 0 && <span className="filter-badge">{activePopoverFilters}</span>}
                </button>

                {filtersOpen && (
                  <div id="jobs-filter-popover" className="filter-popover" role="region" aria-label="Filter options">
                    <label>
                      Material
                      <select aria-label="Material" value={filters.material} onChange={event => setFilter('material', event.target.value)}>
                        <option value="">All materials</option>
                        {materials.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                        {hasUnlisted && <option value="__invalid">Unlisted materials</option>}
                      </select>
                    </label>
                    <label>
                      Shape
                      <select aria-label="Shape" value={filters.shape} onChange={event => setFilter('shape', event.target.value)}>
                        <option value="">All shapes</option>
                        <option value="Rectangle">Rectangle</option>
                        <option value="L">L-shape</option>
                        <option value="U">U-shape</option>
                        <option value="Custom">Custom</option>
                      </select>
                    </label>
                    <label>
                      Sort by
                      <select aria-label="Sort by" value={filters.sort} onChange={event => setFilter('sort', event.target.value)}>
                        <option value="recent">Recently updated</option>
                        <option value="oldest">Oldest</option>
                        <option value="highest">Highest price</option>
                        <option value="lowest">Lowest price</option>
                      </select>
                    </label>
                    <div className="filter-popover-actions">
                      <button
                        type="button"
                        className="secondary-button clear-filters"
                        disabled={!hasFilters}
                        onClick={() => {
                          clearAllFilters();
                          setFiltersOpen(false);
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

            {(exportError || duplicateMutation.error) && (
              <div className="errors" role="alert">
                {exportError || duplicateMutation.error?.message}
              </div>
            )}

          {rows.length === 0 ? (
            <section className="empty-state state-card">
              <h2>
                {!hasOtherFilters && filters.status === 'quoted'
                  ? 'No quoted jobs yet'
                  : !hasOtherFilters && filters.status === 'draft'
                    ? 'No draft jobs'
                    : 'No jobs match your filters'}
              </h2>
              <p className="muted">
                {!hasOtherFilters && filters.status
                  ? 'Jobs with this status will appear here.'
                  : 'Try another customer name, job ID, material, or shape.'}
              </p>
              <div className="state-actions">
                <button type="button" className="secondary-button" onClick={clearAllFilters}>
                  {!hasOtherFilters && filters.status ? 'Show all jobs' : 'Clear filters'}
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="jobs-grid">
                {pagedRows.map(({ job, summary }) => {
                  const status = jobStatus(summary);
                  const updated = displayDate(job.updatedDate);
                  const created = displayDate(job.createdDate);
                  const dateLabel = updated ?? created;
                  const shapeName = ['Rectangle', 'L', 'U', 'Custom'].includes(job.shape)
                    ? (job.shape === 'Rectangle' || job.shape === 'Custom' ? job.shape : `${job.shape}-shape`)
                    : 'Shape not saved';
                  const validMaterial = materials.some(m => m.name === job.material);
                  const validQuality = ['Budget', 'Mid-range', 'Premium'].includes(job.quality);
                  const points = summary.geometry?.points;
                  const width = points ? Math.max(...points.map(p => p[0])) : 0;
                  const height = points ? Math.max(...points.map(p => p[1])) : 0;
                  const areaContext = [job.installationArea, job.projectLocation].filter(Boolean).join(' · ');

                  return (
                    <article
                      key={job.id}
                      className="job-card"
                      tabIndex={0}
                      aria-label={`Job ${job.id}, ${job.customerName || 'Unnamed customer'}`}
                      onClick={event => {
                        if (!(event.target as HTMLElement).closest('a,button') && !event.ctrlKey && !event.metaKey && !window.getSelection()?.toString()) {
                          navigate(`/jobs/${job.id}`);
                        }
                      }}
                      onKeyDown={event => {
                        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          navigate(`/jobs/${job.id}`);
                        }
                      }}
                    >
                      <div className="job-card-top">
                        <div className="job-card-badges">
                          <span className="job-number">#{job.id}</span>
                          <span className={`status-badge ${status === 'quoted' ? 'is-quoted' : 'is-draft'}`}>
                            {status === 'quoted' ? 'Quoted' : 'Draft'}
                          </span>
                        </div>
                        {dateLabel && (
                          <span className="date-cell">
                            {updated ? <time dateTime={job.updatedDate!}>{dateLabel}</time> : dateLabel}
                          </span>
                        )}
                      </div>

                      <div className="job-card-body">
                        <div className="job-card-preview">
                          {points ? (
                            <svg
                              className="shape-thumbnail"
                              viewBox={`0 0 ${width} ${height}`}
                              role="img"
                              aria-label={`${shapeName} saved geometry`}
                            >
                              <polygon points={points.map(point => point.join(',')).join(' ')} />
                            </svg>
                          ) : (
                            <PlaceholderShape shape={job.shape} />
                          )}
                          <span className="job-card-shape-label">{shapeName}</span>
                        </div>

                        <div className="job-card-meta">
                          <h2>
                            <Link className="job-card-title" to={`/jobs/${job.id}`} title={job.customerName}>
                              {job.customerName || 'Unnamed customer'}
                            </Link>
                          </h2>
                          {areaContext && <p className="job-card-sub">{areaContext}</p>}
                          <p className="job-card-specs">
                            <span
                              className={validMaterial ? undefined : 'spec-warning'}
                              title={validMaterial ? undefined : 'Not in the material catalogue; original value preserved'}
                            >
                              {job.material ? (validMaterial ? job.material : `${job.material} (unlisted)`) : 'Material not selected'}
                            </span>
                            {validQuality && <> · {job.quality}</>}
                          </p>
                        </div>
                      </div>

                      <div className="job-card-footer">
                        {summary.geometry || summary.price !== null ? (
                          <div className="job-card-metrics">
                            {summary.geometry && (
                              <div className="job-card-metric">
                                <span className="metric-label">Area</span>
                                <span className="metric-value">
                                  {summary.geometry.area.toLocaleString('en-IN', { maximumFractionDigits: 2 })} sq ft
                                </span>
                              </div>
                            )}
                            {summary.price !== null && (
                              <div className="job-card-metric">
                                <span className="metric-label">Estimate</span>
                                <span className="metric-value quote-amount">{formatINR(summary.price)}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="draft-note">Measurements not added</span>
                        )}

                        <div className="job-card-actions">
                          {status === 'quoted' && (
                            <button
                              type="button"
                              className="card-action-button"
                              disabled={exportingJobId === job.id}
                              aria-busy={exportingJobId === job.id}
                              aria-label={`Download PDF for job ${job.id} (${job.customerName || 'Unnamed customer'})`}
                              onClick={event => {
                                event.stopPropagation();
                                void handleDownloadPdf(job);
                              }}
                            >
                              {exportingJobId === job.id ? 'Preparing...' : 'PDF'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="card-action-button"
                            disabled={duplicateMutation.isPending}
                            aria-label={`Duplicate job ${job.id} (${job.customerName || 'Unnamed customer'})`}
                            onClick={event => {
                              event.stopPropagation();
                              setExportError(null);
                              duplicateMutation.reset();
                              duplicateMutation.mutate(job);
                            }}
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            className="delete-job-button"
                            aria-label={`Delete job ${job.id} for ${job.customerName || 'Unnamed customer'}`}
                            onClick={event => {
                              event.stopPropagation();
                              deleteMutation.reset();
                              setJobToDelete(job);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <nav className="pagination-bar" aria-label="Jobs pagination">
                <p className="pagination-summary">
                  Showing {showingFrom}–{showingTo} of {rows.length} {rows.length === 1 ? 'job' : 'jobs'}
                </p>
                {totalPages > 1 && (
                  <div className="pagination-controls">
                    <button
                      type="button"
                      className="secondary-button page-button"
                      disabled={currentPage <= 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Previous
                    </button>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map(pageNumber => (
                      <button
                        key={pageNumber}
                        type="button"
                        className="secondary-button page-button"
                        aria-current={pageNumber === currentPage ? 'page' : undefined}
                        onClick={() => setPage(pageNumber)}
                      >
                        {pageNumber}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="secondary-button page-button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </nav>
            </>
          )}
        </>
      )}

      <dialog
        ref={deleteDialogRef}
        className="leave-dialog"
        aria-labelledby="delete-job-title"
        onCancel={event => {
          event.preventDefault();
          if (!deleteMutation.isPending) setJobToDelete(null);
        }}
      >
        <h2 id="delete-job-title">Delete job?</h2>
        <p>
          {jobToDelete
            ? `This will permanently remove job #${jobToDelete.id} (${jobToDelete.customerName || 'Unnamed customer'}).`
            : ''}
        </p>
        {deleteMutation.error && (
          <div className="errors" role="alert">{deleteMutation.error.message}</div>
        )}
        <div className="dialog-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={deleteMutation.isPending}
            onClick={() => setJobToDelete(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="danger-button"
            disabled={deleteMutation.isPending || !jobToDelete}
            onClick={() => jobToDelete && deleteMutation.mutate(jobToDelete.id)}
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Delete job'}
          </button>
        </div>
      </dialog>
    </section>
  );
}
