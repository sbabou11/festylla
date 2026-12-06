/**
 * menu/regimes.js — filtres alimentaires (maquette validée le 29/11/2026)
 *
 * Régimes déclarés par le stand sur chaque article (menu.vege, menu.vegan, menu.halal) et
 * filtre « Sans ces allergènes » sur les 14 allergènes INCO déjà saisis (menu.allergenes).
 * Liste indicative : on n'affiche jamais « sans gluten » (règlement UE 828/2014), seulement
 * « le stand n'a pas déclaré cet allergène ». Halal : montré dès que le stand coche la case (choix de
 * l'organisateur du 06/12/2026) ; l'organisme certificateur est facultatif et affiché s'il est saisi.
 * Les filtres choisis restent sur le téléphone (données sensibles, RGPD art. 9).
 */

export const REGIMES = [
  { code: 'vege',  label: 'Végétarien', court: 'Végé',  labelEn: 'Vegetarian', courtEn: 'Veggie', icon: 'leaf' },
  { code: 'vegan', label: 'Végan',      court: 'Végan', labelEn: 'Vegan',      courtEn: 'Vegan',  icon: 'sprout' },
  { code: 'halal', label: 'Halal',      court: 'Halal', labelEn: 'Halal',      courtEn: 'Halal',  icon: 'badge-check' },
]

export const MENTION_INDICATIVE = "Liste indicative, renseignée par les stands. Traces possibles : en cas d'allergie, vérifiez au stand avant de commander."

/** Régimes d'un article (un végan est aussi végétarien ; halal dès que la case est cochée) */
export function regimesDe(m) {
  if (!m) return []
  const r = []
  if (m.vege === true || m.vegan === true) r.push('vege')
  if (m.vegan === true) r.push('vegan')
  if (m.halal === true) r.push('halal')
  return r
}

/** L'article passe-t-il les filtres ? filtres = { regimes: [], sans: [] } */
export function passeFiltres(m, filtres) {
  const reg = filtres?.regimes || [], sans = filtres?.sans || []
  if (!reg.length && !sans.length) return true
  const r = regimesDe(m)
  if (reg.some(x => !r.includes(x))) return false
  const al = Array.isArray(m?.allergenes) ? m.allergenes : []
  return !sans.some(x => al.includes(x))
}

export const nbFiltres = (f) => (f?.regimes?.length || 0) + (f?.sans?.length || 0)

const CLE = 'yllacash.filtresAlimentaires'
/** Filtres gardés sur ce téléphone seulement (jamais envoyés) */
export function lireFiltres() {
  try {
    const f = JSON.parse(localStorage.getItem(CLE) || 'null')
    if (f && Array.isArray(f.regimes) && Array.isArray(f.sans)) return { regimes: f.regimes.filter(x => REGIMES.some(g => g.code === x)), sans: f.sans.map(String) }
  } catch { /* stockage indisponible */ }
  return { regimes: [], sans: [] }
}
export function garderFiltres(f) {
  try { localStorage.setItem(CLE, JSON.stringify({ regimes: f.regimes || [], sans: f.sans || [] })) } catch { /* stockage indisponible */ }
}
