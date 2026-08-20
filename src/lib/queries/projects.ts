import { runQuery, runQuerySingle } from '../neo4j';
import { AppError } from '../errors';
import type { ContagionHit, ProjectSummary } from '../types';

const PROJECT_FIELDS = `
       p.id                       AS id,
       p.name                     AS name,
       p.status                   AS status,
       p.segment                  AS segment,
       p.launch_year              AS launch_year,
       p.promised_possession_year AS promised_possession_year,
       p.possession_year          AS possession_year,
       p.delay_months             AS delay_months,
       p.units                    AS units,
       p.rera_id                  AS rera_id,
       l.id                       AS locality_id,
       l.name                     AS locality_name,
       c.name                     AS city_name,
       b.id                       AS builder_id,
       b.name                     AS builder_name
`;

const LATEST_PSF = `
OPTIONAL MATCH (p)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter
`;

const LIST_PROJECTS = `
MATCH (b:Builder)-[d:DEVELOPED]->(p:Project)-[:LOCATED_IN]->(l:Locality)-[:IN_CITY]->(c:City)
WHERE d.role = 'primary'
  AND ($builderId  IS NULL OR b.id = $builderId)
  AND ($localityId IS NULL OR l.id = $localityId)
  AND ($city       IS NULL OR c.name = $city)
  AND ($status     IS NULL OR p.status = $status)
${LATEST_PSF}
WITH p, l, c, b, avg(po.psf) AS latest_psf
RETURN ${PROJECT_FIELDS}, latest_psf
ORDER BY p.launch_year DESC, p.name ASC
LIMIT $limit
`;

export type ProjectFilters = {
  builderId?: string | null;
  localityId?: string | null;
  city?: string | null;
  status?: string | null;
  quarter: string;
  limit?: number;
};

export function listProjects(f: ProjectFilters) {
  return runQuery<ProjectSummary>(LIST_PROJECTS, {
    builderId: f.builderId ?? null,
    localityId: f.localityId ?? null,
    city: f.city ?? null,
    status: f.status ?? null,
    quarter: f.quarter,
    limit: f.limit ?? 60,
  });
}

const GET_PROJECT = `
MATCH (b:Builder)-[d:DEVELOPED]->(p:Project {id: $projectId})-[:LOCATED_IN]->(l:Locality)-[:IN_CITY]->(c:City)
WHERE d.role = 'primary'
${LATEST_PSF}
WITH p, l, c, b, avg(po.psf) AS latest_psf
RETURN ${PROJECT_FIELDS}, latest_psf
`;

export async function getProject(projectId: string, quarter: string) {
  const row = await runQuerySingle<ProjectSummary>(GET_PROJECT, { projectId, quarter });
  if (!row) throw AppError.notFound('That project');
  return row;
}

const PROJECT_DETAIL = `
MATCH (p:Project {id: $projectId})
OPTIONAL MATCH (p)-[:OFFERS]->(cfg:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter
WITH p, collect(DISTINCT {bhk: cfg.bhk, carpet_area_sqft: cfg.carpet_area_sqft, psf: po.psf}) AS configs
OPTIONAL MATCH (jv:Builder)-[d:DEVELOPED]->(p)
WHERE d.role = 'jv_partner'
WITH p, configs, collect(DISTINCT {id: jv.id, name: jv.name}) AS jv_partners
OPTIONAL MATCH (con:Contractor)-[w:WORKED_ON]->(p)
WITH p, configs, jv_partners,
     collect(DISTINCT {id: con.id, name: con.name, scope: w.scope}) AS contractors
OPTIONAL MATCH (lc:LitigationCase)-[:CONCERNS]->(p)
WITH p, configs, jv_partners, contractors,
     collect(DISTINCT {forum: lc.forum, type: lc.type, year: lc.year, status: lc.status,
                       claim_cr: lc.claim_amount_cr}) AS cases
OPTIONAL MATCH (ra:RegulatoryAction)-[:RELATES_TO]->(p)
RETURN [x IN configs WHERE x.bhk IS NOT NULL]        AS configs,
       [x IN jv_partners WHERE x.id IS NOT NULL]     AS jv_partners,
       [x IN contractors WHERE x.id IS NOT NULL]     AS contractors,
       [x IN cases WHERE x.forum IS NOT NULL]        AS cases,
       collect(DISTINCT {authority: ra.authority, type: ra.type, year: ra.year,
                         amount_lakh: ra.amount_lakh}) AS actions
`;

export type ProjectDetail = {
  configs: { bhk: number; carpet_area_sqft: number; psf: number }[];
  jv_partners: { id: string; name: string }[];
  contractors: { id: string; name: string; scope: string }[];
  cases: { forum: string; type: string; year: number; status: string; claim_cr: number }[];
  actions: { authority: string; type: string; year: number; amount_lakh: number }[];
};

export async function getProjectDetail(projectId: string, quarter: string) {
  const row = await runQuerySingle<ProjectDetail>(PROJECT_DETAIL, { projectId, quarter });
  return (
    row ?? { configs: [], jv_partners: [], contractors: [], cases: [], actions: [] }
  );
}

/* ------------------------------------------------------------------ *
 * Flagship 2-hop query: execution contagion through shared contractors
 *
 * "Which other sites is this project's contractor also running, and are any
 * of them in trouble?" — one pattern in Cypher, a self-join through a
 * junction table plus a correlated subquery in SQL.
 * ------------------------------------------------------------------ */

const CONTAGION = `
MATCH (p:Project {id: $projectId})<-[:WORKED_ON]-(con:Contractor)-[:WORKED_ON]->(other:Project)
WHERE other.id <> p.id AND other.status IN ['stalled','cancelled']
MATCH (ob:Builder)-[d:DEVELOPED]->(other)-[:LOCATED_IN]->(ol:Locality)
WHERE d.role = 'primary'
RETURN con.id       AS contractor_id,
       con.name     AS contractor_name,
       other.id     AS project_id,
       other.name   AS project_name,
       other.status AS project_status,
       ob.name      AS builder_name,
       ol.name      AS locality_name
ORDER BY contractor_name, project_name
LIMIT 25
`;

export function getContractorContagion(projectId: string) {
  return runQuery<ContagionHit>(CONTAGION, { projectId });
}

export const CYPHER = { LIST_PROJECTS, GET_PROJECT, PROJECT_DETAIL, CONTAGION };
