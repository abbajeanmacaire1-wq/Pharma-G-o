import raw from './data/gardes.json';

export type LatLon = { lat: number; lon: number };

export type Pharmacie = {
  id: string;
  debut: string; // AAAA-MM-JJ, inclus
  fin: string; // AAAA-MM-JJ, inclus
  ville: string; // « Abidjan » ou ville de l'intérieur
  commune: string;
  horaires?: string; // absent = permanence 24 h/24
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
  items: { d: string; f: string; v: string; c: string; z: string; n: string; t: string[]; a: string; h?: string }[];
};

const data = raw as unknown as RawData;

export const SOURCE = data.source;

// Chaque semaine de garde va du samedi au vendredi (inclus).
export const SEMAINES = data.weeks.map(([debut, fin]) => ({ debut, fin }));

export const PHARMACIES: Pharmacie[] = data.items.map((it, i) => {
  const [lat, lon] = data.zones[it.z];
  return {
    id: `${it.d}-${i}`,
    debut: it.d,
    fin: it.f,
    ville: it.v,
    commune: it.c,
    horaires: it.h,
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

/** Date de référence pour une semaine affichée : aujourd'hui si c'est la semaine en cours, sinon son lundi. */
export function dateReference(i: number): string {
  if (i === semaineCourante()) return aujourdhui();
  const s = SEMAINES[i];
  if (!s) return aujourdhui();
  const [y, m, d] = s.debut.split('-').map(Number);
  return aujourdhui(new Date(y, m - 1, d + 2));
}

export function deGarde(p: Pharmacie, date: string): boolean {
  return p.debut <= date && date <= p.fin;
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
