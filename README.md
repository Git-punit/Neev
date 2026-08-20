# Neev — builder provenance for Indian real estate

**नींव** *(neev)* — foundation.

A web application that answers the question a listings portal will never answer: **who is actually
behind this housing project, and what is their record worth in rupees per square foot?**

Built on **CognoDB** (openCypher over Bolt), with Next.js and the official Neo4j JavaScript driver.

| | |
|---|---|
| **Live demo** | _<add your Vercel URL here>_ |
| **Screen recording** | _<add your recording link here>_ |
| **Stack** | Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · neo4j-driver 5.x · CognoDB |

---

## 1. The problem

In India, the largest financial decision most households ever make is a flat that does not exist
yet. RERA made project registration mandatory, but it did not make **corporate structure** visible.
When a developer collapses, the company is what dies — the people rarely do. The same directors
incorporate a new entity, buy new land, print a new brochure, and start selling again. A buyer
comparing two under-construction projects sees two clean websites.

The signal that separates them is not a property attribute. It is a **path**:

```
Nirvaan Habitat  ←DIRECTOR_OF—  Meera Iyer  —DIRECTOR_OF→  Saptarshi Landmarks (insolvent, 6 stalled projects)
```

Two hops. Invisible in any listings table. That path is what this application is built to find, and
then to price.

**Neev** models Indian developers, the people on their boards, their joint ventures and holding
structures, the contractors on their sites, the tribunals they end up in, and the localities they
build in — then produces:

- a **trust score** per builder, with every deduction traceable to something in the graph;
- a **price estimate** for a specific flat, adjusted by the premium that builder actually commands
  over its own locality peers, and discounted by what its delivery record is worth in negotiating room;
- an **exposure feed**: builders selling homes *today* that sit within three hops of an insolvency.

---

## 2. Why a graph database?

The interesting questions here are all about **connections of unknown length between entities of
different kinds**. That is precisely where a relational schema stops being a good fit.

**The queries that justify it:**

| Question | In this graph | In a relational schema |
|---|---|---|
| Which active builders are linked to an insolvent one, through *any* combination of shared directors, joint ventures or holdings? | One `MATCH` with `*1..3` over a relationship-type union | A recursive CTE over the **union of three different join tables**, re-written every time a new relationship kind is added |
| How exactly are builders A and Z connected? | `shortestPath((a)-[:DIRECTOR_OF\|JV_WITH\|SUBSIDIARY_OF*..8]-(z))` | Not expressible in one query — the answer is a *path* of unknown length and heterogeneous node types, not a row |
| Which other sites is this project's contractor running, and are any stalled? | A two-hop pattern in one line | Self-join through a junction table plus a correlated subquery |
| This locality has too little price data — what is the nearest comparable basket? | Walk one hop along `ADJACENT_TO` | A hand-maintained "nearby areas" lookup table that has to be kept in sync by hand |

**What the graph buys, concretely:**

1. **Traversal depth is a parameter, not a schema decision.** Going from "shared directors" to
   "shared directors, JVs and holding companies, up to three hops" is a change to one relationship-type
   list. In SQL it is a rewrite of the recursion.
2. **Heterogeneous paths are first-class.** A path here goes Builder → Person → Builder → Project.
   A relational result set cannot hold that shape without either a union of nullable columns or
   several round trips.
3. **The risk signal *is* the topology.** Connected-entity risk is `1 / hop_distance` to a distressed
   entity — a quantity that only exists once relationships are traversable. It is not a column
   anybody could denormalise, because it changes whenever any edge anywhere changes.
4. **Sparse-data fallback is a traversal.** The estimator does not need a maintained adjacency
   table; `ADJACENT_TO` already is one.

**Where a relational database would still be fine:** the price observations themselves. Storing
quarterly per-square-foot figures is a plain time series, and this application would lose nothing by
keeping them in Postgres. They live in the graph here because keeping one datastore is simpler and
because attaching them to `Configuration` nodes lets a single traversal collect a locality basket,
its neighbours' basket and the city basket in one round trip.

---

## 3. Data model

![Data model](docs/data-model.png)

```mermaid
graph LR
  P((Person)) -->|"DIRECTOR_OF<br/>from_year, role"| B((Builder))
  B -->|"JV_WITH since"| B2((Builder))
  B -->|"SUBSIDIARY_OF stake_pct"| B3((Builder))
  B -->|"DEVELOPED<br/>role, share"| PR((Project))
  PR -->|"LOCATED_IN"| L((Locality))
  L -->|"IN_CITY"| C((City))
  L -->|"ADJACENT_TO"| L2((Locality))
  CON((Contractor)) -->|"WORKED_ON<br/>scope, year"| PR
  LC((LitigationCase)) -->|"FILED_AGAINST"| B
  LC -->|"CONCERNS"| PR
  RA((RegulatoryAction)) -->|"ISSUED_TO"| B
  RA -->|"RELATES_TO"| PR
  PR -->|"OFFERS"| CF((Configuration))
  CF -->|"PRICED_AT"| PO((PriceObservation))
```

### Nodes

| Label | Key properties | Why it is a node and not a property |
|---|---|---|
| `Builder` | `id`, `name`, `hq_city`, `founded_year`, `status`, `listed`, `cin` | The centre of the graph |
| `Person` | `id`, `name`, `din` | A director is the **bridge** between otherwise unrelated companies — the whole point |
| `Project` | `id`, `name`, `launch_year`, `promised_possession_year`, `possession_year`, `delay_months`, `status`, `segment`, `units`, `rera_id` | Connects a builder, a locality, contractors and disputes |
| `Locality` | `id`, `name`, `micromarket`, `base_psf`, `yoy_growth` | `ADJACENT_TO` makes geography traversable |
| `City` | `id`, `name`, `state`, `tier`, `rera` | Third fallback tier for pricing |
| `Contractor` | `id`, `name`, `specialisation` | Shared execution capacity across sites — the contagion signal |
| `LitigationCase` | `id`, `case_no`, `forum`, `year`, `type`, `status`, `claim_amount_cr` | Attaches to both a builder and a project |
| `RegulatoryAction` | `id`, `authority`, `year`, `type`, `amount_lakh` | RERA penalties, deregistrations, warnings |
| `Configuration` | `id`, `bhk`, `carpet_area_sqft` | The unit a price actually attaches to |
| `PriceObservation` | `id`, `quarter`, `psf`, `source` | Quarterly asking rates |

### Relationships

`DIRECTOR_OF` (from_year, role) · `JV_WITH` (since) · `SUBSIDIARY_OF` (stake_pct) ·
`DEVELOPED` (role, share) · `LOCATED_IN` · `IN_CITY` · `ADJACENT_TO` · `WORKED_ON` (scope, year) ·
`FILED_AGAINST` · `CONCERNS` · `ISSUED_TO` · `RELATES_TO` · `OFFERS` · `PRICED_AT`

`DIRECTOR_OF`, `JV_WITH` and `SUBSIDIARY_OF` together form the **corporate-identity layer** — the
three edge types every lineage traversal walks over.

Scale: **~5,500 nodes and ~7,200 relationships** — deliberately sized for the free `c0` instance
(0.5 vCPU / 256 MB / 1 GB).

---

## 4. The queries that matter

All Cypher lives in [`src/lib/queries/`](src/lib/queries). Every statement is parameterised — the
driver receives `$name` placeholders and a params object, never interpolated text.

### 4.1 Multi-hop — exposure to an insolvency

The application's headline query. Builders **selling homes today** that are within three hops of a
builder already in insolvency. → [`src/lib/queries/overview.ts`](src/lib/queries/overview.ts)

```cypher
MATCH (b:Builder)
WHERE b.status = 'active'
MATCH path = (b)-[:DIRECTOR_OF|JV_WITH|SUBSIDIARY_OF*1..3]-(risky:Builder)
WHERE risky.id <> b.id AND risky.status = 'insolvent'
WITH b, risky, min(length(path)) AS hops
MATCH (b)-[:DEVELOPED]->(p:Project)
WHERE p.status = 'under_construction'
WITH b, risky, hops, count(DISTINCT p) AS live_projects, sum(p.units) AS live_units
RETURN b.id AS id, b.name AS name, risky.name AS linked_to, hops, live_projects, live_units
ORDER BY hops ASC, live_units DESC
LIMIT 6
```

The variable-length pattern is **undirected on purpose**: `DIRECTOR_OF` points from person to
company, so a shared directorship is traversed *up* one edge and *down* another.

### 4.2 Multi-hop — lineage with the path returned

For a single builder, every entity reachable within *n* hops, **with the chain itself** so the UI can
print `A —director of→ Meera Iyer —director of→ B`.
→ [`src/lib/queries/builders.ts`](src/lib/queries/builders.ts)

```cypher
MATCH (b:Builder {id: $builderId})
MATCH lineage = (b)-[:DIRECTOR_OF|JV_WITH|SUBSIDIARY_OF*1..3]-(related:Builder)
WHERE related.id <> b.id
WITH related, lineage, length(lineage) AS hops
ORDER BY hops ASC
WITH related, head(collect(lineage)) AS shortest, min(hops) AS hops
OPTIONAL MATCH (related)-[:DEVELOPED]->(rp:Project)
OPTIONAL MATCH (oc:LitigationCase)-[:FILED_AGAINST]->(related)
WHERE oc.status = 'open'
WITH related, shortest, hops,
     count(DISTINCT rp) AS project_count,
     count(DISTINCT CASE WHEN rp.status IN ['stalled','cancelled'] THEN rp END) AS stalled_count,
     count(DISTINCT oc) AS open_cases
RETURN related.id AS id, related.name AS name, related.status AS status, hops,
       [r IN relationships(shortest) | type(r)]        AS via,
       [n IN nodes(shortest) | coalesce(n.name, n.id)] AS path_names,
       project_count, stalled_count, open_cases,
       (stalled_count > 0 OR open_cases > 0 OR related.status = 'insolvent') AS risk_flag
ORDER BY risk_flag DESC, hops ASC, stalled_count DESC
LIMIT $limit
```

> **On the one interpolated value.** Cypher cannot parameterise the *bounds* of a variable-length
> pattern (`*1..$n` is not valid). The hop limit is therefore built into the query string by
> `lineageQuery()`, which clamps it to an integer in `[1, 5]` first. No caller-supplied string ever
> reaches Cypher; everything else is a `$param`.

### 4.3 Awkward in SQL — shortest path between two companies

→ [`src/lib/queries/search.ts`](src/lib/queries/search.ts)

```cypher
MATCH (a:Builder {id: $fromId}), (z:Builder {id: $toId})
MATCH path = shortestPath((a)-[:DIRECTOR_OF|JV_WITH|SUBSIDIARY_OF*..8]-(z))
RETURN [n IN nodes(path) | {id: n.id, label: labels(n)[0], name: n.name}] AS nodes,
       [i IN range(0, length(path) - 1) |
          {type: type(relationships(path)[i]),
           from: startNode(relationships(path)[i]).id,
           to:   endNode(relationships(path)[i]).id}] AS rels,
       length(path) AS hops
```

The result is a **path** — a heterogeneous, variable-length sequence of nodes and edges. There is no
relational result set with that shape.

### 4.4 Two-hop — contractor contagion

→ [`src/lib/queries/projects.ts`](src/lib/queries/projects.ts)

```cypher
MATCH (p:Project {id: $projectId})<-[:WORKED_ON]-(con:Contractor)-[:WORKED_ON]->(other:Project)
WHERE other.id <> p.id AND other.status IN ['stalled','cancelled']
MATCH (ob:Builder)-[d:DEVELOPED]->(other)-[:LOCATED_IN]->(ol:Locality)
WHERE d.role = 'primary'
RETURN con.name AS contractor_name, other.name AS project_name, other.status AS project_status,
       ob.name AS builder_name, ol.name AS locality_name
```

### 4.5 Traversal as a data-sparsity fallback

The estimator collects three concentric price baskets in **one** traversal — the locality, its
graph neighbours, and the whole city — and uses the narrowest one that has at least six
observations. → [`src/lib/queries/pricing.ts`](src/lib/queries/pricing.ts)

```cypher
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

RETURN l.name AS locality_name, c.name AS city_name,
       local_psf, local_areas, neighbours, adj_psf, collect(cpo.psf) AS city_psf
```

### 4.6 The builder premium

What a developer's stock sells for relative to *its own* locality peers — meaningful only because
the graph already knows which localities it competes in.

```cypher
MATCH (b:Builder {id: $builderId})-[d:DEVELOPED]->(p:Project)-[:LOCATED_IN]->(l:Locality)
WHERE d.role = 'primary'
MATCH (p)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(po:PriceObservation)
WHERE po.quarter = $quarter
WITH l, avg(po.psf) AS builder_psf
MATCH (l)<-[:LOCATED_IN]-(op:Project)-[:OFFERS]->(:Configuration)-[:PRICED_AT]->(opo:PriceObservation)
WHERE opo.quarter = $quarter
WITH l, builder_psf, avg(opo.psf) AS locality_psf
WHERE locality_psf > 0
RETURN avg(builder_psf / locality_psf) AS premium_ratio, count(l) AS locality_count
```

### How the trust score is computed

Raw signals come from **one** traversal in `BUILDER_SIGNALS`
([`builders.ts`](src/lib/queries/builders.ts)); the arithmetic is deliberately kept in TypeScript
(`scoreBuilder`) so the weighting is readable, testable and explainable in the UI rather than buried
in Cypher.

Starts at 100, then:

| Deduction | Max | Source |
|---|---|---|
| Stalled or cancelled projects | −30 | ratio of stalled projects to portfolio |
| Handover delays | −20 | mean `delay_months` against promised possession |
| Litigation exposure | −20 | cases weighted by forum (NCLT 3.0 → Consumer Forum 0.8), open cases weighted 2.5× disposed |
| Regulatory action | −15 | deregistration 3.0, penalty 1.5, warning 0.5 |
| **Connected-entity risk** | −15 | `1 / hops` to the nearest distressed entity within 3 hops |
| Experience bonus | +10 | delivered projects, capped at 15 |

Every deduction is surfaced in the UI with the sentence that explains it.

---

## 5. Setup

### 5.1 Create a CognoDB instance

1. Sign up at **<https://console.cognodb.com/signup>** — the free tier needs no card.
2. Create a free **c0** instance and pick a region. It provisions in under a minute.
3. Copy the connection URI (`bolt+s://<instance-id>.databases.cognodb.cloud`) and the generated
   password for user `cognodb`. **The password is shown exactly once.**

### 5.2 Configure and load

```bash
git clone <this repo> && cd neev
npm install

cp .env.example .env.local
# paste NEO4J_URI and NEO4J_PASSWORD into .env.local

npm run seed     # applies constraints, then loads ~5,500 nodes / ~7,200 relationships
npm run dev      # http://localhost:3000
```

`.env.local` is git-ignored. No credential is ever committed, and nothing has a hardcoded fallback —
if `NEO4J_URI` or `NEO4J_PASSWORD` is missing the app renders an explicit "connection details are
missing" panel rather than failing silently.

### 5.3 Verify

Run these in order. The first two need no database.

```bash
npm run verify         # check:cypher + inspect + typecheck — nothing to connect to
npm run probe          # capability probe against your instance — run before seeding
npm run seed
npm run smoke          # every query against live data, with assertions
```

| Command | What it proves | Needs a database |
|---|---|---|
| `npm run check:cypher` | All 32 Cypher statements parse against Neo4j's own ANTLR grammar | no |
| `npm run inspect` | The generated dataset actually contains the structures the queries look for — shared-director bridges into insolvent builders, contractors spanning stalled and live sites | no |
| `npm run typecheck` / `npm run build` | Types and production build are clean | no |
| `npm run probe` | Every Cypher feature the app depends on is supported by *your* instance | yes |
| `npm run smoke` | Every query returns correct results against real data | yes |

**`npm run probe` — run this first.** CognoDB speaks openCypher, but no two Cypher implementations
support exactly the same surface. The probe creates a handful of throwaway nodes, tests each
language feature this application relies on — variable-length patterns with a relationship-type
disjunction, undirected traversal, `shortestPath`, path functions, `reduce`, list comprehensions,
`count(DISTINCT CASE WHEN …)`, list-valued grouping keys, `UNION` with per-branch `LIMIT`, constraint
DDL — then deletes them. Anything unsupported is reported as one line naming the feature and what it
would break, instead of surfacing as a wall of failures halfway through a seed.

Required features exit non-zero. Two are marked optional: `CREATE CONSTRAINT … IF NOT EXISTS` and
`SHOW CONSTRAINTS`. If the server rejects the constraint DDL, `npm run seed` says so and carries on —
every write uses `MERGE`, so the graph comes out identical, just slower to build and to query.

**`npm run smoke` is the real proof.** It exercises every query the UI uses against live data and
asserts that the multi-hop traversals actually return multi-hop results, that the returned path
length matches its node count, that `shortestPath` finds a chain, that the contagion query fires on a
known-positive project, that the pricing pipeline produces a sane range with a risk adjustment that
only ever moves down, and that an injection-shaped search term is treated as a literal string.

---

## 6. Architecture

```
src/
  app/                      Next.js App Router
    page.tsx                exposure feed + overview
    builders/               directory, builder profile (trust, network, lineage, portfolio)
    projects/[id]/          project facts, configurations, contagion, disputes
    localities/             directory and locality detail with adjacency
    estimator/              price estimator
    network/                shortest-path connection tracer
    api/                    JSON endpoints for the interactive client components
  lib/
    env.ts                  validated env access; throws ConfigurationError when unset
    neo4j.ts                driver singleton, session handling, driver-type → plain-JS conversion
    errors.ts               driver/config failures → typed AppError (kind, status, hint)
    safe.ts                 Result<T> wrapper so pages render error panels instead of crashing
    api.ts                  one place where a thrown error becomes an HTTP response
    queries/                all Cypher, grouped by domain
    stats.ts, format.ts     median/clamp; Indian currency and number formatting
  components/               UI primitives, trust dial, force-directed graph, estimator, tracer
scripts/
  reference-data.ts         real cities, localities, micromarkets, price levels
  generate.ts               deterministic dataset generator (fixed seed)
  seed.ts                   batched UNWIND loader, tolerant of unsupported DDL
  probe.ts                  Cypher capability probe against a live instance
  smoke.ts                  live query suite
  check-cypher.ts           offline Cypher parser check
  inspect.ts                offline dataset summary + invariants
cypher/schema.cypher        constraints and indexes
```

**Rendering strategy.** Pages are server components that call the query layer directly — one round
trip, no client-side fetch waterfall. The API routes exist for the genuinely interactive pieces
(search-as-you-type, the estimator, the connection tracer) and give the whole model a documented
HTTP surface.

**Visual design.** The interface is set as a printed diligence report rather than a dashboard:
paper ground, ink text, a serif face for anything editorial, hairline rules instead of cards, square
corners, no gradients or drop shadows. Colour carries meaning and nothing else — oxblood for risk
and emphasis, green for delivered, ochre for caution — so a red mark in a table always means the
same thing. Design tokens live in `src/app/globals.css`; every custom rule sits in `@layer base` or
`@layer components` so Tailwind utilities always win the cascade. The two charts (the trust rating
scale and the corporate network) are hand-written SVG with no charting dependency.

**Error handling.** Three states are distinguished and rendered differently, at every level:
`not_configured` (env missing), `unreachable` (`ServiceUnavailable` / `SessionExpired`) and
`unauthorized` (`Neo.ClientError.Security.*`). With the database down, every page still returns HTTP
200 with a panel naming the problem and the fix; `/api/health` returns 503 with a machine-readable
body.

**Connection pooling.** One driver per process, parked on `globalThis` so hot reload does not leak
pools. `connectionAcquisitionTimeout` and `connectionTimeout` are set to 10 s so an unreachable
instance surfaces as an error state quickly instead of hanging until the platform timeout.

---

## 7. Screenshots

_<add screenshots here — see `docs/screenshots/`>_

| | |
|---|---|
| Home — exposure feed | `docs/screenshots/home.png` |
| Builder profile — trust breakdown and corporate network | `docs/screenshots/builder.png` |
| Price estimator | `docs/screenshots/estimator.png` |
| Connection tracer | `docs/screenshots/network.png` |

---

## 8. Deploying

The app is a stock Next.js project and deploys to Vercel's free tier unchanged:

1. Push to GitHub and import the repo at <https://vercel.com/new>.
2. Add `NEO4J_URI`, `NEO4J_USERNAME` and `NEO4J_PASSWORD` as environment variables.
3. Deploy. Seed from your own machine (`npm run seed`) — the hosted app only reads.

Every page is `force-dynamic`, so the build never touches the database.

---

## 9. About the data

**The geography is real.** Eight cities, 82 localities, their micromarkets, and 2026 price levels in
the right order of magnitude, all in `scripts/reference-data.ts`.

**Everything else is synthetic.** Every builder, director, project, contractor, court case and RERA
action is generated by `scripts/generate.ts` from a fixed seed. Real Indian developers are
deliberately **not** used: this application asserts insolvency, litigation and delivery failure, and
attaching those claims to real companies would be defamatory. The generator produces the structures
the product is about — shell entities sharing directors with insolvent parents, contractors
stretched across stalled sites, builders with genuine price premiums — so the queries have something
true to find. `npm run inspect` asserts those structures exist.

---

## 10. Limitations, honestly

- **The trust weighting is a judgement, not a fitted model.** It is transparent and every component
  is shown, but the coefficients are chosen, not learned. With real outcome data the same graph
  features would be inputs to a fitted model instead.
- **Price observations are quarterly asking rates**, not registered transaction values. Real
  registry data would move this from indicative to defensible.
- **`ADJACENT_TO` is micromarket-derived**, not drawn from actual polygon boundaries.
- **No temporal reasoning on directorships.** `DIRECTOR_OF` carries `from_year`, but the lineage
  queries do not yet ask "were they on both boards *at the same time*" — an obvious next step, and
  one that is a `WHERE` clause on the relationship rather than a schema change.
