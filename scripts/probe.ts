/**
 * Capability probe — run this first, before `npm run seed`.
 *
 *   npm run probe
 *
 * CognoDB speaks openCypher over Bolt and works with the Neo4j drivers, but no
 * two Cypher implementations support exactly the same surface. This script
 * connects to your instance and tests every language feature this application
 * actually depends on, against a handful of throwaway nodes that it deletes
 * afterwards.
 *
 * If something is unsupported you get one line naming the feature, the query
 * that failed, and what it would break — instead of discovering it halfway
 * through a seed or as twenty red lines in the smoke suite.
 */
import { loadEnv } from './load-env';
loadEnv();

import { closeDriver, runQuery, verifyConnectivity } from '../src/lib/neo4j';

type Probe = {
  name: string;
  cypher: string;
  params?: Record<string, unknown>;
  write?: boolean;
  /** Throw to fail. Returns a short description of what came back. */
  verify: (rows: Record<string, unknown>[]) => string;
  /** Required features abort the run; optional ones only warn. */
  optional?: boolean;
  /** What breaks in the app if this is unsupported. */
  impact: string;
};

const PROBE_LABEL = '__NeevProbe';

const SETUP = `
CREATE (a:${PROBE_LABEL} {id: 'probe-a', name: 'A', n: 1})
CREATE (b:${PROBE_LABEL} {id: 'probe-b', name: 'B', n: 2})
CREATE (c:${PROBE_LABEL} {id: 'probe-c', name: 'C', n: 3})
CREATE (a)-[:PROBE_X {w: 1}]->(b)
CREATE (b)-[:PROBE_Y {w: 2}]->(c)
RETURN 1 AS ok
`;

const TEARDOWN = `MATCH (n:${PROBE_LABEL}) DETACH DELETE n RETURN count(n) AS removed`;

const PROBES: Probe[] = [
  {
    name: 'parameters',
    cypher: 'RETURN $value AS value',
    params: { value: 'ok' },
    verify: (rows) => {
      if (rows[0]?.value !== 'ok') throw new Error('parameter did not round-trip');
      return 'round-trips';
    },
    impact: 'Everything. Every query in this app is parameterised.',
  },
  {
    name: 'UNWIND over a list of maps',
    cypher: 'UNWIND $rows AS row RETURN count(row) AS n',
    params: { rows: [{ id: 'x' }, { id: 'y' }, { id: 'z' }] },
    verify: (rows) => {
      if (rows[0]?.n !== 3) throw new Error(`expected 3, got ${rows[0]?.n}`);
      return 'batched writes will work';
    },
    impact: 'The seed loader — every node and relationship is written this way.',
  },
  {
    name: 'variable-length path with type disjunction',
    cypher: `
      MATCH path = (a:${PROBE_LABEL} {id: 'probe-a'})-[:PROBE_X|PROBE_Y*1..3]-(z:${PROBE_LABEL})
      WHERE z.id <> a.id
      RETURN z.id AS id, length(path) AS hops
      ORDER BY hops
    `,
    verify: (rows) => {
      if (rows.length < 2) throw new Error(`expected 2 reachable nodes, got ${rows.length}`);
      if (rows[1]?.hops !== 2) throw new Error('two-hop traversal did not report length 2');
      return `${rows.length} nodes reached, deepest ${rows[1].hops} hops`;
    },
    impact:
      'The lineage and insolvency-exposure queries. This is the core of the application.',
  },
  {
    name: 'undirected traversal through a shared node',
    cypher: `
      MATCH (a:${PROBE_LABEL} {id: 'probe-a'})-[:PROBE_X|PROBE_Y*2]-(z:${PROBE_LABEL})
      RETURN z.id AS id
    `,
    verify: (rows) => {
      if (rows.length === 0) throw new Error('no node found at exactly two hops');
      return `${rows.length} node(s) at exactly 2 hops`;
    },
    impact:
      'Shared-director detection: DIRECTOR_OF points person-to-company, so the pattern must be walked in both directions.',
  },
  {
    name: 'shortestPath',
    cypher: `
      MATCH (a:${PROBE_LABEL} {id: 'probe-a'}), (c:${PROBE_LABEL} {id: 'probe-c'})
      MATCH path = shortestPath((a)-[:PROBE_X|PROBE_Y*..8]-(c))
      RETURN length(path) AS hops
    `,
    verify: (rows) => {
      if (rows[0]?.hops !== 2) throw new Error(`expected 2 hops, got ${rows[0]?.hops}`);
      return '2 hops as expected';
    },
    impact: 'The connection tracer at /network.',
  },
  {
    name: 'path functions (nodes, relationships, startNode, endNode, type)',
    cypher: `
      MATCH path = (a:${PROBE_LABEL} {id: 'probe-a'})-[:PROBE_X|PROBE_Y*1..2]-(c:${PROBE_LABEL} {id: 'probe-c'})
      RETURN [n IN nodes(path) | n.id]                                     AS ids,
             [r IN relationships(path) | type(r)]                          AS types,
             [r IN relationships(path) | startNode(r).id + '>' + endNode(r).id] AS edges
      LIMIT 1
    `,
    verify: (rows) => {
      const ids = rows[0]?.ids as string[] | undefined;
      const types = rows[0]?.types as string[] | undefined;
      if (!ids || ids.length !== 3) throw new Error('nodes(path) did not return 3 nodes');
      if (!types || types.length !== 2) throw new Error('relationships(path) did not return 2 rels');
      return `${ids.join(' - ')}`;
    },
    impact:
      'Printing the actual chain ("A -director of-> Meera Iyer -director of-> B") in the lineage list and the tracer.',
  },
  {
    name: 'list comprehension with a filter',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      WITH collect(n) AS all
      RETURN [x IN all WHERE x.n > 1 | x.id] AS kept
    `,
    verify: (rows) => {
      const kept = rows[0]?.kept as string[] | undefined;
      if (!kept || kept.length !== 2) throw new Error(`expected 2 kept, got ${kept?.length}`);
      return `${kept.length} of 3 kept`;
    },
    impact: 'Splitting a portfolio into delivered / ongoing / stalled inside one traversal.',
  },
  {
    name: 'reduce()',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      WITH collect(n.n) AS values
      RETURN reduce(total = 0.0, v IN values | total + v) AS total
    `,
    verify: (rows) => {
      if (Number(rows[0]?.total) !== 6) throw new Error(`expected 6, got ${rows[0]?.total}`);
      return 'accumulates correctly';
    },
    impact:
      'Litigation and regulatory weighting, and flattening the adjacent-locality price baskets.',
  },
  {
    name: 'count(DISTINCT CASE WHEN ...)',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      RETURN count(DISTINCT CASE WHEN n.n > 1 THEN n END) AS matched,
             count(n)                                     AS total
    `,
    verify: (rows) => {
      if (rows[0]?.matched !== 2) throw new Error(`expected 2, got ${rows[0]?.matched}`);
      return 'conditional aggregation works';
    },
    impact: 'Every "delivered / stalled / open cases" count in the builder directory and profile.',
  },
  {
    name: 'collect(DISTINCT {map projection})',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      RETURN collect(DISTINCT {id: n.id, name: n.name}) AS items
    `,
    verify: (rows) => {
      const items = rows[0]?.items as unknown[] | undefined;
      if (!items || items.length !== 3) throw new Error(`expected 3 maps, got ${items?.length}`);
      return '3 maps collected';
    },
    impact: 'Project detail (configurations, contractors, cases) and locality neighbours.',
  },
  {
    name: 'head(collect(...)) to keep the shortest path per row',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      WITH n ORDER BY n.n ASC
      RETURN head(collect(n.id)) AS first
    `,
    verify: (rows) => {
      if (rows[0]?.first !== 'probe-a') throw new Error(`expected probe-a, got ${rows[0]?.first}`);
      return 'ordering survives collect()';
    },
    impact: 'Keeping only the shortest lineage path to each related builder.',
  },
  {
    name: 'list slicing inside a comprehension',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      WITH collect({id: n.id}) AS all
      RETURN [x IN all[0..2] WHERE x.id IS NOT NULL] AS top
    `,
    verify: (rows) => {
      const top = rows[0]?.top as unknown[] | undefined;
      if (!top || top.length !== 2) throw new Error(`expected 2, got ${top?.length}`);
      return 'slice + filter works';
    },
    impact: 'The "most active builders here" panel on a locality page.',
  },
  {
    name: 'list-valued grouping key across aggregations',
    cypher: `
      MATCH (n:${PROBE_LABEL})
      WITH collect(n.n) AS batch
      MATCH (m:${PROBE_LABEL})
      WITH batch, m, collect(m.id) AS ids
      RETURN batch, count(m) AS n
    `,
    verify: (rows) => {
      if (rows.length !== 3) throw new Error(`expected 3 groups, got ${rows.length}`);
      return 'lists usable as grouping keys';
    },
    impact:
      'The three-basket price query, which carries a collected list through two further aggregations.',
  },
  {
    name: 'UNION with a per-branch ORDER BY and LIMIT',
    cypher: `
      MATCH (n:${PROBE_LABEL}) WHERE n.n = 1
      RETURN 'first' AS kind, n.id AS id ORDER BY id LIMIT 2
      UNION
      MATCH (n:${PROBE_LABEL}) WHERE n.n > 1
      RETURN 'rest' AS kind, n.id AS id ORDER BY id LIMIT 2
    `,
    verify: (rows) => {
      if (rows.length !== 3) throw new Error(`expected 3 rows, got ${rows.length}`);
      return `${rows.length} rows across 2 branches`;
    },
    impact: 'The search box, which queries three labels in one statement.',
  },
  {
    name: 'toLower() + CONTAINS',
    cypher: `
      MATCH (n:${PROBE_LABEL}) WHERE toLower(n.name) CONTAINS $q
      RETURN count(n) AS n
    `,
    params: { q: 'a' },
    verify: (rows) => {
      if (rows[0]?.n !== 1) throw new Error(`expected 1 match, got ${rows[0]?.n}`);
      return 'case-insensitive matching works';
    },
    impact: 'Search.',
  },
  {
    name: 'CREATE CONSTRAINT ... IF NOT EXISTS',
    cypher: `CREATE CONSTRAINT probe_unique IF NOT EXISTS FOR (n:${PROBE_LABEL}) REQUIRE n.id IS UNIQUE`,
    write: true,
    optional: true,
    verify: () => 'Neo4j 5 DDL accepted',
    impact:
      'Without it the seed still loads (MERGE is used throughout) but runs much slower on a free instance, and multi-hop queries lose their index lookups.',
  },
  {
    name: 'SHOW CONSTRAINTS',
    cypher: 'SHOW CONSTRAINTS YIELD name RETURN count(name) AS n',
    optional: true,
    verify: (rows) => `${rows[0]?.n ?? 0} constraints visible`,
    impact: 'Only used by the smoke suite to confirm the schema applied. Cosmetic.',
  },
];

async function main() {
  console.log('\nNeev - CognoDB capability probe\n');

  try {
    await verifyConnectivity();
    console.log(`  Connected to ${process.env.NEO4J_URI}\n`);
  } catch (err) {
    console.error(`  Could not connect: ${(err as Error).message}`);
    console.error('  Check NEO4J_URI and NEO4J_PASSWORD in .env.local.\n');
    await closeDriver().catch(() => {});
    process.exit(1);
  }

  await reportServerInfo();

  try {
    await runQuery(TEARDOWN, {}, { write: true });
    await runQuery(SETUP, {}, { write: true });
  } catch (err) {
    console.error(`  Could not create probe data: ${(err as Error).message}`);
    console.error('  The account may not have write permission on this database.\n');
    await closeDriver().catch(() => {});
    process.exit(1);
  }

  let required = 0;
  let optional = 0;
  const broken: Probe[] = [];

  for (const probe of PROBES) {
    try {
      const rows = await runQuery(probe.cypher, probe.params ?? {}, { write: probe.write });
      const detail = probe.verify(rows as Record<string, unknown>[]);
      console.log(`  ok    ${probe.name.padEnd(52)} ${detail}`);
      if (probe.optional) optional++;
      else required++;
    } catch (err) {
      broken.push(probe);
      const tag = probe.optional ? 'WARN ' : 'FAIL ';
      console.log(`  ${tag} ${probe.name.padEnd(52)} ${firstLine((err as Error).message)}`);
    }
  }

  // Always clean up, even if probes failed.
  try {
    await runQuery(
      `DROP CONSTRAINT probe_unique IF EXISTS`,
      {},
      { write: true },
    );
  } catch {
    /* the constraint probe may not have run; nothing to drop */
  }
  await runQuery(TEARDOWN, {}, { write: true }).catch(() => {});

  const fatal = broken.filter((p) => !p.optional);
  const warnings = broken.filter((p) => p.optional);

  console.log(
    `\n${required + optional} of ${PROBES.length} features supported` +
      (warnings.length ? `, ${warnings.length} optional missing` : '') +
      (fatal.length ? `, ${fatal.length} REQUIRED missing` : '') +
      '.\n',
  );

  for (const probe of broken) {
    console.log(`  ${probe.optional ? 'Optional' : 'Required'}: ${probe.name}`);
    console.log(`    Impact: ${probe.impact}\n`);
  }

  if (fatal.length === 0) {
    console.log(
      warnings.length === 0
        ? 'Everything this application needs is supported. Run `npm run seed` next.\n'
        : 'Everything required is supported. Run `npm run seed` next.\n',
    );
  } else {
    console.log('Stop here and report the failures above before seeding.\n');
  }

  await closeDriver();
  process.exit(fatal.length > 0 ? 1 : 0);
}

async function reportServerInfo() {
  const attempts = [
    'CALL dbms.components() YIELD name, versions, edition RETURN name, versions, edition',
    'CALL dbms.components()',
  ];
  for (const cypher of attempts) {
    try {
      const rows = await runQuery<Record<string, unknown>>(cypher);
      if (rows.length > 0) {
        const row = rows[0];
        const versions = row.versions as string[] | undefined;
        console.log(
          `  Server: ${row.name ?? 'unknown'} ${versions?.join(', ') ?? ''} ${row.edition ?? ''}`.trimEnd() +
            '\n',
        );
        return;
      }
    } catch {
      /* not every implementation exposes dbms.components() */
    }
  }
  console.log('  Server does not expose dbms.components() - version unknown.\n');
}

function firstLine(message: string) {
  return message.split('\n')[0].slice(0, 96);
}

main().catch(async (err) => {
  console.error('\nProbe could not run:', (err as Error).message);
  await closeDriver().catch(() => {});
  process.exit(1);
});
