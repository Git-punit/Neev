/**
 * Loads the generated dataset into CognoDB.
 *
 *   npm run seed          # wipe and reload
 *   npm run seed -- --keep  # load without wiping
 *
 * Every statement is a parameterised UNWIND batch: one round trip per few
 * hundred rows keeps the free-tier instance comfortable.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import neo4j, { Driver } from 'neo4j-driver';
import { loadEnv } from './load-env';
import { generateDataset, type Row } from './generate';

loadEnv();

const BATCH = 500;

const uri = process.env.NEO4J_URI;
const username = process.env.NEO4J_USERNAME ?? 'cognodb';
const password = process.env.NEO4J_PASSWORD;
const database = process.env.NEO4J_DATABASE ?? 'neo4j';

if (!uri || !password) {
  console.error(
    '\n  Missing NEO4J_URI or NEO4J_PASSWORD.\n' +
      '  Copy .env.example to .env.local and paste the connection details from the CognoDB console.\n',
  );
  process.exit(1);
}

const keep = process.argv.includes('--keep');

async function run(driver: Driver, cypher: string, params: Record<string, unknown> = {}) {
  const session = driver.session({ database, defaultAccessMode: neo4j.session.WRITE });
  try {
    await session.executeWrite((tx) => tx.run(cypher, params));
  } finally {
    await session.close();
  }
}

async function loadBatched(driver: Driver, label: string, rows: Row[], cypher: string) {
  const started = Date.now();
  for (let i = 0; i < rows.length; i += BATCH) {
    await run(driver, cypher, { rows: rows.slice(i, i + BATCH) });
    process.stdout.write(`\r  ${label.padEnd(24)} ${Math.min(i + BATCH, rows.length)}/${rows.length}`);
  }
  const ms = Date.now() - started;
  process.stdout.write(`\r  ${label.padEnd(24)} ${rows.length} rows in ${(ms / 1000).toFixed(1)}s\n`);
}

async function main() {
  const driver = neo4j.driver(uri!, neo4j.auth.basic(username, password!), {
    disableLosslessIntegers: true,
    connectionTimeout: 15_000,
  });

  try {
    await driver.verifyConnectivity({ database });
    console.log(`\nConnected to ${uri}\n`);
  } catch (err) {
    console.error(`\n  Could not reach ${uri}\n  ${(err as Error).message}\n`);
    await driver.close();
    process.exit(1);
  }

  console.log('Applying schema…');
  const schema = readFileSync(resolve(process.cwd(), 'cypher/schema.cypher'), 'utf8');
  const statements = schema
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('//'));

  let applied = 0;
  const rejected: string[] = [];

  for (const statement of statements) {
    try {
      await run(driver, statement);
      applied++;
    } catch (err) {
      // Constraint DDL is the least portable part of Cypher. A server that
      // rejects it does not stop the load — every write below uses MERGE, so
      // the resulting graph is identical, just slower to build and to query.
      rejected.push(`${statement.split('\n')[0].slice(0, 72)} -> ${(err as Error).message.split('\n')[0]}`);
    }
  }

  console.log(`  ${applied}/${statements.length} applied`);
  if (rejected.length > 0) {
    console.log('\n  The server rejected these schema statements:');
    for (const line of rejected) console.log(`    ! ${line}`);
    console.log(
      '\n  Continuing without them. MERGE keeps the load correct, but without\n' +
        '  indexes it will be slow on a free instance and multi-hop queries will\n' +
        '  fall back to label scans. Run `npm run probe` for a full capability report.\n',
    );
  }

  if (!keep) {
    console.log('Clearing existing data…');
    // Deleted in slices so a free-tier instance never has to hold the whole
    // delete set in one transaction.
    let deleted = 0;
    for (;;) {
      const session = driver.session({ database, defaultAccessMode: neo4j.session.WRITE });
      const result = await session.executeWrite((tx) =>
        tx.run('MATCH (n) WITH n LIMIT 5000 DETACH DELETE n RETURN count(n) AS c'),
      );
      await session.close();
      const c = result.records[0]?.get('c') ?? 0;
      deleted += Number(c);
      if (Number(c) === 0) break;
    }
    console.log(`  removed ${deleted} nodes\n`);
  }

  const data = generateDataset();
  console.log('Loading nodes…');

  await loadBatched(driver, 'City', data.cities, `
    UNWIND $rows AS row
    MERGE (c:City {id: row.id})
    SET c.name = row.name, c.state = row.state, c.tier = row.tier, c.rera = row.rera
  `);

  await loadBatched(driver, 'Locality', data.localities, `
    UNWIND $rows AS row
    MERGE (l:Locality {id: row.id})
    SET l.name = row.name, l.micromarket = row.micromarket,
        l.base_psf = row.base_psf, l.yoy_growth = row.yoy_growth
    WITH l, row
    MATCH (c:City {id: row.city_id})
    MERGE (l)-[:IN_CITY]->(c)
  `);

  await loadBatched(driver, 'Locality adjacency', data.adjacencies, `
    UNWIND $rows AS row
    MATCH (a:Locality {id: row.from}), (b:Locality {id: row.to})
    MERGE (a)-[:ADJACENT_TO]->(b)
  `);

  await loadBatched(driver, 'Person', data.persons, `
    UNWIND $rows AS row
    MERGE (p:Person {id: row.id})
    SET p.name = row.name, p.din = row.din
  `);

  await loadBatched(driver, 'Builder', data.builders, `
    UNWIND $rows AS row
    MERGE (b:Builder {id: row.id})
    SET b.name = row.name, b.hq_city = row.hq_city, b.founded_year = row.founded_year,
        b.status = row.status, b.listed = row.listed, b.cin = row.cin
  `);

  await loadBatched(driver, 'Contractor', data.contractors, `
    UNWIND $rows AS row
    MERGE (c:Contractor {id: row.id})
    SET c.name = row.name, c.specialisation = row.specialisation
  `);

  await loadBatched(driver, 'Project', data.projects, `
    UNWIND $rows AS row
    MERGE (p:Project {id: row.id})
    SET p.name = row.name, p.launch_year = row.launch_year,
        p.promised_possession_year = row.promised_possession_year,
        p.possession_year = row.possession_year, p.delay_months = row.delay_months,
        p.status = row.status, p.segment = row.segment, p.units = row.units,
        p.rera_id = row.rera_id
    WITH p, row
    MATCH (l:Locality {id: row.locality_id})
    MERGE (p)-[:LOCATED_IN]->(l)
  `);

  await loadBatched(driver, 'Configuration', data.configs, `
    UNWIND $rows AS row
    MERGE (c:Configuration {id: row.id})
    SET c.bhk = row.bhk, c.carpet_area_sqft = row.carpet_area_sqft
    WITH c, row
    MATCH (p:Project {id: row.project_id})
    MERGE (p)-[:OFFERS]->(c)
  `);

  await loadBatched(driver, 'PriceObservation', data.prices, `
    UNWIND $rows AS row
    MERGE (o:PriceObservation {id: row.id})
    SET o.quarter = row.quarter, o.psf = row.psf, o.source = row.source
    WITH o, row
    MATCH (c:Configuration {id: row.config_id})
    MERGE (c)-[:PRICED_AT]->(o)
  `);

  await loadBatched(driver, 'LitigationCase', data.cases, `
    UNWIND $rows AS row
    MERGE (l:LitigationCase {id: row.id})
    SET l.case_no = row.case_no, l.forum = row.forum, l.year = row.year,
        l.type = row.type, l.status = row.status, l.claim_amount_cr = row.claim_amount_cr
    WITH l, row
    MATCH (b:Builder {id: row.builder_id})
    MERGE (l)-[:FILED_AGAINST]->(b)
    WITH l, row
    MATCH (p:Project {id: row.project_id})
    MERGE (l)-[:CONCERNS]->(p)
  `);

  await loadBatched(driver, 'RegulatoryAction', data.actions, `
    UNWIND $rows AS row
    MERGE (a:RegulatoryAction {id: row.id})
    SET a.authority = row.authority, a.year = row.year, a.type = row.type,
        a.amount_lakh = row.amount_lakh
    WITH a, row
    MATCH (b:Builder {id: row.builder_id})
    MERGE (a)-[:ISSUED_TO]->(b)
    WITH a, row
    MATCH (p:Project {id: row.project_id})
    MERGE (a)-[:RELATES_TO]->(p)
  `);

  console.log('\nLoading relationships…');

  await loadBatched(driver, 'DIRECTOR_OF', data.directorships, `
    UNWIND $rows AS row
    MATCH (p:Person {id: row.person_id}), (b:Builder {id: row.builder_id})
    MERGE (p)-[d:DIRECTOR_OF]->(b)
    SET d.from_year = row.from_year, d.role = row.role
  `);

  await loadBatched(driver, 'JV_WITH', data.jvs, `
    UNWIND $rows AS row
    MATCH (a:Builder {id: row.from}), (b:Builder {id: row.to})
    MERGE (a)-[j:JV_WITH]->(b)
    SET j.since = row.since
  `);

  await loadBatched(driver, 'SUBSIDIARY_OF', data.subsidiaries, `
    UNWIND $rows AS row
    MATCH (a:Builder {id: row.from}), (b:Builder {id: row.to})
    MERGE (a)-[s:SUBSIDIARY_OF]->(b)
    SET s.stake_pct = row.stake_pct
  `);

  await loadBatched(driver, 'DEVELOPED', data.developments, `
    UNWIND $rows AS row
    MATCH (b:Builder {id: row.builder_id}), (p:Project {id: row.project_id})
    MERGE (b)-[d:DEVELOPED]->(p)
    SET d.role = row.role, d.share = row.share
  `);

  await loadBatched(driver, 'WORKED_ON', data.contracts, `
    UNWIND $rows AS row
    MATCH (c:Contractor {id: row.contractor_id}), (p:Project {id: row.project_id})
    MERGE (c)-[w:WORKED_ON]->(p)
    SET w.scope = row.scope, w.year = row.year
  `);

  const session = driver.session({ database, defaultAccessMode: neo4j.session.READ });
  const counts = await session.executeRead((tx) =>
    tx.run('MATCH (n) RETURN count(n) AS nodes'),
  );
  const rels = await session.executeRead((tx) =>
    tx.run('MATCH ()-[r]->() RETURN count(r) AS rels'),
  );
  await session.close();

  console.log(
    `\nDone. ${counts.records[0].get('nodes')} nodes, ${rels.records[0].get('rels')} relationships.\n`,
  );

  await driver.close();
}

main().catch(async (err) => {
  console.error('\nSeed failed:', err.message);
  process.exit(1);
});
