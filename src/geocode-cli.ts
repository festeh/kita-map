import { geocodeAll, getCache, photon } from "./geocoder.js";
import { HOME_ADDRESS, kitaRaw } from "./kita-data.js";
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { GeoCache } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const addresses = [HOME_ADDRESS, ...kitaRaw.map((k) => k.addr)];
const geo = await geocodeAll(addresses, photon);

// Write baked data.json for the frontend
const home = geo[HOME_ADDRESS] ?? { lat: 52.547, lng: 13.2091 };
const kitas = kitaRaw.map((k) => ({
  name: k.n,
  address: k.addr,
  distance: k.dist,
  minAge: k.age,
  phone: k.phone,
  applied: k.applied === "Yes",
  status: k.status,
  website: k.web,
  notes: k.notes,
  lat: geo[k.addr]?.lat ?? null,
  lng: geo[k.addr]?.lng ?? null,
}));

const outPath = join(__dirname, "..", "public", "data.json");
writeFileSync(outPath, JSON.stringify({ home, kitas }, null, 2));
console.log(`Wrote ${outPath} with ${kitas.length} kitas.`);
