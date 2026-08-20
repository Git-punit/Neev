'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { PriceEstimate } from '@/lib/types';
import { pct, psf, rupees } from '@/lib/format';
import { Badge, Bar, Panel, SectionHeading, Skeleton } from './ui';

type Option = { id: string; label: string; group: string };

const BHK_OPTIONS = [1, 2, 3, 4];
const DEFAULT_AREA: Record<number, number> = { 1: 450, 2: 780, 3: 1150, 4: 1800 };

export function EstimatorForm({
  localities,
  builders,
}: {
  localities: Option[];
  builders: Option[];
}) {
  const [localityId, setLocalityId] = useState(localities[0]?.id ?? '');
  const [bhk, setBhk] = useState(2);
  const [carpetArea, setCarpetArea] = useState(DEFAULT_AREA[2]);
  const [builderId, setBuilderId] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const [estimate, setEstimate] = useState<PriceEstimate | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState('loading');
    setError('');

    try {
      const res = await fetch('/api/estimate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          localityId,
          bhk,
          carpetArea,
          builderId: builderId || null,
        }),
      });
      const body = await res.json();

      if (!res.ok) {
        setError(body?.error?.message ?? 'The estimate could not be produced.');
        setState('error');
        return;
      }

      setEstimate(body.estimate as PriceEstimate);
      setState('done');
    } catch {
      setError('The request never reached the server. Check your connection and try again.');
      setState('error');
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr] lg:items-start">
      <Panel>
        <SectionHeading title="What are you looking at?" />
        <form onSubmit={submit} className="space-y-4 px-5 pb-5">
          <Field label="Locality">
            <select
              value={localityId}
              onChange={(e) => setLocalityId(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-ink-600)] bg-[var(--color-ink-800)] px-3 py-2.5 text-[13px] outline-none focus:border-[var(--color-gold-dim)]"
            >
              {groupBy(localities).map(([city, items]) => (
                <optgroup key={city} label={city}>
                  {items.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>

          <Field label="Configuration">
            <div className="flex gap-2">
              {BHK_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setBhk(n);
                    setCarpetArea(DEFAULT_AREA[n]);
                  }}
                  className={`flex-1 rounded-lg border px-3 py-2 text-[13px] transition-colors ${
                    bhk === n
                      ? 'border-[var(--color-gold-dim)] bg-[rgba(224,180,76,0.12)] text-[var(--color-gold)]'
                      : 'border-[var(--color-ink-600)] text-[var(--color-muted)] hover:bg-[rgba(255,255,255,0.04)]'
                  }`}
                >
                  {n} BHK
                </button>
              ))}
            </div>
          </Field>

          <Field label={`Carpet area — ${carpetArea} sq ft`}>
            <input
              type="range"
              min={300}
              max={3200}
              step={10}
              value={carpetArea}
              onChange={(e) => setCarpetArea(Number(e.target.value))}
              className="w-full accent-[var(--color-gold)]"
            />
          </Field>

          <Field label="Builder (optional)">
            <select
              value={builderId}
              onChange={(e) => setBuilderId(e.target.value)}
              className="w-full rounded-lg border border-[var(--color-ink-600)] bg-[var(--color-ink-800)] px-3 py-2.5 text-[13px] outline-none focus:border-[var(--color-gold-dim)]"
            >
              <option value="">Any builder — locality rate only</option>
              {builders.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </Field>

          <button
            type="submit"
            disabled={state === 'loading' || !localityId}
            className="w-full rounded-lg bg-[var(--color-gold)] px-4 py-2.5 text-[13px] font-medium text-[#12100a] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {state === 'loading' ? 'Working through the graph…' : 'Estimate price'}
          </button>
        </form>
      </Panel>

      <div>
        {state === 'idle' ? (
          <Panel className="px-6 py-16 text-center">
            <p className="text-[14px] font-medium">No estimate yet</p>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-[var(--color-muted)]">
              Choose a locality and configuration. If you also pick a builder, the estimate is
              adjusted by the premium that builder actually commands over its locality peers, and by
              what its delivery record is worth in negotiating room.
            </p>
          </Panel>
        ) : state === 'loading' ? (
          <Panel className="space-y-4 p-5">
            <Skeleton className="h-8 w-2/5" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </Panel>
        ) : state === 'error' ? (
          <Panel className="px-6 py-14 text-center">
            <p className="text-[14px] font-medium text-[var(--color-bad)]">
              That estimate could not be produced
            </p>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--color-muted)]">
              {error}
            </p>
          </Panel>
        ) : estimate ? (
          <Result estimate={estimate} />
        ) : null}
      </div>
    </div>
  );
}

function Result({ estimate: e }: { estimate: PriceEstimate }) {
  const maxEffect = Math.max(...e.drivers.map((d) => Math.abs(d.effect_pct)), 1);

  return (
    <div className="space-y-4">
      <Panel className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
              Indicative price
            </div>
            <div className="numeric mt-1.5 text-[38px] leading-none font-semibold text-[var(--color-gold)]">
              {rupees(e.estimated_price)}
            </div>
            <div className="numeric mt-2 text-[13px] text-[var(--color-muted)]">
              {rupees(e.low_price)} – {rupees(e.high_price)} · {psf(e.estimated_psf)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
              {e.bhk} BHK · {e.carpet_area_sqft} sq ft
            </div>
            <div className="mt-1.5 text-[13px]">{e.locality.name}</div>
            <div className="text-[12px] text-[var(--color-muted)]">{e.locality.city}</div>
          </div>
        </div>

        {e.builder ? (
          <div className="hairline mt-5 flex flex-wrap items-center gap-3 pt-4">
            <span className="text-[13px]">
              What {e.builder.name}’s record justifies paying:
            </span>
            <span className="numeric text-[15px] font-semibold">
              {rupees(e.risk_adjusted_price)}
            </span>
            <Badge tone={e.builder.band === 'Strong' ? 'good' : e.builder.band === 'High risk' ? 'bad' : 'warn'}>
              trust {e.builder.trust_score}
            </Badge>
            <Link
              href={`/builders/${e.builder.id}`}
              className="ml-auto text-[12px] text-[var(--color-gold)]"
            >
              Why? →
            </Link>
          </div>
        ) : null}
      </Panel>

      <Panel>
        <SectionHeading
          title="How this number was reached"
          subtitle={
            e.reference_basis === 'adjacent'
              ? 'Local listings were too thin, so the basket was widened one hop along ADJACENT_TO.'
              : e.reference_basis === 'city'
                ? 'Neither the locality nor its neighbours had enough data, so the city median was used.'
                : `Based on ${e.sample_size} comparable listings inside the locality itself.`
          }
        />
        <ul className="space-y-4 px-5 pb-5">
          {e.drivers.map((d) => (
            <li key={d.label}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[13px] font-medium">{d.label}</span>
                <span
                  className={`numeric text-[13px] ${
                    d.effect_pct > 0
                      ? 'text-[var(--color-good)]'
                      : d.effect_pct < 0
                        ? 'text-[var(--color-bad)]'
                        : 'text-[var(--color-muted)]'
                  }`}
                >
                  {d.effect_pct === 0 ? psf(e.reference_psf) : pct(d.effect_pct)}
                </span>
              </div>
              {d.effect_pct !== 0 ? (
                <div className="mt-1.5">
                  <Bar
                    value={(Math.abs(d.effect_pct) / maxEffect) * 100}
                    tone={d.effect_pct > 0 ? 'good' : 'bad'}
                  />
                </div>
              ) : null}
              <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--color-muted)]">
                {d.detail}
              </p>
            </li>
          ))}
        </ul>
      </Panel>

      {e.comparables.length > 0 ? (
        <Panel>
          <SectionHeading
            title="Comparables"
            subtitle="Closest asking rates for the same configuration in this locality and its neighbours."
          />
          <ul className="divide-y divide-[var(--color-ink-600)] border-t border-[var(--color-ink-600)]">
            {e.comparables.map((c) => (
              <li key={c.project_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
                <Link
                  href={`/projects/${c.project_id}`}
                  className="text-[13px] font-medium hover:text-[var(--color-gold)]"
                >
                  {c.project_name}
                </Link>
                <span className="text-[12px] text-[var(--color-muted)]">
                  {c.builder_name} · {c.locality_name}
                </span>
                {c.status === 'stalled' || c.status === 'cancelled' ? (
                  <Badge tone="bad">{c.status}</Badge>
                ) : null}
                <span className="numeric ml-auto text-[13px]">{psf(c.psf)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium tracking-widest text-[var(--color-faint)] uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}

function groupBy(options: Option[]): [string, Option[]][] {
  const map = new Map<string, Option[]>();
  for (const option of options) {
    map.set(option.group, [...(map.get(option.group) ?? []), option]);
  }
  return [...map.entries()];
}
