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

/** Nom d'un article dans la langue choisie : le nom anglais facultatif de la fiche, sinon le français */
export const nomArticle = (m, langue) => (langue === 'en' && String(m?.nomEn || '').trim()) ? m.nomEn.trim() : (m?.nom || '')
/** Composition dans la langue choisie, même règle */
export const descriptionArticle = (m, langue) => (langue === 'en' && String(m?.descriptionEn || '').trim()) ? m.descriptionEn.trim() : (m?.description || '')
/** Nom français rappelé sous le nom anglais (pour le dire au stand), seulement s'il diffère */
export const nomFrancaisSiTraduit = (m, langue) => (langue === 'en' && String(m?.nomEn || '').trim() && m.nomEn.trim() !== m.nom) ? m.nom : ''
