import { runQuery, runQuerySingle } from '../neo4j';
import { AppError } from '../errors';
import type {
  BuilderSummary,
  Deduction,
  GraphPayload,
  LineageHit,
  TrustBand,
  TrustBreakdown,
} from '../types';

/** Relationship types that carry corporate identity between builders. */
const LINEAGE_RELS = 'DIRECTOR_OF|JV_WITH|SUBSIDIARY_OF';

/* ------------------------------------------------------------------ *
 * Directory
 * ------------------------------------------------------------------ */

const LIST_BUILDERS = `
MATCH (b:Builder)
OPTIONAL MATCH (b)-[:DEVELOPED]->(p:Project)-[:LOCATED_IN]->(:Locality)-[:IN_CITY]->(c:City)
WITH b,
     count(DISTINCT p)                                                AS project_count,
     count(DISTINCT CASE WHEN p.status = 'delivered' THEN p END)      AS delivered_count,
     count(DISTINCT CASE WHEN p.status = 'stalled'   THEN p END)      AS stalled_count,
     collect(DISTINCT c.name)                                         AS cities
WHERE $city IS NULL OR $city IN cities
RETURN b.id           AS id,
       b.name         AS name,
       b.hq_city      AS hq_city,
       b.founded_year AS founded_year,
       b.status       AS status,
       b.listed       AS listed,
       project_count, delivered_count, stalled_count, cities
ORDER BY project_count DESC, name ASC
LIMIT $limit
`;

export function listBuilders(city: string | null, limit = 60) {
  return runQuery<BuilderSummary>(LIST_BUILDERS, { city, limit });
}

/* ------------------------------------------------------------------ *
 * Trust profile
 *
 * A single traversal collects every signal that feeds the trust score:
 * the builder's own delivery record, litigation filed against it,
 * regulatory action taken against it, and — the part a relational schema
 * cannot express — risk reached through shared directors, joint ventures
 * and parent/subsidiary links up to three hops away.
 * ------------------------------------------------------------------ */

const BUILDER_SIGNALS = `
MATCH (b:Builder {id: $builderId})

OPTIONAL MATCH (b)-[:DEVELOPED]->(p:Project)
WITH b, collect(DISTINCT p) AS projects

WITH b, projects,
     [x IN projects WHERE x.status = 'delivered']          AS delivered,
     [x IN projects WHERE x.status = 'under_construction']  AS ongoing,
     [x IN projects WHERE x.status IN ['stalled','cancelled']] AS stalled

WITH b,
     size(projects)  AS total_projects,
     size(delivered) AS delivered_count,
     size(ongoing)   AS ongoing_count,
     size(stalled)   AS stalled_count,
     size([x IN delivered WHERE x.delay_months <= 3]) AS on_time_count,
     [x IN projects WHERE x.status <> 'cancelled' | toFloat(x.delay_months)] AS delays

WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count,
     CASE WHEN size(delays) = 0 THEN 0.0
          ELSE reduce(s = 0.0, d IN delays | s + d) / size(delays) END AS avg_delay_months

OPTIONAL MATCH (lc:LitigationCase)-[:FILED_AGAINST]->(b)
WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count, avg_delay_months,
     count(lc)                                                   AS case_count,
     count(CASE WHEN lc.status = 'open' THEN 1 END)               AS open_cases,
     reduce(w = 0.0, c IN collect(lc) |
        w + CASE c.forum
              WHEN 'NCLT'         THEN 3.0
              WHEN 'High Court'   THEN 2.0
              WHEN 'RERA'         THEN 1.2
              WHEN 'Consumer Forum' THEN 0.8
              ELSE 1.0 END
          * CASE WHEN c.status = 'open' THEN 1.0 ELSE 0.4 END)    AS litigation_weight

OPTIONAL MATCH (ra:RegulatoryAction)-[:ISSUED_TO]->(b)
WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count, avg_delay_months,
     case_count, open_cases, litigation_weight,
     reduce(w = 0.0, r IN collect(ra) |
        w + CASE r.type
              WHEN 'deregistration' THEN 3.0
              WHEN 'penalty'        THEN 1.5
              WHEN 'warning'        THEN 0.5
              ELSE 1.0 END)                                       AS regulatory_weight,
     reduce(s = 0.0, r IN collect(ra) | s + coalesce(r.amount_lakh, 0.0)) AS penalty_lakh

// --- multi-hop: risk reachable through corporate identity ---
OPTIONAL MATCH lineage = (b)-[:${LINEAGE_RELS}*1..3]-(related:Builder)
WHERE related.id <> b.id
WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count, avg_delay_months,
     case_count, open_cases, litigation_weight, regulatory_weight, penalty_lakh,
     related, min(length(lineage)) AS hops
OPTIONAL MATCH (related)-[:DEVELOPED]->(rp:Project)
WHERE rp.status IN ['stalled','cancelled']
WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count, avg_delay_months,
     case_count, open_cases, litigation_weight, regulatory_weight, penalty_lakh,
     related, hops, count(DISTINCT rp) AS related_stalled
WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count, avg_delay_months,
     case_count, open_cases, litigation_weight, regulatory_weight, penalty_lakh,
     collect(CASE WHEN related IS NOT NULL AND (related_stalled > 0 OR related.status = 'insolvent')
                  THEN {name: related.name, hops: hops, stalled: related_stalled} END) AS flags

WITH b, total_projects, delivered_count, ongoing_count, stalled_count, on_time_count, avg_delay_months,
     case_count, open_cases, litigation_weight, regulatory_weight, penalty_lakh,
     [f IN flags WHERE f IS NOT NULL] AS flagged

RETURN b.id AS id, b.name AS name, b.hq_city AS hq_city, b.founded_year AS founded_year,
       b.status AS status, b.listed AS listed, b.cin AS cin,
       total_projects, delivered_count, ongoing_count, stalled_count, on_time_count,
       avg_delay_months, case_count, open_cases, litigation_weight,
       regulatory_weight, penalty_lakh,
       reduce(m = 0.0, f IN flagged | CASE WHEN 1.0 / f.hops > m THEN 1.0 / f.hops ELSE m END) AS network_exposure,
       [f IN flagged | f.name + ' (' + toString(f.hops) + ' hop' + CASE WHEN f.hops = 1 THEN '' ELSE 's' END + ')'] AS network_flagged
`;

type SignalRow = Omit<TrustBreakdown, 'trust_score' | 'band' | 'deductions'> & {
  case_count: number;
};

export async function getBuilderTrust(builderId: string): Promise<TrustBreakdown> {
  const row = await runQuerySingle<SignalRow>(BUILDER_SIGNALS, { builderId });
  if (!row) throw AppError.notFound('That builder');
  return scoreBuilder(row);
}

/**
 * Turns raw graph signals into a 0–100 score plus a human-readable list of what
 * cost the builder points. Kept in TypeScript (rather than buried in Cypher) so
 * the weighting is easy to read, unit-test and explain in the UI.
 */
export function scoreBuilder(row: SignalRow): TrustBreakdown {
  const deductions: Deduction[] = [];
  const track = Math.max(row.total_projects, 1);

  const stalledRatio = row.stalled_count / track;
  const stalledPenalty = round(Math.min(stalledRatio, 0.5) * 60);
  if (stalledPenalty > 0) {
    deductions.push({
      label: 'Stalled or cancelled projects',
      points: stalledPenalty,
      detail: `${row.stalled_count} of ${row.total_projects} projects are stalled or cancelled.`,
    });
  }

  const delayPenalty = round(Math.min(row.avg_delay_months, 36) / 36 * 20);
  if (delayPenalty > 0) {
    deductions.push({
      label: 'Handover delays',
      points: delayPenalty,
      detail: `Average slippage of ${row.avg_delay_months.toFixed(1)} months against promised possession.`,
    });
  }

  const litigationPenalty = round(Math.min(row.litigation_weight / track, 1.5) / 1.5 * 20);
  if (litigationPenalty > 0) {
    deductions.push({
      label: 'Litigation exposure',
      points: litigationPenalty,
      detail: `${row.open_cases} open case${row.open_cases === 1 ? '' : 's'} out of ${row.case_count} filed, weighted by forum severity.`,
    });
  }

  const regulatoryPenalty = round(Math.min(row.regulatory_weight / track, 1.0) * 15);
  if (regulatoryPenalty > 0) {
    deductions.push({
      label: 'Regulatory action',
      points: regulatoryPenalty,
      detail: `₹${row.penalty_lakh.toFixed(0)} lakh in RERA penalties across the portfolio.`,
    });
  }

  const networkPenalty = round(row.network_exposure * 15);
  if (networkPenalty > 0) {
    deductions.push({
      label: 'Connected-entity risk',
      points: networkPenalty,
      detail: `Linked by directors, JVs or ownership to ${row.network_flagged.length} entit${row.network_flagged.length === 1 ? 'y' : 'ies'} with stalled projects or insolvency.`,
    });
  }

  const experienceBonus = round(Math.min(row.delivered_count / 15, 1) * 10);
  const unproven = row.total_projects === 0;

  const raw = unproven
    ? 50
    : 100 -
      stalledPenalty -
      delayPenalty -
      litigationPenalty -
      regulatoryPenalty -
      networkPenalty +
      experienceBonus;

  const trust_score = Math.max(0, Math.min(100, Math.round(raw)));

  return {
    ...row,
    trust_score,
    band: toBand(trust_score, unproven),
    deductions: deductions.sort((a, b) => b.points - a.points),
  };
}

function toBand(score: number, unproven: boolean): TrustBand {
  if (unproven) return 'Watch';
  if (score >= 78) return 'Strong';
  if (score >= 60) return 'Stable';
  if (score >= 40) return 'Watch';
  return 'High risk';
}

const round = (n: number) => Math.round(n * 10) / 10;

/* ------------------------------------------------------------------ *
 * Flagship multi-hop query: hidden corporate lineage
 * ------------------------------------------------------------------ */

/**
 * Cypher cannot parameterise the bounds of a variable-length pattern, so the
 * hop limit is the one value interpolated into query text. It is clamped to a
 * small integer here, meaning no caller-supplied string ever reaches Cypher.
 */
function lineageQuery(maxHops: number): string {
  const hops = Math.min(Math.max(Math.trunc(maxHops) || 2, 1), 5);
  return `
MATCH (b:Builder {id: $builderId})
MATCH lineage = (b)-[:${LINEAGE_RELS}*1..${hops}]-(related:Builder)
WHERE related.id <> b.id
WITH related, lineage, length(lineage) AS hops
ORDER BY hops ASC
WITH related, head(collect(lineage)) AS shortest, min(hops) AS hops
OPTIONAL MATCH (related)-[:DEVELOPED]->(rp:Project)
OPTIONAL MATCH (oc:LitigationCase)-[:FILED_AGAINST]->(related)
WHERE oc.status = 'open'
WITH related, shortest, hops,
     count(DISTINCT rp)                                                        AS project_count,
     count(DISTINCT CASE WHEN rp.status IN ['stalled','cancelled'] THEN rp END) AS stalled_count,
     count(DISTINCT oc)                                                        AS open_cases
RETURN related.id     AS id,
       related.name   AS name,
       related.status AS status,
       hops,
       [r IN relationships(shortest) | type(r)]        AS via,
       [n IN nodes(shortest) | coalesce(n.name, n.id)] AS path_names,
       project_count, stalled_count, open_cases,
       (stalled_count > 0 OR open_cases > 0 OR related.status = 'insolvent') AS risk_flag
ORDER BY risk_flag DESC, hops ASC, stalled_count DESC
LIMIT $limit
`;
}

export function getLineage(builderId: string, maxHops = 4, limit = 25) {
  return runQuery<LineageHit>(lineageQuery(maxHops), { builderId, limit });
}

/* ------------------------------------------------------------------ *
 * Ego network for the graph visualisation
 * ------------------------------------------------------------------ */

const EGO_NETWORK = `
MATCH (b:Builder {id: $builderId})
MATCH path = (b)-[:${LINEAGE_RELS}*1..2]-(other)
WHERE other:Builder OR other:Person
WITH collect(path) AS paths, b
WITH b, reduce(ns = [], p IN paths | ns + nodes(p)) AS allNodes,
        reduce(rs = [], p IN paths | rs + relationships(p)) AS allRels
UNWIND (allNodes + [b]) AS n
WITH b, allRels, collect(DISTINCT n) AS nodes
OPTIONAL MATCH (nb:Builder)-[:DEVELOPED]->(sp:Project)
WHERE nb IN nodes AND sp.status IN ['stalled','cancelled']
WITH b, allRels, nodes, collect(DISTINCT nb.id) AS riskyIds
RETURN [n IN nodes | {
          id: n.id,
          label: labels(n)[0],
          name: n.name,
          meta: CASE WHEN n:Builder THEN n.hq_city ELSE coalesce('DIN ' + n.din, '') END,
          risk: n.id IN riskyIds OR coalesce(n.status,'') = 'insolvent'
       }] AS nodes,
       [r IN allRels | {
          source: startNode(r).id,
          target: endNode(r).id,
          type: type(r)
       }] AS edges
`;

export async function getEgoNetwork(builderId: string): Promise<GraphPayload> {
  const row = await runQuerySingle<GraphPayload>(EGO_NETWORK, { builderId });
  if (!row) return { nodes: [], edges: [] };
  const seen = new Set<string>();
  const edges = row.edges.filter((e) => {
    const key = [e.source, e.target, e.type].sort().join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { nodes: row.nodes, edges };
}

/** Exported for `npm run check:cypher`, which parses every statement offline. */
export const CYPHER = {
  LIST_BUILDERS,
  BUILDER_SIGNALS,
  LINEAGE: lineageQuery(3),
  EGO_NETWORK,
};
