'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SearchHit } from '@/lib/types';

const HREF: Record<SearchHit['kind'], (id: string) => string> = {
  builder: (id) => `/builders/${id}`,
  project: (id) => `/projects/${id}`,
  locality: (id) => `/localities/${id}`,
};

const KIND_LABEL: Record<SearchHit['kind'], string> = {
  builder: 'Builder',
  project: 'Project',
  locality: 'Locality',
};

export function SearchBox() {
  const router = useRouter();
  const [term, setTerm] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = term.trim();
    // Short terms are cleared by the input handler, so nothing to do here.
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState('loading');
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('search failed');
        const body = (await res.json()) as { results: SearchHit[] };
        setHits(body.results);
        setCursor(0);
        setState('idle');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setState('error');
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  function go(hit: SearchHit) {
    setOpen(false);
    setTerm('');
    router.push(HREF[hit.kind](hit.id));
  }

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-lg border border-[var(--color-ink-600)] bg-[var(--color-ink-800)] px-3 py-2 focus-within:border-[var(--color-gold-dim)]">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="11" cy="11" r="6.5" stroke="var(--color-faint)" strokeWidth="1.8" />
          <path d="m16 16 4 4" stroke="var(--color-faint)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <input
          value={term}
          onChange={(e) => {
            const next = e.target.value;
            setTerm(next);
            setOpen(true);
            if (next.trim().length < 2) {
              setHits([]);
              setState('idle');
            }
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setCursor((c) => Math.min(c + 1, hits.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setCursor((c) => Math.max(c - 1, 0));
            } else if (e.key === 'Enter' && hits[cursor]) {
              go(hits[cursor]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder="Search builders, projects, localities"
          aria-label="Search"
          className="w-full bg-transparent text-[13px] outline-none placeholder:text-[var(--color-faint)]"
        />
      </div>

      {open && term.trim().length >= 2 ? (
        <div className="panel absolute right-0 mt-2 w-[22rem] overflow-hidden p-1 shadow-2xl shadow-black/50">
          {state === 'loading' && hits.length === 0 ? (
            <div className="space-y-2 p-3">
              <div className="skeleton h-4 w-3/5" />
              <div className="skeleton h-4 w-4/5" />
              <div className="skeleton h-4 w-2/5" />
            </div>
          ) : state === 'error' ? (
            <p className="p-4 text-[13px] text-[var(--color-bad)]">
              Search is unavailable — the database may be unreachable.
            </p>
          ) : hits.length === 0 ? (
            <p className="p-4 text-[13px] text-[var(--color-muted)]">
              Nothing matches “{term.trim()}”.
            </p>
          ) : (
            <ul>
              {hits.map((hit, i) => (
                <li key={`${hit.kind}-${hit.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => go(hit)}
                    className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left ${
                      i === cursor ? 'bg-[rgba(255,255,255,0.05)]' : ''
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px]">{hit.name}</span>
                      <span className="block truncate text-[11px] text-[var(--color-faint)]">
                        {hit.context}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] tracking-widest text-[var(--color-faint)] uppercase">
                      {KIND_LABEL[hit.kind]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
