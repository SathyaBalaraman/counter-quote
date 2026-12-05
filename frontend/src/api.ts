export interface Job {
  id: number;
  customerName: string;
  projectLocation: string;
  installationArea: 'Kitchen' | 'Bathroom' | 'Other';
  jobNotes: string;
  material: string;
  createdDate: string;
  updatedDate?: string | null;
  estimatedPrice?: number | null;
  quality: 'Budget' | 'Mid-range' | 'Premium';
  lengthInches: number | null;
  depthInches: number | null;
  shape: 'Rectangle' | 'L' | 'U' | 'Custom';
  customPointsJson?: string | null;
  leftReturnInches: number | null;
  rightReturnInches: number | null;
  leftLegWidthInches?: number | null;
  rightLegWidthInches?: number | null;
  edgeFinish: 'Eased' | 'Bevel' | 'Bullnose';
  exposedEdgeMask: number;
  backsplashMask?: number;
  roundedCornerMask: number;
  cornerRadiusInches?: number | null;
  includeTemplate?: boolean;
  discountPercent?: number;
  gstPercent?: number;
  sinkType: 'None' | 'Drop-in' | 'Undermount' | 'Cooktop';
  sinkWidthInches: number | null;
  sinkDepthInches: number | null;
  sinkOffsetInches: number | null;
  sinkOffsetYInches?: number | null;
}

export type NewJob = Omit<Job, 'id' | 'createdDate' | 'updatedDate'>;
export interface Material { id: number; name: string }

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const reasons = problem?.errors ? Object.values(problem.errors).flat().join(' ') : '';
    throw new Error(reasons || `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export const getJobs = () => request<Job[]>('/api/jobs');
export const getMaterials = () => request<Material[]>('/api/materials');
export const getJob = (id: number) => request<Job>(`/api/jobs/${id}`);
export const createJob = (job: NewJob) => request<Job>('/api/jobs', 'POST', job);
export const updateJob = (job: Job) => request<Job>(`/api/jobs/${job.id}`, 'PUT', job);
export const deleteJob = (id: number) => request<void>(`/api/jobs/${id}`, 'DELETE');
