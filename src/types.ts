export interface Kita {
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

export interface GeoCache {
  [address: string]: { lat: number; lng: number };
}
