import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { createJob } from '../api';
import { CounterEditor } from '../components/CounterEditor';

export function NewJobPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: createJob,
    onSuccess: (job) => {
      queryClient.setQueryData(['jobs', job.id], job);
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
  return <>
    <div className="page-heading"><h1>Create job</h1><Link className="secondary-button" to="/">Cancel</Link></div>
    <CounterEditor onSave={(job) => save.mutateAsync(job)} onSaved={() => navigate('/')} isPending={save.isPending} error={save.error} />
  </>;
}
