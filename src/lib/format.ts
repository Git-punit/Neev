/** Indian-format currency and number helpers used across the UI. */

export function rupees(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(2)} Cr`;
  if (value >= 1_00_000) return `₹${(value / 1_00_000).toFixed(1)} L`;
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function psf(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `₹${Math.round(value).toLocaleString('en-IN')}/sq ft`;
}

export function pct(value: number, digits = 1): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function titleCase(value: string): string {
  return value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function relationLabel(type: string): string {
  return (
    {
      DIRECTOR_OF: 'director of',
      JV_WITH: 'joint venture with',
      SUBSIDIARY_OF: 'subsidiary of',
      DEVELOPED: 'developed',
      WORKED_ON: 'worked on',
    }[type] ?? type.toLowerCase().replace(/_/g, ' ')
  );
}

export function statusTone(status: string): 'good' | 'warn' | 'bad' | 'neutral' {
  switch (status) {
    case 'delivered':
      return 'good';
    case 'under_construction':
      return 'neutral';
    case 'stalled':
      return 'bad';
    case 'cancelled':
      return 'bad';
    case 'active':
      return 'good';
    case 'insolvent':
      return 'bad';
    default:
      return 'neutral';
  }
}
