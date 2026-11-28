/**
 * menu/consigne.js — gobelets consignés (écocup, 28/11/2026), même calcul que api/_borne/consigne.js
 * La consigne n'est pas une vente : opérations à part 'consigne' et 'consigne-retour'.
 */
export function gobeletsDuPanier(lignes = [], menuById = new Map()) {
  return lignes.reduce((s, l) => s + (menuById.get(String(l.id))?.ecocup === true ? Math.max(0, Math.floor(Number(l.qty) || 0)) : 0), 0)
}

export function consigneDuPanier(ecocup, gobelets, deja = 0) {
  if (!ecocup || ecocup.actif !== true || !(Number(ecocup.montant) > 0) || gobelets <= 0) return { nb: 0, montantUnit: 0, total: 0 }
  const nb = Math.max(0, gobelets - Math.max(0, Math.min(gobelets, Math.floor(Number(deja) || 0))))
  const montantUnit = Math.round(Number(ecocup.montant))
  return { nb, montantUnit, total: nb * montantUnit }
}
