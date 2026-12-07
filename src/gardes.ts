import raw from './data/gardes.json';

export type LatLon = { lat: number; lon: number };

export type Pharmacie = {
  id: string;
  semaine: number; // index dans SEMAINES
  commune: string;
  quartier: string;
  nom: string;
  telephones: string[];
  adresse: string;
  // Position approximative : centre du quartier de garde (les PDF ne donnent pas de GPS).
  pos: LatLon;
};

type RawData = {
  source: string;
  weeks: [string, string][];
  zones: Record<string, [number, number]>;
  items: { w: number; c: string; z: string; n: string; t: string[]; a: string }[];
};

const data = raw as unknown as RawData;

export const SOURCE = data.source;

// Chaque semaine de garde va du samedi au vendredi (inclus).
export const SEMAINES = data.weeks.map(([debut, fin]) => ({ debut, fin }));

export const PHARMACIES: Pharmacie[] = data.items.map((it, i) => {
  const [lat, lon] = data.zones[it.z];
  return {
    id: `${it.w}-${i}`,
    semaine: it.w,
    commune: it.c,
    quartier: it.z,
    nom: it.n,
    telephones: it.t,
    adresse: it.a,
    pos: { lat, lon },
  };
});

export const QUARTIERS = Object.entries(data.zones).map(([nom, [lat, lon]]) => ({ nom, pos: { lat, lon } }));

/** Date locale au format AAAA-MM-JJ (jamais toISOString, qui passe en UTC). */
export function aujourdhui(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Index de la semaine de garde qui contient la date, ou -1 si la liste est périmée. */
export function semaineCourante(date = aujourdhui()): number {
  return SEMAINES.findIndex((s) => date >= s.debut && date <= s.fin);
}

export function libelleSemaine(i: number): string {
  const s = SEMAINES[i];
  if (!s) return '';
  const f = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  };
  return `Du samedi ${f(s.debut)} au vendredi ${f(s.fin)}`;
}

/** Formate un numéro ivoirien à 10 chiffres : 07 07 12 34 56. */
export function formatTel(t: string): string {
  return t.replace(/(\d{2})(?=\d)/g, '$1 ');
}
