import { runQuery, runQuerySingle } from '../neo4j';
import { AppError } from '../errors';
import { median } from '../stats';

export type LocalityRow = {
  id: string;
  name: string;
  city_name: string;
  micromarket: string;
  yoy_growth: number;
  project_count: number;
  stalled_count: number;
  psf_values: number[];
  median_psf?: number;
};

const LIST_LOCALITIES = `
MATCH (l:Locality)-[:IN_CITY]->(c:City)
WHERE $city IS NULL OR c.name = $city
OPTIONAL MATCH (l)<-[:LOCATED_IN]-(p:Project)
OPTIONAL MATCH (p)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter
RETURN l.id          AS id,
       l.name        AS name,
       c.name        AS city_name,
       l.micromarket AS micromarket,
       l.yoy_growth  AS yoy_growth,
       count(DISTINCT p) AS project_count,
       count(DISTINCT CASE WHEN p.status IN ['stalled','cancelled'] THEN p END) AS stalled_count,
       collect(po.psf)   AS psf_values
ORDER BY city_name, name
`;

export async function listLocalities(city: string | null, quarter: string) {
  const rows = await runQuery<LocalityRow>(LIST_LOCALITIES, { city, quarter });
  return rows.map((r) => ({ ...r, median_psf: median(r.psf_values), psf_values: [] }));
}

const LOCALITY_DETAIL = `
MATCH (l:Locality {id: $localityId})-[:IN_CITY]->(c:City)
OPTIONAL MATCH (l)-[:ADJACENT_TO]-(adj:Locality)
WITH l, c, collect(DISTINCT {id: adj.id, name: adj.name}) AS neighbours
OPTIONAL MATCH (l)<-[:LOCATED_IN]-(p:Project)
OPTIONAL MATCH (p)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter
WITH l, c, neighbours,
     count(DISTINCT p) AS project_count,
     count(DISTINCT CASE WHEN p.status IN ['stalled','cancelled'] THEN p END) AS stalled_count,
     collect(po.psf) AS psf_values
OPTIONAL MATCH (b:Builder)-[d:DEVELOPED]->(bp:Project)-[:LOCATED_IN]->(l)
WHERE d.role = 'primary'
WITH l, c, neighbours, project_count, stalled_count, psf_values, b, count(DISTINCT bp) AS n
ORDER BY n DESC
RETURN l.id AS id, l.name AS name, c.name AS city_name,
       l.micromarket AS micromarket, l.yoy_growth AS yoy_growth,
       [x IN neighbours WHERE x.id IS NOT NULL] AS neighbours,
       project_count, stalled_count, psf_values,
       [x IN collect({id: b.id, name: b.name, projects: n})[0..6] WHERE x.id IS NOT NULL] AS top_builders
`;

export type LocalityDetail = LocalityRow & {
  neighbours: { id: string; name: string }[];
  top_builders: { id: string; name: string; projects: number }[];
};

export async function getLocality(localityId: string, quarter: string) {
  const row = await runQuerySingle<LocalityDetail>(LOCALITY_DETAIL, { localityId, quarter });
  if (!row) throw AppError.notFound('That locality');
  return { ...row, median_psf: median(row.psf_values), psf_values: [] };
}

const LIST_CITIES = `
MATCH (c:City)<-[:IN_CITY]-(l:Locality)
RETURN c.name AS name, c.state AS state, count(l) AS locality_count
ORDER BY name
`;

export function listCities() {
  return runQuery<{ name: string; state: string; locality_count: number }>(LIST_CITIES);
}

export const CYPHER = { LIST_LOCALITIES, LOCALITY_DETAIL, LIST_CITIES };
