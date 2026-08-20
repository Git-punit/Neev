import { runQuery, runQuerySingle } from '../neo4j';
import { AppError } from '../errors';
import { clamp, median } from '../stats';
import { getBuilderTrust } from './builders';
import type { PriceEstimate, ProjectStatus } from '../types';

const MIN_SAMPLE = 6;

/**
 * Gathers three concentric price baskets in one traversal: the locality itself,
 * its graph neighbours (ADJACENT_TO), and the whole city. Thin data in one
 * locality is filled in by walking one hop out — the fallback is a graph
 * traversal, not a hand-maintained "nearby areas" table.
 */
const PRICE_BASKETS = `
MATCH (l:Locality {id: $localityId})-[:IN_CITY]->(c:City)

OPTIONAL MATCH (l)<-[:LOCATED_IN]-(:Project)-[:OFFERS]->(cfg:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter AND cfg.bhk = $bhk
WITH l, c, collect(po.psf) AS local_psf, collect(cfg.carpet_area_sqft) AS local_areas

OPTIONAL MATCH (l)-[:ADJACENT_TO]-(adj:Locality)
OPTIONAL MATCH (adj)<-[:LOCATED_IN]-(:Project)-[:OFFERS]->(acfg:Configuration)-[:PRICED_AT]->(apo:PriceObservation)
WHERE apo.quarter = $quarter AND acfg.bhk = $bhk
WITH l, c, local_psf, local_areas, adj, collect(apo.psf) AS adj_batch
WITH l, c, local_psf, local_areas,
     [x IN collect(adj.name) WHERE x IS NOT NULL] AS neighbours,
     reduce(acc = [], b IN collect(adj_batch) | acc + b) AS adj_psf

OPTIONAL MATCH (c)<-[:IN_CITY]-(:Locality)<-[:LOCATED_IN]-(:Project)-[:OFFERS]->(ccfg:Configuration)-[:PRICED_AT]->(cpo:PriceObservation)
WHERE cpo.quarter = $quarter AND ccfg.bhk = $bhk

RETURN l.id   AS locality_id,
       l.name AS locality_name,
       c.name AS city_name,
       local_psf, local_areas, neighbours, adj_psf,
       collect(cpo.psf) AS city_psf
`;

type BasketRow = {
  locality_id: string;
  locality_name: string;
  city_name: string;
  local_psf: number[];
  local_areas: number[];
  neighbours: string[];
  adj_psf: number[];
  city_psf: number[];
};

/**
 * How much more (or less) per square foot this builder's stock sells for than
 * the median of every other project in the same localities. Comparing a builder
 * against its own locality peers is only meaningful because the graph already
 * knows which localities it operates in.
 */
const BUILDER_PREMIUM = `
MATCH (b:Builder {id: $builderId})-[d:DEVELOPED]->(p:Project)-[:LOCATED_IN]->(l:Locality)
WHERE d.role = 'primary'
MATCH (p)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter
WITH l, avg(po.psf) AS builder_psf
MATCH (l)<-[:LOCATED_IN]-(op:Project)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(opo:PriceObservation)
WHERE opo.quarter = $quarter
WITH l, builder_psf, avg(opo.psf) AS locality_psf
WHERE locality_psf > 0
RETURN avg(builder_psf / locality_psf) AS premium_ratio,
       count(l)                        AS locality_count
`;

const COMPARABLES = `
MATCH (l:Locality {id: $localityId})
OPTIONAL MATCH (l)-[:ADJACENT_TO]-(adj:Locality)
WITH collect(DISTINCT adj) + collect(DISTINCT l) AS zone
UNWIND zone AS z
MATCH (z)<-[:LOCATED_IN]-(p:Project)-[:OFFERS]->(cfg:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter AND cfg.bhk = $bhk
MATCH (b:Builder)-[d:DEVELOPED]->(p)
WHERE d.role = 'primary'
WITH p, b, z, avg(po.psf) AS psf
RETURN p.id     AS project_id,
       p.name   AS project_name,
       b.name   AS builder_name,
       z.name   AS locality_name,
       psf,
       p.status AS status
ORDER BY abs(psf - $reference) ASC
LIMIT 8
`;

export type EstimateInput = {
  localityId: string;
  bhk: number;
  carpetArea: number;
  builderId?: string | null;
  quarter: string;
};

export async function estimatePrice(input: EstimateInput): Promise<PriceEstimate> {
  const { localityId, bhk, carpetArea, builderId, quarter } = input;

  const basket = await runQuerySingle<BasketRow>(PRICE_BASKETS, {
    localityId,
    bhk,
    quarter,
  });
  if (!basket) throw AppError.notFound('That locality');

  let reference = median(basket.local_psf);
  let basis: PriceEstimate['reference_basis'] = 'locality';
  let sample = basket.local_psf.length;
  let neighboursUsed: string[] = [];

  if (sample < MIN_SAMPLE) {
    const widened = [...basket.local_psf, ...basket.adj_psf];
    if (widened.length >= MIN_SAMPLE) {
      reference = median(widened);
      basis = 'adjacent';
      sample = widened.length;
      neighboursUsed = basket.neighbours;
    } else if (basket.city_psf.length > 0) {
      reference = median(basket.city_psf);
      basis = 'city';
      sample = basket.city_psf.length;
    }
  }

  if (reference === 0) {
    throw new AppError(
      'not_found',
      'There is no price data for that combination yet.',
      404,
      'Try a different BHK configuration, or a locality with more active projects.',
    );
  }

  const drivers: PriceEstimate['drivers'] = [
    {
      label:
        basis === 'locality'
          ? `${basket.locality_name} median (${bhk} BHK)`
          : basis === 'adjacent'
            ? `${basket.locality_name} + adjacent localities`
            : `${basket.city_name} city median`,
      effect_pct: 0,
      detail:
        basis === 'locality'
          ? `Median of ${sample} current listings for ${bhk} BHK stock in this locality.`
          : basis === 'adjacent'
            ? `Only ${basket.local_psf.length} local data points, so the basket was widened one hop to ${neighboursUsed.join(', ')}.`
            : `Too little nearby data, so the city-wide ${bhk} BHK median was used.`,
    },
  ];

  // Size adjustment: smaller-than-typical units carry a per-square-foot premium.
  const typicalArea = median(basket.local_areas) || carpetArea;
  const sizeFactor = clamp(Math.pow(typicalArea / carpetArea, 0.2), 0.93, 1.07);
  if (Math.abs(sizeFactor - 1) > 0.005) {
    drivers.push({
      label: 'Unit size adjustment',
      effect_pct: (sizeFactor - 1) * 100,
      detail: `${carpetArea} sq ft against a typical ${typicalArea} sq ft ${bhk} BHK here.`,
    });
  }

  let premiumRatio = 1;
  let builderInfo: PriceEstimate['builder'] = null;

  if (builderId) {
    const [trust, premiumRow] = await Promise.all([
      getBuilderTrust(builderId),
      runQuerySingle<{ premium_ratio: number | null; locality_count: number }>(
        BUILDER_PREMIUM,
        { builderId, quarter },
      ),
    ]);

    premiumRatio = clamp(premiumRow?.premium_ratio ?? 1, 0.7, 1.5);
    builderInfo = {
      id: trust.id,
      name: trust.name,
      trust_score: trust.trust_score,
      band: trust.band,
    };

    drivers.push({
      label: `${trust.name} brand premium`,
      effect_pct: (premiumRatio - 1) * 100,
      detail: `Measured across ${premiumRow?.locality_count ?? 0} localities where this builder competes directly with others.`,
    });
  }

  const estimatedPsf = Math.round(reference * sizeFactor * premiumRatio);
  const estimatedPrice = estimatedPsf * carpetArea;

  const trustScore = builderInfo?.trust_score ?? 60;
  const riskAdjusted = Math.round(estimatedPrice * (0.85 + 0.15 * (trustScore / 100)));

  if (builderInfo) {
    drivers.push({
      label: 'Delivery-risk discount',
      effect_pct: (riskAdjusted / estimatedPrice - 1) * 100,
      detail: `What the trust score of ${trustScore}/100 is worth as negotiating room against the headline ask.`,
    });
  }

  const comparables = await runQuery<{
    project_id: string;
    project_name: string;
    builder_name: string;
    locality_name: string;
    psf: number;
    status: ProjectStatus;
  }>(COMPARABLES, { localityId, bhk, quarter, reference: estimatedPsf });

  return {
    locality: {
      id: basket.locality_id,
      name: basket.locality_name,
      city: basket.city_name,
    },
    bhk,
    carpet_area_sqft: carpetArea,
    reference_psf: reference,
    reference_basis: basis,
    sample_size: sample,
    neighbours_used: neighboursUsed,
    builder: builderInfo,
    builder_premium_pct: (premiumRatio - 1) * 100,
    segment_factor: sizeFactor,
    estimated_psf: estimatedPsf,
    estimated_price: estimatedPrice,
    low_price: Math.round(estimatedPrice * 0.93),
    high_price: Math.round(estimatedPrice * 1.07),
    risk_adjusted_price: riskAdjusted,
    drivers,
    comparables: comparables.map((c) => ({ ...c, psf: Math.round(c.psf) })),
  };
}

export const CYPHER = { PRICE_BASKETS, BUILDER_PREMIUM, COMPARABLES };
