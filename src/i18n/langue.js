/**
 * i18n/langue.js — traduction de l'appli publique (amélioration 6, maquette validée le 29/11/2026)
 *
 * Le français est la langue de l'appli (loi Toubon) : les textes sont écrits en français et servent
 * de clés. L'anglais n'est qu'un ajout, proposé seulement si l'admin coche « Proposer l'anglais »
 * (settings/global.anglais). Un texte absent de la table reste en français.
 */
export const LANGUES = ['fr', 'en']

/** Remplace {n}, {nom}… par leurs valeurs */
export const remplir = (s, vars) => vars ? String(s).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '')) : s

/** Traducteur pour une table { 'texte français': 'English text' } */
export function traducteur(table) {
  return (langue, fr, vars) => remplir(langue === 'en' ? (table[fr] ?? fr) : fr, vars)
}
