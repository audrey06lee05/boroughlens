/**
 * geometry.ts
 * Polygon helpers for the Police UK API: turn GeoJSON boundaries into the
 * API's "lat,lng:lat,lng" format, and split an area into four smaller
 * pieces when it holds too many crimes for one request.
 */

import polygonClipping, { type Polygon } from "polygon-clipping";

export type { Polygon };

type Geometry = { type: "Polygon"; coordinates: Polygon } | { type: "MultiPolygon"; coordinates: Polygon[] };

export function polygonsOf(geometry: Geometry): Polygon[] {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

export function toPolyParam(polygon: Polygon): string {
  const ring = polygon[0];
  const [firstLng, firstLat] = ring[0];
  const [lastLng, lastLat] = ring[ring.length - 1];
  const open = firstLng === lastLng && firstLat === lastLat ? ring.slice(0, -1) : ring;
  return open.map(([lng, lat]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(":");
}

export function boundingBox(polygon: Polygon): [number, number, number, number] {
  const points = polygon[0];
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

export function splitInFour(polygon: Polygon): Polygon[] {
  const [minLng, minLat, maxLng, maxLat] = boundingBox(polygon);
  const midLng = (minLng + maxLng) / 2;
  const midLat = (minLat + maxLat) / 2;
  const rect = (x1: number, y1: number, x2: number, y2: number): Polygon => [
    [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]],
  ];
  const quarters = [
    rect(minLng, minLat, midLng, midLat),
    rect(midLng, minLat, maxLng, midLat),
    rect(minLng, midLat, midLng, maxLat),
    rect(midLng, midLat, maxLng, maxLat),
  ];
  return quarters.flatMap((q) => polygonClipping.intersection(polygon, q));
}
