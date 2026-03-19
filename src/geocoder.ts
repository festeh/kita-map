import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { GeoCache } from "./types.js";

// --- Provider interface ---

export type GeoResult = { lat: number; lng: number };

export interface GeoProvider {
  name: string;
  geocode(address: string): Promise<GeoResult | null>;
  delayMs: number;
}

// --- Providers ---

const MAX_BACKOFF_MS = 5 * 60 * 1000;

function withRetry(
  fn: () => Promise<Response>,
): Promise<Response> {
  let backoff = 2000;
  return (async () => {
    while (true) {
      const res = await fn();
      if (res.status === 429) {
        console.warn(`  Rate limited, retrying in ${Math.round(backoff / 1000)}s...`);
        await sleep(backoff);
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
        continue;
      }
      return res;
    }
  })();
}

export const photon: GeoProvider = {
  name: "Photon (Komoot)",
  delayMs: 200,
  async geocode(address) {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(address)}&limit=1&lang=de`;
    const res = await withRetry(() =>
      fetch(url, { headers: { "User-Agent": "kita-map/1.0" } })
    );
    if (!res.ok) return null;
    const data = await res.json() as {
      features: Array<{ geometry: { coordinates: [number, number] } }>;
    };
    if (data.features.length > 0) {
      const [lng, lat] = data.features[0].geometry.coordinates;
      return { lat, lng };
    }
    return null;
  },
};

export const nominatim: GeoProvider = {
  name: "Nominatim (OSM)",
  delayMs: 1100,
  async geocode(address) {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`;
    const res = await withRetry(() =>
      fetch(url, { headers: { "User-Agent": "kita-map/1.0", "Accept-Language": "de" } })
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (data.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
    return null;
  },
};

// --- Cache + orchestration ---

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE_PATH = join(__dirname, "..", "geocache.json");

export function getCache(): GeoCache {
  if (!existsSync(CACHE_PATH)) return {};
  return JSON.parse(readFileSync(CACHE_PATH, "utf-8"));
}

function saveCache(cache: GeoCache): void {
  writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function geocode(
  address: string,
  provider: GeoProvider,
): Promise<GeoResult | null> {
  const cache = getCache();
  if (cache[address]) return cache[address];

  const pos = await provider.geocode(address);
  if (pos) {
    cache[address] = pos;
    saveCache(cache);
  }
  return pos;
}

export async function geocodeAll(
  addresses: string[],
  provider: GeoProvider,
): Promise<GeoCache> {
  const cache = getCache();
  const uncached = addresses.filter((a) => !cache[a]);

  if (uncached.length === 0) {
    console.log(`All ${addresses.length} addresses cached.`);
    return cache;
  }

  console.log(`Geocoding ${uncached.length} addresses via ${provider.name}...`);
  for (let i = 0; i < uncached.length; i++) {
    const address = uncached[i];
    console.log(`  ${i + 1}/${uncached.length}: ${address}`);
    const pos = await geocode(address, provider);
    if (!pos) console.warn(`    Could not geocode: ${address}`);
    if (i < uncached.length - 1) await sleep(provider.delayMs);
  }

  return getCache();
}
