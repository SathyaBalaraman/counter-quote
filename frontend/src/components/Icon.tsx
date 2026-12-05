const paths = {
  customer: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2h14M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  shape: 'm12 3 9 5v8l-9 5-9-5V8l9-5Zm0 10 9-5M12 13 3 8m9 5v8',
  material: 'm12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  edge: 'M3 20v-7a9 9 0 0 1 18 0v7H3Z',
  corner: 'M5 21V5h16v4H9v12H5Z',
  sink: 'M3 9h18v11H3V9Zm9 4V5a2 2 0 0 1 4 0M7 6v1m10-1v1',
  notes: 'M4 3h16v14H9l-5 4V3Zm4 5h8m-8 4h5',
  select: 'm5 3 14 10-7 1-3 7-4-18Z',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  save: 'M4 3h13l4 4v14H3V3h1Zm3 0v7h10V3M7 21v-7h10v7',
  check: 'm4 12 5 5L21 5',
  info: 'M12 11v6m0-10v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  tool: 'm14 6 4 4 3-3a7 7 0 0 1-9 8l-6 6-3-3 6-6a7 7 0 0 1 8-9l-3 3Z',
  installation: 'M3 19h18M5 16v-4a7 7 0 0 1 14 0v4M3 16h18v3H3v-3ZM12 5v6',
  rectangle: 'M3 6h18v12H3V6Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
};

export type IconName = keyof typeof paths;
export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return <svg className={`ui-icon ${className}`} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
