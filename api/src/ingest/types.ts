/**
 * types.ts
 * The DataSource interface every data source implements, so they all plug
 * into the same ingestion pipeline. Raw is what download() returns: text for
 * CSV sources, a Buffer for binary files like Excel workbooks.
 */

import type { PoolClient } from "pg";

export type SourceId = "crime" | "rent" | "price" | "rates" | "population";

export type DiscoveredRelease = {
  version: string;
  url: string;
};

export type IngestContext = {
  boroughCodes: ReadonlySet<string>;
};

export interface DataSource<T extends { dataTo: string }, Raw = string> {
  id: SourceId;
  discover(): Promise<DiscoveredRelease | null>;
  download(release: DiscoveredRelease): Promise<Raw>;
  parse(raw: Raw, ctx: IngestContext): T | Promise<T>;
  write(client: PoolClient, releaseId: number, parsed: T): Promise<void>;
}
