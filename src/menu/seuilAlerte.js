/**
 * Seuil d'alerte de stock d'un article (correction du 06/12/2026).
 * Un seuil enregistré est respecté, même 0 (alors : pas d'alerte « stock bas », seulement la rupture).
 * Le seuil par défaut ne sert que si aucun seuil n'a été saisi (absent, vide ou illisible).
 */
export const SEUIL_ALERTE_DEFAUT = 10

export const seuilAlerteDe = (article, defaut = SEUIL_ALERTE_DEFAUT) => {
  const v = article?.seuilAlerte
  if (v === null || v === undefined || v === '') return defaut
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : defaut
}
