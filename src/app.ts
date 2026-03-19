import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./style.css";

interface Kita {
  name: string;
  address: string;
  distance: string;
  minAge: string;
  phone: string;
  applied: boolean;
  status: string;
  website: string;
  notes: string;
  lat: number | null;
  lng: number | null;
}

interface KitaData {
  home: { lat: number; lng: number };
  kitas: Kita[];
}

const COLORS = {
  offer: "#e74c3c",
  visit: "#f39c12",
  applied: "#3498db",
  notApplied: "#95a5a6",
};

function getColor(k: Kita): string {
  const s = k.status.toLowerCase();
  if (s.includes("offer")) return COLORS.offer;
  if (s.includes("besichtigung") || s.includes("termin")) return COLORS.visit;
  if (k.applied || s.includes("beworben")) return COLORS.applied;
  return COLORS.notApplied;
}

function getLabel(color: string): string {
  if (color === COLORS.offer) return "Offer received";
  if (color === COLORS.visit) return "Visit / Termin";
  if (color === COLORS.applied) return "Applied";
  return "Not applied";
}

function makeDotIcon(color: string, size = 16): L.DivIcon {
  return L.divIcon({
    html: `<div style="background:${color};width:${size}px;height:${size}px;border-radius:50%;border:2.5px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    className: "",
  });
}

function makePopup(k: Kita): string {
  const color = getColor(k);
  const label = getLabel(color);
  let html = `<div class="popup-name">${k.name}</div>`;
  html += `<div class="popup-addr">${k.address}</div>`;
  html += `<div class="popup-detail"><b>Distance:</b> ${k.distance}</div>`;
  html += `<div class="popup-detail"><b>Min. age:</b> ${k.minAge}</div>`;
  html += `<div class="popup-detail"><b>Phone:</b> <a href="tel:${k.phone}">${k.phone}</a></div>`;
  html += `<div class="popup-detail popup-status" style="color:${color}">${label}</div>`;
  if (k.status) html += `<div class="popup-detail" style="font-style:italic">${k.status}</div>`;
  if (k.website) html += `<a class="popup-link" href="${k.website}" target="_blank">Website</a>`;
  return html;
}

function addLegend(map: L.Map): void {
  const legend = new L.Control({ position: "bottomright" });
  legend.onAdd = () => {
    const div = L.DomUtil.create("div", "legend");
    div.innerHTML = `
      <h4>Kita Status</h4>
      <div class="legend-item"><div class="legend-dot" style="background:#111"></div> Home</div>
      <div class="legend-item"><div class="legend-dot" style="background:${COLORS.offer}"></div> Offer received</div>
      <div class="legend-item"><div class="legend-dot" style="background:${COLORS.visit}"></div> Visit / Termin</div>
      <div class="legend-item"><div class="legend-dot" style="background:${COLORS.applied}"></div> Applied</div>
      <div class="legend-item"><div class="legend-dot" style="background:${COLORS.notApplied}"></div> Not applied</div>
    `;
    return div;
  };
  legend.addTo(map);
}

async function init() {
  const res = await fetch(new URL("/data.json", import.meta.url).href);
  const data: KitaData = await res.json();

  const map = L.map("map").setView([data.home.lat, data.home.lng], 14);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
  }).addTo(map);

  L.marker([data.home.lat, data.home.lng], { icon: makeDotIcon("#111", 20) })
    .addTo(map)
    .bindPopup('<div class="popup-name">Home</div><div class="popup-addr">Neuendorfer Str. 81, 13585 Berlin</div>');

  for (const k of data.kitas) {
    if (k.lat == null || k.lng == null) continue;
    L.marker([k.lat, k.lng], { icon: makeDotIcon(getColor(k)) })
      .addTo(map)
      .bindPopup(makePopup(k));
  }

  addLegend(map);
}

init();
