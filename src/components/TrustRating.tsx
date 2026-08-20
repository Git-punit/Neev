import type { TrustBand } from '@/lib/types';

const BAND_COLOUR: Record<TrustBand, string> = {
  Strong: 'var(--color-pos)',
  Stable: 'var(--color-ink)',
  Watch: 'var(--color-caution)',
  'High risk': 'var(--color-neg)',
};

/** Band thresholds, matching scoreBuilder() in src/lib/queries/builders.ts. */
const BANDS: { label: TrustBand; from: number; to: number }[] = [
  { label: 'High risk', from: 0, to: 40 },
  { label: 'Watch', from: 40, to: 60 },
  { label: 'Stable', from: 60, to: 78 },
  { label: 'Strong', from: 78, to: 100 },
];

/**
 * The score set as a rating scale rather than a gauge: a banded rule with a
 * marker, the way a credit note prints one. Plain SVG, rendered on the server.
 */
export function TrustRating({ score, band }: { score: number; band: TrustBand }) {
  const clamped = Math.max(0, Math.min(100, score));
  const colour = BAND_COLOUR[band];

  return (
    <div className="w-full">
      <div className="flex items-baseline gap-2.5">
        <span className="display numeric text-[46px] leading-none" style={{ color: colour }}>
          {clamped}
        </span>
        <span className="numeric text-[15px] text-[var(--color-ink-faint)]">/100</span>
        <span
          className="tag ml-auto"
          style={{ color: colour }}
        >
          {band}
        </span>
      </div>

      <div className="relative mt-5">
        <div className="flex h-[7px] w-full">
          {BANDS.map((b) => (
            <div
              key={b.label}
              style={{
                width: `${b.to - b.from}%`,
                background:
                  b.label === band ? BAND_COLOUR[b.label] : 'var(--color-wash)',
                borderRight:
                  b.to === 100 ? 'none' : '1px solid var(--color-paper-raised)',
              }}
            />
          ))}
        </div>

        {/* Marker */}
        <div
          className="absolute -top-[7px] -translate-x-1/2"
          style={{ left: `${clamped}%` }}
          aria-hidden
        >
          <svg width="9" height="6" viewBox="0 0 9 6">
            <path d="M4.5 6 0 0h9L4.5 6Z" fill="var(--color-ink)" />
          </svg>
        </div>

        <div className="mt-2 flex w-full">
          {BANDS.map((b) => (
            <div
              key={b.label}
              className="text-[9.5px] tracking-[0.08em] text-[var(--color-ink-faint)] uppercase"
              style={{ width: `${b.to - b.from}%` }}
            >
              {b.from}
            </div>
          ))}
        </div>
      </div>

      <p className="sr-only">
        Trust score {clamped} out of 100, rated {band}.
      </p>
    </div>
  );
}
