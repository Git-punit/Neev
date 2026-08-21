# Neev

**Neev** (नींव) means *foundation*. It is a small research tool for understanding the people and relationships behind housing projects in India.

Most property websites show the brochure: location, carpet area, amenities and price. Neev looks at the wider picture. It connects builders with their directors, joint ventures, parent companies, contractors, projects, disputes and local markets. The aim is simple: help a buyer ask better questions before making a very large purchase.

The project is built with Next.js, TypeScript, Tailwind CSS and Neo4j through CognoDB.

## Demo and deployment

- **Local demo:** [http://localhost:3000](http://localhost:3000)
- **Neo4j Browser:** [http://localhost:7474](http://localhost:7474)
- **Public demo:** _Add the deployed Vercel URL here after deployment._
- **Deploy on Vercel:** [vercel.com/new](https://vercel.com/new)

The local links work when the project is running on your computer. Replace the public demo placeholder with the final Vercel URL so other people can open the application.

## What Neev does

- **Builder profiles** show delivery history, delays, litigation, regulatory actions and connected-entity risk.
- **Project pages** bring together location, builder, configurations, prices and related issues.
- **The estimator** gives an indicative price using local, neighbouring and city-level comparisons.
- **The connection tracer** shows how two builders are linked.
- **The exposure feed** highlights active builders that are close in the corporate network to an insolvent builder in the sample graph.

The product is designed to make the reasoning visible. A score is not enough on its own, so each deduction is shown with the underlying signal that caused it.

## Why Neo4j?

The useful questions in this project are about relationships:

- Which active builders are connected to an insolvent company through directors, joint ventures or ownership?
- How are two companies connected, and how many steps are in the chain?
- Which other projects have used the same contractor?
- If one locality has too few price observations, which nearby localities can provide a reasonable comparison?

These are graph queries. In a relational database they would require several join tables, recursive queries and extra application code. In Neo4j, the relationships and the path between entities are directly queryable.

The graph contains these main node types:

`Builder` · `Person` · `Project` · `Locality` · `City` · `Contractor` · `LitigationCase` · `RegulatoryAction` · `Configuration` · `PriceObservation`

The important relationships are:

`DIRECTOR_OF` · `JV_WITH` · `SUBSIDIARY_OF` · `DEVELOPED` · `LOCATED_IN` · `IN_CITY` · `ADJACENT_TO` · `WORKED_ON` · `FILED_AGAINST` · `CONCERNS` · `ISSUED_TO` · `RELATES_TO` · `OFFERS` · `PRICED_AT`

The corporate network is built from `DIRECTOR_OF`, `JV_WITH` and `SUBSIDIARY_OF`. Those are the edges used by the lineage and connection queries.

## Project structure

```text
src/app/                 Pages and API routes
src/components/          Shared UI, estimator and graph components
src/lib/queries/         Cypher queries grouped by feature
src/lib/neo4j.ts         Neo4j driver and query handling
src/lib/env.ts           Environment validation
scripts/generate.ts      Deterministic sample-data generator
scripts/seed.ts          Loads the sample data into Neo4j
scripts/probe.ts         Checks database feature support
scripts/smoke.ts         Runs the live query checks
cypher/schema.cypher     Constraints and indexes
docker-compose.yml       Local Neo4j service
```

Pages call the query layer directly on the server. API routes are used where the interface needs interaction, such as search, price estimates and connection tracing. The Neo4j driver is shared by the process so development reloads do not create unnecessary connection pools.

## Run it locally

### Requirements

- Node.js 20 or newer
- Docker Desktop

Install the dependencies:

```bash
npm install
```

Start the local Neo4j database:

```bash
npm run db:up
```

The local database uses these credentials:

```text
URL:      bolt://localhost:7687
Username: neo4j
Password: neev-local-dev
Database: neo4j
```

Load the sample graph:

```bash
npm run seed
```

This creates roughly 5,500 nodes and 7,200 relationships. The data generator uses a fixed seed, so the same useful examples appear each time. Start the app with:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Neo4j Browser is available at [http://localhost:7474](http://localhost:7474). Use the credentials above to inspect the graph directly.

To stop the database:

```bash
npm run db:down
```

`npm run db:down` stops the container but keeps the data volume. To completely reset the local sample database, run `docker compose down -v` and then `npm run db:up` followed by `npm run seed`.

## Useful commands

```bash
npm run check:cypher   # Parse the Cypher statements without a database
npm run inspect        # Check the generated dataset and its expected patterns
npm run typecheck      # Run TypeScript checks
npm run build          # Create a production build
npm run probe          # Check the Cypher features supported by a live database
npm run smoke          # Run the application queries against live data
npm run verify         # Run the offline checks together
```

For a fresh database, the usual order is:

```bash
npm run probe
npm run seed
npm run smoke
```

The smoke suite checks the same query paths used by the UI, including multi-hop lineage, shortest paths, contractor connections, price estimates and search parameterisation.

## Deploying

The application can run on Vercel, but the database must be hosted separately. The local `bolt://localhost:7687` connection is only for development.

### 1. Create a hosted Neo4j database

Create a CognoDB instance at [console.cognodb.com](https://console.cognodb.com), or use another Neo4j-compatible hosted provider. Copy its Bolt URI, username, password and database name.

### 2. Seed the hosted database

Set the hosted connection in your local `.env.local` file:

```env
NEO4J_URI=bolt+s://your-instance.databases.cognodb.cloud
NEO4J_USERNAME=cognodb
NEO4J_PASSWORD=your-hosted-password
NEO4J_DATABASE=neo4j
```

Then check and load the data:

```bash
npm run probe
npm run seed
npm run smoke
```

### 3. Deploy Next.js

Push the repository to GitHub and import it at [vercel.com/new](https://vercel.com/new). Add these environment variables in the Vercel project settings:

```text
NEO4J_URI
NEO4J_USERNAME
NEO4J_PASSWORD
NEO4J_DATABASE
```

Use the hosted database values, not the local Docker values. Deploy the project, and Vercel will provide a public URL that anyone can open.

The pages are dynamic, but the build does not need to connect to Neo4j. The database must be reachable when visitors use the application.

Never commit `.env.local` or put the database password in client-side code.

## About the sample data

The city, locality and market information is based on real Indian geography and approximate 2026 price levels. The builder names, people, projects, contractors, court cases and regulatory actions are fictional. They are generated for testing and demonstration, and should not be read as claims about real companies or individuals.

The sample graph is intentionally constructed with useful patterns: shared directors, corporate links to distressed builders, contractors working across projects, delivery delays and builder-specific price differences. That gives the queries meaningful examples without attaching negative claims to real businesses.

## How the trust score works

The score starts at 100 and is adjusted using signals from the graph:

| Signal | Maximum effect |
|---|---:|
| Stalled or cancelled projects | -30 |
| Handover delays | -20 |
| Litigation exposure | -20 |
| Regulatory action | -15 |
| Connected-entity risk | -15 |
| Delivered-project experience | +10 |

The weighting is a transparent product decision, not a trained financial model. Price observations are quarterly asking rates rather than registered transaction prices, so estimates are indicative. The locality adjacency data is derived from market groupings rather than exact geographic boundaries, and directorship queries do not yet model whether two board positions overlapped in time.

## Screenshots

Screenshots are stored in `docs/screenshots/`:

- Home page
- Builder profile
- Price estimator
- Connection tracer

## License and use

This is a demonstration project for exploring graph-based property research. Review the data sources and assumptions before using the ideas or estimates for a real purchase.