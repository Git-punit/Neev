import type { TrustBand } from '@/lib/types';

const BAND_COLOUR: Record<TrustBand, string> = {
  Strong: 'var(--color-good)',
  Stable: 'var(--color-gold)',
  Watch: 'var(--color-warn)',
  'High risk': 'var(--color-bad)',
};

/**
 * Semicircular gauge for the trust score. Rendered on the server as plain SVG —
 * no charting dependency, no client JavaScript.
 */
export function TrustDial({
  score,
  band,
  size = 168,
}: {
  score: number;
  band: TrustBand;
  size?: number;
}) {
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = Math.PI * radius;
  const filled = (Math.max(0, Math.min(100, score)) / 100) * circumference;
  const colour = BAND_COLOUR[band];

  return (
    <div className="flex flex-col items-center" role="img" aria-label={`Trust score ${score} out of 100, ${band}`}>
      <svg width={size} height={size / 2 + 12} viewBox={`0 0 ${size} ${size / 2 + 12}`}>
        <path
          d={arc(size, radius, stroke)}
          fill="none"
          stroke="var(--color-ink-600)"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <path
          d={arc(size, radius, stroke)}
          fill="none"
          stroke={colour}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <div className="-mt-9 flex flex-col items-center">
        <span className="numeric text-[34px] leading-none font-semibold" style={{ color: colour }}>
          {score}
        </span>
        <span className="mt-1.5 text-[11px] font-medium tracking-widest text-[var(--color-faint)] uppercase">
          {band}
        </span>
      </div>
    </div>
  );
}

function arc(size: number, radius: number, stroke: number) {
  const cx = size / 2;
  const cy = radius + stroke / 2;
  return `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;
}
