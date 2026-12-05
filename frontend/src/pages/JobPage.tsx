import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { getJob, updateJob, type NewJob } from '../api';
import { CounterEditor } from '../components/CounterEditor';

export function JobPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const { data: job, error, isFetching, refetch } = useQuery({ queryKey: ['jobs', id], queryFn: () => getJob(id) });
  const save = useMutation({
    mutationFn: (changes: NewJob) => updateJob({ ...job!, ...changes }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['jobs', id], updated);
      queryClient.invalidateQueries({ queryKey: ['jobs'], exact: true });
    },
  });

  if (error) {
    return (
      <>
        <div className="page-heading">
          <div><Link to="/" className="back-link">← All jobs</Link><h1>Job unavailable</h1></div>
        </div>
        <section className="state-card is-error" role="alert">
          <h2>Job couldn’t load</h2>
          <p className="muted">{error.message}</p>
          <div className="state-actions">
            <button type="button" className="secondary-button" disabled={isFetching} onClick={() => refetch()}>
              {isFetching ? 'Retrying...' : 'Try again'}
            </button>
            <Link to="/" className="secondary-button">Back to all jobs</Link>
          </div>
        </section>
      </>
    );
  }
  if (!job) {
    return (
      <div role="status" aria-label="Loading job">
        <div className="page-heading">
          <div>
            <Link to="/" className="back-link">← All jobs</Link>
            <span className="skeleton-line skeleton-title" aria-hidden="true" />
          </div>
          <span className="skeleton-line short" aria-hidden="true" />
        </div>
        <div className="customer-bar skeleton-card" aria-hidden="true">
          <span className="skeleton-line medium" />
          <span className="skeleton-line long" />
          <span className="skeleton-line medium" />
          <span className="skeleton-line medium" />
          <span className="skeleton-line long" />
        </div>
        <div className="reference-editor">
          <div className="rectangle-editor">
            <div className="rectangle-controls skeleton-card" aria-hidden="true">
              <span className="skeleton-box" />
              <span className="skeleton-line long" />
              <span className="skeleton-line medium" />
              <span className="skeleton-line long" />
            </div>
            <div className="workbench-main">
              <div className="drawing-panel skeleton-panel" aria-hidden="true">
                <div className="panel-heading">
                  <span className="skeleton-line long" />
                  <span className="skeleton-line short" />
                </div>
                <div className="skeleton-canvas" />
              </div>
              <div className="live-quote-bar skeleton-card" aria-hidden="true">
                <span className="skeleton-line medium" />
                <span className="skeleton-line short" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-heading"><div><Link to="/" className="back-link">← All jobs</Link><h1>{job.customerName || 'Unnamed customer'}</h1></div><span className="context-tag">#{job.id}</span></div>
      <CounterEditor key={job.id} job={job} onSave={(changes) => save.mutateAsync(changes)} isPending={save.isPending} error={save.error} />
    </>
  );
}
