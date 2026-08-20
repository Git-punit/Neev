import { runQuery } from '../neo4j';
import type { ConnectionPath, SearchHit } from '../types';

/**
 * Top-level UNION rather than a CALL subquery: it is the most portable form of
 * "search three labels at once" across openCypher implementations.
 */
const SEARCH = `
MATCH (b:Builder)
WHERE toLower(b.name) CONTAINS $q
RETURN 'builder' AS kind, b.id AS id, b.name AS name, b.hq_city AS context
ORDER BY name LIMIT 5
UNION
MATCH (p:Project)-[:LOCATED_IN]->(l:Locality)-[:IN_CITY]->(c:City)
WHERE toLower(p.name) CONTAINS $q
RETURN 'project' AS kind, p.id AS id, p.name AS name, l.name + ', ' + c.name AS context
ORDER BY name LIMIT 5
UNION
MATCH (l:Locality)-[:IN_CITY]->(c:City)
WHERE toLower(l.name) CONTAINS $q
RETURN 'locality' AS kind, l.id AS id, l.name AS name, c.name AS context
ORDER BY name LIMIT 5
`;

export function search(term: string) {
  const q = term.trim().toLowerCase();
  if (q.length < 2) return Promise.resolve([] as SearchHit[]);
  return runQuery<SearchHit>(SEARCH, { q });
}

/* ------------------------------------------------------------------ *
 * "How are these two builders connected?"
 *
 * shortestPath over a mixed set of relationship types is the query that has
 * no reasonable relational equivalent: the answer is a path of unknown
 * length through nodes of different kinds.
 * ------------------------------------------------------------------ */

const CONNECTION_PATH = `
MATCH (a:Builder {id: $fromId}), (z:Builder {id: $toId})
MATCH path = shortestPath((a)-[:DIRECTOR_OF|JV_WITH|SUBSIDIARY_OF*..8]-(z))
RETURN [n IN nodes(path) | {id: n.id, label: labels(n)[0], name: n.name}] AS nodes,
       [i IN range(0, length(path) - 1) |
          {type: type(relationships(path)[i]),
           from: startNode(relationships(path)[i]).id,
           to:   endNode(relationships(path)[i]).id}]                  AS rels,
       length(path) AS hops
`;

export async function findConnection(fromId: string, toId: string) {
  const rows = await runQuery<ConnectionPath>(CONNECTION_PATH, { fromId, toId });
  return rows[0] ?? null;
}

export const CYPHER = { SEARCH, CONNECTION_PATH };
