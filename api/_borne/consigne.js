/**
 * api/_borne/consigne.js — gobelets consignés (écocup, maquette validée le 28/11/2026)
 *
 * La consigne n'est pas une vente : elle part en opération à part (type 'consigne', nb, montant),
 * et revient sur le solde au retour du gobelet au bar (type 'consigne-retour'). Les ventes, la TVA
 * et la clôture ne la comptent donc pas. Même calcul côté écran : src/menu/consigne.js.
 * settings/carte.ecocup = { actif, montant } (centimes par gobelet) ; menu.ecocup = true sur l'article.
 */

/** Gobelets consignés encore chez le spectateur, d'après ses opérations */
function gobeletsEnConsigne(transactions = []) {
  let n = 0
  for (const t of transactions) {
    if (!t) continue
    if (t.type === 'consigne') n += Number(t.nb) || 0
    else if (t.type === 'consigne-retour') n -= Number(t.nb) || 0
  }
  return Math.max(0, n)
}

/** Gobelets servis dans ce panier : lignes [{ id, qty }] ; menuById : Map id → article */
function gobeletsDuPanier(lignes = [], menuById = new Map()) {
  return lignes.reduce((s, l) => s + (menuById.get(String(l.id))?.ecocup === true ? Math.max(0, Math.floor(Number(l.qty) || 0)) : 0), 0)
}

/**
 * Consigne à payer. ecocup : { actif, montant } ; gobelets : du panier ; deja : gobelets réutilisés
 * (choisis par le client, ou ceux déjà en consigne) → { nb, montantUnit, total }
 */
function consigneDuPanier(ecocup, gobelets, deja = 0) {
  if (!ecocup || ecocup.actif !== true || !(Number(ecocup.montant) > 0) || gobelets <= 0) return { nb: 0, montantUnit: 0, total: 0 }
  const nb = Math.max(0, gobelets - Math.max(0, Math.min(gobelets, Math.floor(Number(deja) || 0))))
  const montantUnit = Math.round(Number(ecocup.montant))
  return { nb, montantUnit, total: nb * montantUnit }
}

module.exports = { gobeletsEnConsigne, gobeletsDuPanier, consigneDuPanier }
