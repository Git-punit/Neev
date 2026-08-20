/**
 * Parses every Cypher statement in the codebase with Neo4j's own grammar,
 * without needing a database. Catches syntax mistakes before they reach a
 * running instance.
 *
 *   npm run check:cypher
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateSyntax } from '@neo4j-cypher/language-support';

import { CYPHER as builders } from '../src/lib/queries/builders';
import { CYPHER as projects } from '../src/lib/queries/projects';
import { CYPHER as localities } from '../src/lib/queries/localities';
import { CYPHER as pricing } from '../src/lib/queries/pricing';
import { CYPHER as search } from '../src/lib/queries/search';
import { CYPHER as overview } from '../src/lib/queries/overview';

const statements: [string, string][] = [
  ...entries('builders', builders),
  ...entries('projects', projects),
  ...entries('localities', localities),
  ...entries('pricing', pricing),
  ...entries('search', search),
  ...entries('overview', overview),
  ...schemaStatements(),
];

let failures = 0;

for (const [name, cypher] of statements) {
  const diagnostics = validateSyntax(cypher, { labels: [], relationshipTypes: [] } as never)
    .filter((d) => d.severity === 1); // errors only

  if (diagnostics.length === 0) {
    console.log(`  ok    ${name}`);
  } else {
    failures++;
    console.log(`  FAIL  ${name}`);
    for (const d of diagnostics) {
      console.log(`        line ${d.range.start.line + 1}: ${d.message}`);
    }
  }
}

console.log(
  `\n${statements.length - failures}/${statements.length} statements parsed cleanly.\n`,
);
process.exit(failures > 0 ? 1 : 0);

function entries(prefix: string, obj: Record<string, string>): [string, string][] {
  return Object.entries(obj).map(([k, v]) => [`${prefix}.${k}`, v]);
}

function schemaStatements(): [string, string][] {
  const raw = readFileSync(resolve(process.cwd(), 'cypher/schema.cypher'), 'utf8');
  return raw
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('//'))
    .map((s, i) => [`schema[${i}]`, s] as [string, string]);
}
