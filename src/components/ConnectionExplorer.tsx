'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { ConnectionPath } from '@/lib/types';
import { relationLabel } from '@/lib/format';
import { Panel, SectionHeading, Skeleton } from './ui';

type Option = { id: string; label: string };

export function ConnectionExplorer({ builders }: { builders: Option[] }) {
  const [from, setFrom] = useState(builders[0]?.id ?? '');
  const [to, setTo] = useState(builders[1]?.id ?? '');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [path, setPath] = useState<ConnectionPath | null>(null);
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (from === to) {
      setError('Pick two different builders.');
      setState('error');
      return;
    }

    setState('loading');
    setError('');

    try {
      const res = await fetch(
        `/api/connection?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      const body = await res.json();
      if (!res.ok) {
        setError(body?.error?.message ?? 'The path could not be computed.');
        setState('error');
        return;
      }
      setPath(body.path as ConnectionPath | null);
      setState('done');
    } catch {
      setError('The request never reached the server.');
      setState('error');
    }
  }

  const nameOf = (id: string) => builders.find((b) => b.id === id)?.label ?? id;

  return (
    <div className="space-y-4">
      <Panel>
        <SectionHeading
          title="Trace two builders"
          subtitle="Finds the shortest chain of shared directors, joint ventures and holding companies between any two developers."
        />
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 px-5 pb-5">
          <Picker label="From" value={from} onChange={setFrom} options={builders} />
          <Picker label="To" value={to} onChange={setTo} options={builders} />
          <button
            type="submit"
            disabled={state === 'loading'}
            className="border-2 border-[var(--color-ink)] bg-[var(--color-ink)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-paper)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] disabled:opacity-40"
          >
            {state === 'loading' ? 'Searching…' : 'Find the link'}
          </button>
        </form>
      </Panel>

      {state === 'loading' ? (
        <Panel className="space-y-3 p-5">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-16 w-full" />
        </Panel>
      ) : state === 'error' ? (
        <Panel className="px-6 py-12 text-center">
          <p className="text-[14px] font-medium text-[var(--color-neg)]">Could not trace that</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] text-[var(--color-ink-soft)]">{error}</p>
        </Panel>
      ) : state === 'done' && !path ? (
        <Panel className="px-6 py-12 text-center">
          <p className="text-[14px] font-medium">No connection within eight hops</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--color-ink-soft)]">
            {nameOf(from)} and {nameOf(to)} share no directors, joint ventures or holding
            companies, not even indirectly.
          </p>
        </Panel>
      ) : state === 'done' && path ? (
        <Panel>
          <SectionHeading
            title={`Connected in ${path.hops} hop${path.hops === 1 ? '' : 's'}`}
            subtitle="Read left to right; each arrow is one relationship in the graph."
          />
          <ol className="space-y-0 px-5 pb-6">
            {path.nodes.map((node, i) => (
              <li key={`${node.id}-${i}`}>
                <div className="flex items-center gap-3">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 ${
                      node.label === 'Person'
                        ? 'bg-[var(--color-rule-strong)]'
                        : 'bg-[var(--color-accent)]'
                    }`}
                  />
                  {node.label === 'Builder' ? (
                    <Link
                      href={`/builders/${node.id}`}
                      className="text-[14px] font-medium hover:text-[var(--color-accent)] hover:underline underline-offset-4"
                    >
                      {node.name}
                    </Link>
                  ) : (
                    <span className="text-[14px]">{node.name}</span>
                  )}
                  <span className="eyebrow">
                    {node.label}
                  </span>
                </div>
                {i < path.rels.length ? (
                  <div className="ml-[4px] flex items-center gap-3 border-l border-dashed border-[var(--color-rule-strong)] py-2 pl-[18px]">
                    <span className="text-[12px] text-[var(--color-accent-soft)]">
                      {relationLabel(path.rels[i].type)}
                    </span>
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        </Panel>
      ) : (
        <Panel className="px-6 py-14 text-center">
          <p className="text-[14px] font-medium">Nothing traced yet</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-[var(--color-ink-soft)]">
            Pick two builders. In a relational schema this is a recursive query over three separate
            join tables. Here it is one <code className="text-[var(--color-ink-soft)]">shortestPath</code>.
          </p>
        </Panel>
      )}
    </div>
  );
}

function Picker({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
}) {
  return (
    <label className="min-w-[13rem] flex-1">
      <span className="mb-1.5 block eyebrow">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[var(--color-rule-strong)] bg-[var(--color-paper-raised)] px-3 py-2.5 text-[13px] outline-none focus:border-[var(--color-accent)]"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
