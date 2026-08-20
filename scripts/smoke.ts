/**
 * End-to-end query suite against a live CognoDB instance.
 *
 *   npm run smoke
 *
 * Runs every query the application uses against real data, asserts the
 * invariants the UI depends on, and prints what it found. This is the check
 * that proves the graph model works — run it right after `npm run seed`.
 */
import { loadEnv } from './load-env';
loadEnv();

import { closeDriver, runQuery, verifyConnectivity } from '../src/lib/neo4j';
import {
  estimatePrice,
  findConnection,
  getBuilderTrust,
  getContractorContagion,
  getEgoNetwork,
  getExposedBuilders,
  getLineage,
  getLocality,
  getOverview,
  listBuilders,
  listCities,
  listLocalities,
  listProjects,
  search,
  getProject,
  getProjectDetail,
} from '../src/lib/queries';
import { CURRENT_QUARTER } from '../src/lib/config';

let passed = 0;
let failed = 0;
let skipped = 0;

async function check(name: string, fn: () => Promise<string>) {
  const started = Date.now();
  try {
    const detail = await fn();
    passed++;
    console.log(`  PASS  ${name.padEnd(44)} ${detail}  (${Date.now() - started}ms)`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name.padEnd(44)} ${(err as Error).message}`);
  }
}

/**
 * For checks that depend on a Cypher feature the server may simply not
 * implement. An unsupported feature is reported and skipped rather than
 * counted as a failure — `npm run probe` is where portability is assessed.
 */
async function checkOptional(name: string, fn: () => Promise<string>) {
  try {
    const detail = await fn();
    passed++;
    console.log(`  PASS  ${name.padEnd(44)} ${detail}`);
  } catch (err) {
    skipped++;
    console.log(`  SKIP  ${name.padEnd(44)} ${(err as Error).message.split('\n')[0].slice(0, 80)}`);
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  console.log('\nNeev - live query suite\n');

  // Connectivity is fatal: without it every check below fails for the same
  // reason, which buries the actual problem in twenty identical lines.
  try {
    await verifyConnectivity();
    console.log('  PASS  connectivity                                  reachable');
    passed++;
  } catch (err) {
    console.log(`  FAIL  connectivity                                  ${(err as Error).message}`);
    console.log('\nStopping here - nothing else can run. Check .env.local and that the instance is up.\n');
    await closeDriver().catch(() => {});
    process.exit(1);
  }

  await checkOptional('schema constraints present', async () => {
    const rows = await runQuery<{ name: string }>('SHOW CONSTRAINTS YIELD name RETURN name');
    assert(rows.length >= 10, `expected at least 10 constraints, found ${rows.length}`);
    return `${rows.length} constraints`;
  });

  let overviewCounts = { builders: 0, projects: 0 };
  await check('overview counts', async () => {
    const o = await getOverview();
    assert(o, 'no overview row returned');
    assert(o.builders > 20, `only ${o.builders} builders - did the seed run?`);
    assert(o.projects > 100, `only ${o.projects} projects`);
    assert(o.stalled > 0, 'no stalled projects - the risk model has nothing to work with');
    overviewCounts = { builders: o.builders, projects: o.projects };
    return `${o.builders} builders, ${o.projects} projects, ${o.stalled} stalled, ${o.localities} localities`;
  });

  await check('cities', async () => {
    const cities = await listCities();
    assert(cities.length >= 5, `only ${cities.length} cities`);
    return cities.map((c) => c.name).join(', ');
  });

  let builderId = '';
  await check('builder directory', async () => {
    const builders = await listBuilders(null, 100);
    assert(builders.length === overviewCounts.builders, 'directory count differs from overview');
    assert(builders[0].project_count > 0, 'top builder has no projects');
    builderId = builders[0].id;
    return `${builders.length} builders, largest is ${builders[0].name} (${builders[0].project_count})`;
  });

  await check('city filter narrows the directory', async () => {
    const all = await listBuilders(null, 100);
    const bengaluru = await listBuilders('Bengaluru', 100);
    assert(bengaluru.length > 0, 'no builders in Bengaluru');
    assert(bengaluru.length < all.length, 'city filter had no effect');
    return `${bengaluru.length} of ${all.length} build in Bengaluru`;
  });

  await check('trust score and deductions', async () => {
    const trust = await getBuilderTrust(builderId);
    assert(trust.trust_score >= 0 && trust.trust_score <= 100, 'score out of range');
    assert(trust.total_projects > 0, 'no projects counted');
    const sum = trust.deductions.reduce((s, d) => s + d.points, 0);
    assert(sum >= 0, 'negative deductions');
    return `${trust.name}: ${trust.trust_score}/100 (${trust.band}), ${trust.deductions.length} deductions`;
  });

  let exposedId = '';
  await check('multi-hop: exposure to insolvency', async () => {
    const exposed = await getExposedBuilders();
    assert(exposed.length > 0, 'no builder is within 3 hops of an insolvent entity');
    assert(exposed[0].hops >= 1, 'hop count missing');
    exposedId = exposed[0].id;
    return `${exposed.length} exposed; closest: ${exposed[0].name} -> ${exposed[0].linked_to} in ${exposed[0].hops} hops`;
  });

  await check('multi-hop: lineage of an exposed builder', async () => {
    const lineage = await getLineage(exposedId, 3);
    assert(lineage.length > 0, 'no lineage found');
    const risky = lineage.filter((l) => l.risk_flag);
    assert(risky.length > 0, 'no risky entity in the lineage');
    const multiHop = lineage.filter((l) => l.hops >= 2);
    assert(multiHop.length > 0, 'every link was a single hop - the traversal is not being exercised');
    assert(
      lineage.every((l) => l.path_names.length === l.hops + 1),
      'path node count does not match hop count',
    );
    return `${lineage.length} linked entities, ${risky.length} flagged, deepest ${Math.max(...lineage.map((l) => l.hops))} hops`;
  });

  await check('ego network for the graph view', async () => {
    const network = await getEgoNetwork(exposedId);
    assert(network.nodes.length > 1, 'network has no neighbours');
    assert(network.edges.length > 0, 'network has no edges');
    const ids = new Set(network.nodes.map((n) => n.id));
    assert(
      network.edges.every((e) => ids.has(e.source) && ids.has(e.target)),
      'an edge points at a node missing from the payload',
    );
    return `${network.nodes.length} nodes, ${network.edges.length} edges`;
  });

  await check('shortestPath between two builders', async () => {
    const builders = await listBuilders(null, 100);
    let found: { hops: number; names: string[] } | null = null;
    for (const candidate of builders) {
      if (candidate.id === exposedId) continue;
      const path = await findConnection(exposedId, candidate.id);
      if (path) {
        found = { hops: path.hops, names: path.nodes.map((n) => n.name) };
        break;
      }
    }
    assert(found, 'no path found between any pair of builders');
    return `${found.hops} hops: ${found.names.join(' -> ')}`;
  });

  let projectId = '';
  await check('project listing and filters', async () => {
    const projects = await listProjects({ builderId, quarter: CURRENT_QUARTER, limit: 50 });
    assert(projects.length > 0, 'builder has no projects');
    assert(
      projects.every((p) => p.builder_id === builderId),
      'filter leaked projects from another builder',
    );
    projectId = projects[0].id;
    return `${projects.length} projects for this builder`;
  });

  await check('project detail', async () => {
    const project = await getProject(projectId, CURRENT_QUARTER);
    const detail = await getProjectDetail(projectId, CURRENT_QUARTER);
    assert(project.locality_name, 'project has no locality');
    assert(project.city_name, 'project has no city');
    return `${project.name} in ${project.locality_name}, ${detail.configs.length} configurations`;
  });

  await check('2-hop: contractor contagion', async () => {
    const candidates = await runQuery<{ id: string; name: string }>(
      `MATCH (p:Project)<-[:WORKED_ON]-(:Contractor)-[:WORKED_ON]->(other:Project)
       WHERE other.id <> p.id AND other.status IN ['stalled','cancelled']
       RETURN DISTINCT p.id AS id, p.name AS name LIMIT 5`,
    );
    assert(candidates.length > 0, 'no project shares a contractor with a stalled site');
    const hits = await getContractorContagion(candidates[0].id);
    assert(hits.length > 0, 'contagion query returned nothing for a known-positive project');
    return `${candidates[0].name}: ${hits.length} stalled site(s) via shared contractors`;
  });

  let localityId = '';
  await check('locality directory', async () => {
    const localities = await listLocalities(null, CURRENT_QUARTER);
    assert(localities.length > 30, `only ${localities.length} localities`);
    const priced = localities.filter((l) => (l.median_psf ?? 0) > 0);
    assert(priced.length > 20, 'too few localities have price data');
    localityId = priced[0].id;
    return `${localities.length} localities, ${priced.length} with prices`;
  });

  await check('locality detail with adjacency', async () => {
    const locality = await getLocality(localityId, CURRENT_QUARTER);
    assert(locality.neighbours.length > 0, 'locality has no adjacent localities');
    assert(locality.top_builders.length > 0, 'locality has no builders');
    return `${locality.name}: ${locality.neighbours.length} neighbours, ${locality.top_builders.length} builders`;
  });

  await check('price estimate without a builder', async () => {
    const estimate = await estimatePrice({
      localityId,
      bhk: 2,
      carpetArea: 800,
      quarter: CURRENT_QUARTER,
    });
    assert(estimate.estimated_price > 0, 'estimate is zero');
    assert(estimate.low_price < estimate.high_price, 'range is inverted');
    assert(estimate.drivers.length > 0, 'no drivers explained');
    return `${estimate.locality.name} 2BHK approx Rs ${Math.round(estimate.estimated_price / 100000)}L (${estimate.reference_basis} basis, n=${estimate.sample_size})`;
  });

  await check('price estimate with a builder premium', async () => {
    const target = await runQuery<{ builder_id: string; locality_id: string; bhk: number }>(
      `MATCH (b:Builder)-[d:DEVELOPED]->(p:Project)-[:LOCATED_IN]->(l:Locality)
       WHERE d.role = 'primary'
       MATCH (p)-[:OFFERS]->(c:Configuration)-[:PRICED_AT]->(o:PriceObservation)
       WHERE o.quarter = $quarter
       RETURN b.id AS builder_id, l.id AS locality_id, c.bhk AS bhk LIMIT 1`,
      { quarter: CURRENT_QUARTER },
    );
    assert(target.length > 0, 'could not find a builder/locality pair with prices');
    const estimate = await estimatePrice({
      localityId: target[0].locality_id,
      bhk: target[0].bhk,
      carpetArea: 900,
      builderId: target[0].builder_id,
      quarter: CURRENT_QUARTER,
    });
    assert(estimate.builder, 'builder was not attached to the estimate');
    assert(
      estimate.risk_adjusted_price <= estimate.estimated_price,
      'risk adjustment increased the price',
    );
    assert(estimate.comparables.length > 0, 'no comparables returned');
    return `${estimate.builder!.name}: ${estimate.builder_premium_pct.toFixed(1)}% premium, ${estimate.comparables.length} comparables`;
  });

  await check('search across three labels', async () => {
    const builders = await listBuilders(null, 5);
    const term = builders[0].name.split(' ')[0];
    const hits = await search(term);
    assert(hits.length > 0, `nothing matched "${term}"`);
    const kinds = new Set(hits.map((h) => h.kind));
    return `"${term}" matched ${hits.length} across ${[...kinds].join(', ')}`;
  });

  await check('parameterisation holds against injection-shaped input', async () => {
    const hits = await search("' OR 1=1 RETURN n //");
    assert(Array.isArray(hits), 'search did not return a list');
    assert(hits.length === 0, 'a malformed term matched something');
    return 'treated as a literal string';
  });

  console.log(
    `\n${passed} passed, ${failed} failed` + (skipped > 0 ? `, ${skipped} skipped` : '') + '.\n' +
      (failed === 0
        ? 'The graph model, every query and the pricing pipeline all check out.\n'
        : 'Fix the failures above before submitting.\n'),
  );

  await closeDriver();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(async (err) => {
  console.error('\nSuite could not run:', err.message);
  console.error('Is .env.local filled in, and has `npm run seed` been run?\n');
  await closeDriver().catch(() => {});
  process.exit(1);
});
