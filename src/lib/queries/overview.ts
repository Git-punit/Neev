import { runQuery, runQuerySingle } from '../neo4j';

const OVERVIEW = `
MATCH (b:Builder)
WITH count(b) AS builders
MATCH (p:Project)
WITH builders, count(p) AS projects,
     count(CASE WHEN p.status IN ['stalled','cancelled'] THEN 1 END) AS stalled
MATCH (l:Locality)
WITH builders, projects, stalled, count(l) AS localities
MATCH (c:City)
WITH builders, projects, stalled, localities, count(c) AS cities
MATCH (:Person)-[d:DIRECTOR_OF]->(:Builder)
RETURN builders, projects, stalled, localities, cities, count(d) AS directorships
`;

export type Overview = {
  builders: number;
  projects: number;
  stalled: number;
  localities: number;
  cities: number;
  directorships: number;
};

export function getOverview() {
  return runQuerySingle<Overview>(OVERVIEW);
}

/**
 * The headline query of the whole application.
 *
 * Find builders that are selling homes today and are within three hops — through
 * shared directors, joint ventures or holding companies — of a builder that has
 * already gone insolvent. This is exactly the connection a buyer cannot see on a
 * brochure, and exactly the query a relational schema turns into a recursive CTE
 * over a union of three join tables.
 */
const EXPOSED_BUILDERS = `
MATCH (b:Builder)
WHERE b.status = 'active'
MATCH path = (b)-[:DIRECTOR_OF|JV_WITH|SUBSIDIARY_OF*1..3]-(risky:Builder)
WHERE risky.id <> b.id AND risky.status = 'insolvent'
WITH b, risky, min(length(path)) AS hops
MATCH (b)-[:DEVELOPED]->(p:Project)
WHERE p.status = 'under_construction'
WITH b, risky, hops, count(DISTINCT p) AS live_projects, sum(p.units) AS live_units
RETURN b.id        AS id,
       b.name      AS name,
       risky.id    AS linked_id,
       risky.name  AS linked_to,
       hops, live_projects, live_units
ORDER BY hops ASC, live_units DESC
LIMIT 6
`;

export type ExposedBuilder = {
  id: string;
  name: string;
  linked_id: string;
  linked_to: string;
  hops: number;
  live_projects: number;
  live_units: number;
};

export function getExposedBuilders() {
  return runQuery<ExposedBuilder>(EXPOSED_BUILDERS);
}

export const CYPHER = { OVERVIEW, EXPOSED_BUILDERS };
