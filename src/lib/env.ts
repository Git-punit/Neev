/**
 * Central, validated access to runtime configuration.
 *
 * Connection details are read from environment variables only. Nothing here has
 * a hardcoded fallback for the URI or password: if they are missing we fail
 * loudly with an actionable message rather than silently connecting somewhere
 * unexpected.
 */

export type Neo4jConfig = {
  uri: string;
  username: string;
  password: string;
  database: string;
};

export class ConfigurationError extends Error {
  readonly missing: string[];

  constructor(missing: string[]) {
    super(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
        'Copy .env.example to .env.local and fill in your CognoDB connection details.',
    );
    this.name = 'ConfigurationError';
    this.missing = missing;
  }
}

let cached: Neo4jConfig | null = null;

export function getNeo4jConfig(): Neo4jConfig {
  if (cached) return cached;

  const uri = process.env.NEO4J_URI?.trim();
  const username = process.env.NEO4J_USERNAME?.trim() || 'cognodb';
  const password = process.env.NEO4J_PASSWORD?.trim();
  const database = process.env.NEO4J_DATABASE?.trim() || 'neo4j';

  const missing: string[] = [];
  if (!uri) missing.push('NEO4J_URI');
  if (!password) missing.push('NEO4J_PASSWORD');
  if (missing.length > 0) throw new ConfigurationError(missing);

  cached = { uri: uri!, username, password: password!, database };
  return cached;
}

/** Test seam — lets the smoke tests re-read the environment after loading .env. */
export function resetNeo4jConfigCache(): void {
  cached = null;
}
