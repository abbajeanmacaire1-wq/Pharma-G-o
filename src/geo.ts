import type { LatLon } from './gardes';

/** Distance à vol d'oiseau en km (formule de haversine). */
export function distanceKm(a: LatLon, b: LatLon): number {
  const R = 6371;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Hypothèses d'estimation, à remplacer par un vrai calcul d'itinéraire (Google Routes API) :
const DETOUR = 1.35; // la route est plus longue que la ligne droite
const MARCHE_KMH = 4.5;
const VOITURE_KMH = 18; // vitesse moyenne en ville avec embouteillages
const VOITURE_FIXE_MIN = 3; // démarrage, stationnement

export function estimation(a: LatLon, b: LatLon) {
  const km = distanceKm(a, b) * DETOUR;
  return {
    km,
    marcheMin: (km / MARCHE_KMH) * 60,
    voitureMin: (km / VOITURE_KMH) * 60 + VOITURE_FIXE_MIN,
  };
}

export function formatKm(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function formatMin(min: number): string {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

/** Lien Google Maps (app ou navigateur) vers la pharmacie, depuis la position actuelle du téléphone. */
export function lienItineraire(nom: string, adresse: string, commune: string, ville: string, mode: 'walking' | 'driving'): string {
  const lieu = ville === commune ? ville : `${commune}, ${ville}`;
  const dest = encodeURIComponent(`${nom}, ${adresse ? adresse + ', ' : ''}${lieu}, Côte d'Ivoire`);
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=${mode}`;
}
