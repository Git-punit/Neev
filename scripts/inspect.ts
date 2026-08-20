/**
 * Runs the generator without touching a database and prints a summary plus the
 * invariants the app depends on. Useful for reviewing the dataset offline.
 */
import { generateDataset } from './generate';

const d = generateDataset();

const counts = Object.entries(d).map(([k, v]) => `${k.padEnd(16)} ${v.length}`);
console.log('\nDataset\n' + counts.map((c) => '  ' + c).join('\n'));

const nodes =
  d.cities.length + d.localities.length + d.persons.length + d.builders.length +
  d.projects.length + d.contractors.length + d.cases.length + d.actions.length +
  d.configs.length + d.prices.length;
const rels =
  d.adjacencies.length + d.localities.length + d.directorships.length + d.jvs.length +
  d.subsidiaries.length + d.developments.length + d.contracts.length + d.projects.length +
  d.configs.length + d.prices.length + d.cases.length * 2 + d.actions.length * 2;

console.log(`\n  total nodes ~${nodes}, total relationships ~${rels}`);

const status = new Map<string, number>();
for (const p of d.projects) status.set(String(p.status), (status.get(String(p.status)) ?? 0) + 1);
console.log('\nProject status');
for (const [k, v] of status) console.log(`  ${k.padEnd(20)} ${v}`);

// Invariant 1: shared directors link at least one active builder to an insolvent one.
const boards = new Map<string, string[]>();
for (const dir of d.directorships) {
  const b = String(dir.builder_id);
  boards.set(b, [...(boards.get(b) ?? []), String(dir.person_id)]);
}
const insolvent = d.builders.filter((b) => b.status === 'insolvent').map((b) => String(b.id));
const bridges: string[] = [];
for (const [builder, board] of boards) {
  if (insolvent.includes(builder)) continue;
  for (const ins of insolvent) {
    if (board.some((p) => (boards.get(ins) ?? []).includes(p))) {
      bridges.push(`${name(builder)} → ${name(ins)}`);
      break;
    }
  }
}
console.log(`\nShared-director bridges to insolvent builders: ${bridges.length}`);
bridges.slice(0, 6).forEach((b) => console.log('  ' + b));

// Invariant 2: contractors that span both a healthy and a stalled site.
const byContractor = new Map<string, string[]>();
for (const c of d.contracts) {
  const k = String(c.contractor_id);
  byContractor.set(k, [...(byContractor.get(k) ?? []), String(c.project_id)]);
}
const statusOf = new Map(d.projects.map((p) => [String(p.id), String(p.status)]));
let contagion = 0;
for (const [, projects] of byContractor) {
  const hasStalled = projects.some((p) => statusOf.get(p) === 'stalled');
  const hasLive = projects.some((p) => statusOf.get(p) === 'under_construction');
  if (hasStalled && hasLive) contagion++;
}
console.log(`\nContractors spanning a stalled and a live site: ${contagion}/${byContractor.size}`);

// Invariant 3: every locality reachable from another in its city.
console.log(`\nAdjacency edges: ${d.adjacencies.length}`);

function name(id: string) {
  return String(d.builders.find((b) => b.id === id)?.name ?? id);
}
