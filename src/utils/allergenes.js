/**
 * utils/allergenes.js
 *
 * Liste officielle des 14 allergènes à déclaration obligatoire (UE — règlement INCO).
 * Chaque allergène a un code stable (utilisé en base), un label affichable
 * et un emoji pour repérage visuel rapide.
 */

export const ALLERGENES_UE = [
  { code: 'gluten',     label: 'Gluten', labelEn: 'Cereals containing gluten',           emoji: '🌾' },
  { code: 'crustaces',  label: 'Crustacés', labelEn: 'Crustaceans',        emoji: '🦐' },
  { code: 'oeufs',      label: 'Œufs', labelEn: 'Eggs',             emoji: '🥚' },
  { code: 'poissons',   label: 'Poissons', labelEn: 'Fish',         emoji: '🐟' },
  { code: 'arachides',  label: 'Arachides', labelEn: 'Peanuts',        emoji: '🥜' },
  { code: 'soja',       label: 'Soja', labelEn: 'Soybeans',             emoji: '🫘' },
  { code: 'lait',       label: 'Lait', labelEn: 'Milk',             emoji: '🥛' },
  { code: 'fruits_coque', label: 'Fruits à coque', labelEn: 'Nuts', emoji: '🌰' },
  { code: 'celeri',     label: 'Céleri', labelEn: 'Celery',           emoji: '🌿' },
  { code: 'moutarde',   label: 'Moutarde', labelEn: 'Mustard',         emoji: '🟡' },
  { code: 'sesame',     label: 'Graines de sésame', labelEn: 'Sesame seeds', emoji: '🌱' },
  { code: 'sulfites',   label: 'Sulfites', labelEn: 'Sulphites',         emoji: '🍷' },
  { code: 'lupin',      label: 'Lupin', labelEn: 'Lupin',            emoji: '🌼' },
  { code: 'mollusques', label: 'Mollusques', labelEn: 'Molluscs',       emoji: '🐚' },
]

// Map rapide code → infos, pour résolution en O(1).
export const ALLERGENES_BY_CODE = Object.fromEntries(
  ALLERGENES_UE.map(a => [a.code, a])
)

/**
 * Résout un code allergène en label affichable.
 * Si le code n'est pas dans la liste UE, renvoie le code tel quel (custom).
 */
export function labelAllergene(code, langue = 'fr') {
  const a = ALLERGENES_BY_CODE[code]
  // Anglais (amélioration 6, 29/11/2026) : noms officiels de l'annexe II du règlement INCO
  return a ? (langue === 'en' && a.labelEn ? a.labelEn : a.label) : code
}
