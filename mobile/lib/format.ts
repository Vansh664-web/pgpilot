export const inr = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const shortDate = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0,2).map(p=>p[0]).join('').toUpperCase();
