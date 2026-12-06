/**
 * types.ts
 * The DataSource interface every data source implements (HPI now; BoE, ONS
 * and Police UK later), so they all plug into the same ingestion pipeline.
 */

import type { PoolClient } from "pg";

export type SourceId = "crime" | "rent" | "price" | "rates";

export type DiscoveredRelease = {
  version: string;
  url: string;
};

export type IngestContext = {
  boroughCodes: ReadonlySet<string>;
};

export interface DataSource<T extends { dataTo: string }> {
  id: SourceId;
  discover(): Promise<DiscoveredRelease | null>;
  download(release: DiscoveredRelease): Promise<string>;
  parse(raw: string, ctx: IngestContext): T;
  write(client: PoolClient, releaseId: number, parsed: T): Promise<void>;
}
