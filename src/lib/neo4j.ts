import neo4j, { Driver, Session, isInt, Integer } from 'neo4j-driver';
import { getNeo4jConfig } from './env';
import { toAppError } from './errors';

/**
 * A single driver instance is shared for the lifetime of the process. The
 * driver owns a connection pool, so creating one per request would exhaust the
 * free-tier connection limit almost immediately.
 *
 * In development Next.js re-evaluates modules on every hot reload, so the
 * instance is parked on globalThis to survive that.
 */
declare global {
  var __neevDriver: Driver | undefined;
}

export function getDriver(): Driver {
  if (globalThis.__neevDriver) return globalThis.__neevDriver;

  const { uri, username, password } = getNeo4jConfig();

  // On a serverless host every warm instance holds its own pool, so the pool
  // has to stay small: the free CognoDB tier allows 200 connections in total.
  // Override with NEO4J_MAX_POOL when running somewhere long-lived.
  const maxConnectionPoolSize = Number(process.env.NEO4J_MAX_POOL ?? 5);

  const driver = neo4j.driver(uri, neo4j.auth.basic(username, password), {
    // Fail fast so an unreachable database surfaces as an error state in the UI
    // rather than a request that hangs until the platform timeout.
    connectionAcquisitionTimeout: 10_000,
    connectionTimeout: 10_000,
    maxConnectionPoolSize: Number.isFinite(maxConnectionPoolSize) && maxConnectionPoolSize > 0
      ? maxConnectionPoolSize
      : 5,
    maxConnectionLifetime: 5 * 60_000,
    maxTransactionRetryTime: 8_000,
    disableLosslessIntegers: true,
    userAgent: 'neev/1.0',
  });

  globalThis.__neevDriver = driver;
  return driver;
}

export async function closeDriver(): Promise<void> {
  if (globalThis.__neevDriver) {
    await globalThis.__neevDriver.close();
    globalThis.__neevDriver = undefined;
  }
}

/** Verifies credentials and reachability without running a query. */
export async function verifyConnectivity(): Promise<void> {
  try {
    const { database } = getNeo4jConfig();
    await getDriver().verifyConnectivity({ database });
  } catch (err) {
    throw toAppError(err);
  }
}

type QueryOptions = { write?: boolean };

/**
 * Runs a single parameterised Cypher statement and returns plain JS objects.
 *
 * Every call site passes values through `params` — Cypher text is never built
 * by string concatenation, so user input cannot alter the shape of a query.
 */
export async function runQuery<T = Record<string, unknown>>(
  cypher: string,
  params: Record<string, unknown> = {},
  options: QueryOptions = {},
): Promise<T[]> {
  const { database } = getNeo4jConfig();
  let session: Session | undefined;

  try {
    session = getDriver().session({
      database,
      defaultAccessMode: options.write ? neo4j.session.WRITE : neo4j.session.READ,
    });

    const executor = options.write
      ? session.executeWrite.bind(session)
      : session.executeRead.bind(session);

    const records = await executor((tx) => tx.run(cypher, toDriverParams(params)));
    return records.records.map((record) => toPlain(record.toObject()) as T);
  } catch (err) {
    throw toAppError(err);
  } finally {
    await session?.close();
  }
}

function toDriverParams(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      typeof value === 'number' && Number.isSafeInteger(value) ? neo4j.int(value) : value,
    ]),
  );
}

/** Convenience wrapper for queries that return at most one row. */
export async function runQuerySingle<T = Record<string, unknown>>(
  cypher: string,
  params: Record<string, unknown> = {},
): Promise<T | null> {
  const rows = await runQuery<T>(cypher, params);
  return rows[0] ?? null;
}

type Neo4jNodeLike = { properties: Record<string, unknown>; labels?: string[] };
type Neo4jRelLike = { properties: Record<string, unknown>; type?: string };

function isNodeLike(value: object): value is Neo4jNodeLike {
  return 'properties' in value && 'labels' in value;
}

function isRelLike(value: object): value is Neo4jRelLike {
  return 'properties' in value && 'type' in value && 'start' in value;
}

/**
 * Recursively converts driver types (Integer, Node, Relationship, temporal
 * values) into JSON-serialisable plain values so results can cross the
 * server/client boundary untouched.
 */
export function toPlain(value: unknown): unknown {
  if (value === null || value === undefined) return null;

  if (isInt(value)) return (value as Integer).toNumber();

  if (Array.isArray(value)) return value.map(toPlain);

  if (typeof value === 'object') {
    const obj = value as object;

    if (isNodeLike(obj)) {
      return { ...(toPlain(obj.properties) as object), _labels: obj.labels };
    }
    if (isRelLike(obj)) {
      return { ...(toPlain(obj.properties) as object), _type: obj.type };
    }
    if ('toStandardDate' in obj && typeof obj.toStandardDate === 'function') {
      return (obj as { toString(): string }).toString();
    }

    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      out[key] = toPlain(val);
    }
    return out;
  }

  return value;
}
