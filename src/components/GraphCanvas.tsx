'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { GraphPayload } from '@/lib/types';

type Positioned = { id: string; x: number; y: number };

const WIDTH = 760;
const HEIGHT = 360;

/**
 * A small force-directed layout, computed once from a fixed seed so the picture
 * is stable between renders. Written by hand rather than pulled from a charting
 * library: the graph is small, and this keeps the client bundle tiny.
 */
function layout(payload: GraphPayload): Map<string, Positioned> {
  const nodes = payload.nodes.map((n, i) => {
    const angle = (i / Math.max(payload.nodes.length, 1)) * Math.PI * 2;
    return {
      id: n.id,
      x: WIDTH / 2 + Math.cos(angle) * 150,
      y: HEIGHT / 2 + Math.sin(angle) * 120,
      vx: 0,
      vy: 0,
    };
  });

  const index = new Map(nodes.map((n) => [n.id, n]));
  const edges = payload.edges
    .map((e) => ({ a: index.get(e.source), b: index.get(e.target) }))
    .filter((e): e is { a: (typeof nodes)[number]; b: (typeof nodes)[number] } => !!e.a && !!e.b);

  const REPULSION = 5200;
  const SPRING = 0.012;
  const REST = 96;

  for (let step = 0; step < 320; step++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy) || 0.01;
        if (dist < 1) {
          dx = (i - j) * 0.5;
          dy = 0.5;
          dist = 1;
        }
        const force = REPULSION / (dist * dist);
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;
      }
    }

    for (const { a, b } of edges) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const force = (dist - REST) * SPRING;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    const damping = 0.82;
    for (const n of nodes) {
      n.vx += (WIDTH / 2 - n.x) * 0.004;
      n.vy += (HEIGHT / 2 - n.y) * 0.004;
      n.x += Math.max(-14, Math.min(14, n.vx));
      n.y += Math.max(-14, Math.min(14, n.vy));
      n.vx *= damping;
      n.vy *= damping;
      n.x = Math.max(46, Math.min(WIDTH - 46, n.x));
      n.y = Math.max(34, Math.min(HEIGHT - 34, n.y));
    }
  }

  return new Map(nodes.map((n) => [n.id, { id: n.id, x: n.x, y: n.y }]));
}

export function GraphCanvas({
  payload,
  focusId,
}: {
  payload: GraphPayload;
  focusId: string;
}) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const positions = useMemo(() => layout(payload), [payload]);

  if (payload.nodes.length === 0) {
    return (
      <p className="px-5 py-10 text-center text-[13px] text-[var(--color-ink-soft)]">
        This builder has no recorded directors, joint ventures or holding links.
      </p>
    );
  }

  const hovered = payload.nodes.find((n) => n.id === hover);

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mx-auto block h-auto w-full max-w-[760px]"
        role="img"
        aria-label="Corporate relationship graph"
      >
        {payload.edges.map((edge, i) => {
          const a = positions.get(edge.source);
          const b = positions.get(edge.target);
          if (!a || !b) return null;
          const active = hover === edge.source || hover === edge.target;
          return (
            <line
              key={`${edge.source}-${edge.target}-${i}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={active ? 'var(--color-accent)' : 'var(--color-rule-strong)'}
              strokeWidth={active ? 1.8 : 1}
              strokeDasharray={edge.type === 'DIRECTOR_OF' ? '4 4' : undefined}
            />
          );
        })}

        {payload.nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos) return null;
          const isFocus = node.id === focusId;
          const isPerson = node.label === 'Person';
          const radius = isFocus ? 13 : isPerson ? 5.5 : 9;

          // The focused builder is a solid ink disc; risk is the only thing
          // drawn in oxblood, so colour never means two things at once.
          const stroke = isFocus
            ? 'var(--color-ink)'
            : node.risk
              ? 'var(--color-neg)'
              : isPerson
                ? 'var(--color-rule-strong)'
                : 'var(--color-ink-soft)';
          const fillOpacity = isFocus ? 1 : isPerson ? 1 : node.risk ? 0.16 : 0.07;

          return (
            <g
              key={node.id}
              onMouseEnter={() => setHover(node.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => {
                if (node.label === 'Builder' && !isFocus) router.push(`/builders/${node.id}`);
              }}
              className={node.label === 'Builder' && !isFocus ? 'cursor-pointer' : ''}
            >
              <circle
                cx={pos.x}
                cy={pos.y}
                r={radius}
                fill={stroke}
                fillOpacity={fillOpacity}
                stroke={stroke}
                strokeWidth={isFocus ? 1.8 : 1.3}
              />
              {!isPerson || hover === node.id ? (
                <text
                  x={pos.x}
                  y={pos.y + radius + 12}
                  textAnchor="middle"
                  fontSize={isFocus ? 11.5 : 10.5}
                  fill={isFocus ? 'var(--color-ink)' : 'var(--color-ink-soft)'}
                  stroke="var(--color-paper-raised)"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {truncate(node.name, isFocus ? 30 : 22)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      <div className="hairline mx-5 flex flex-wrap items-center gap-x-5 gap-y-2 py-3 text-[11px] text-[var(--color-ink-faint)]">
        <Legend colour="var(--color-ink)">This builder</Legend>
        <Legend colour="var(--color-ink-soft)" hollow>
          Connected builder
        </Legend>
        <Legend colour="var(--color-neg)" hollow>
          Stalled projects or insolvent
        </Legend>
        <Legend colour="var(--color-rule-strong)">Director</Legend>
        <span>Dashed edge: shared directorship</span>
      </div>

      {hovered ? (
        <div className="pointer-events-none absolute top-3 left-4 border border-[var(--color-ink)] bg-[var(--color-paper-raised)] px-3 py-2 text-[12px]">
          <div className="font-medium">{hovered.name}</div>
          <div className="text-[var(--color-ink-faint)]">
            {hovered.label}
            {hovered.meta ? ` · ${hovered.meta}` : ''}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Legend({
  colour,
  hollow,
  children,
}: {
  colour: string;
  hollow?: boolean;
  children: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block h-2 w-2"
        style={{
          background: hollow ? 'transparent' : colour,
          border: `1px solid ${colour}`,
        }}
      />
      {children}
    </span>
  );
}

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
