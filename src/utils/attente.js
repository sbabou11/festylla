/**
 * utils/attente.js — relevé d'attente au stand (amélioration 5, maquette validée le 29/11/2026)
 *
 * Un bénévole « Suivi » se place au comptoir et touche le numéro de chaque ticket remis.
 * Temps d'un ticket = remise − impression. Médiane affichée à partir de 5 tickets, pendant une heure.
 * Les seuils d'affluence et l'heure de validité sont calculés par le serveur (api/_borne/attente.js).
 */
export const MIN_TICKETS = 5
/** Tickets proposés au relevé : imprimés ces 45 dernières minutes */
export const FENETRE_TICKETS = 45 * 60 * 1000
export const DUREE_AFFICHAGE = 60 * 60 * 1000

export const LIBELLE_NIVEAU = { calme: 'Calme', anime: 'Animé', tres: 'Très demandé' }

export const enMs = (v) => {
  if (!v) return null
  if (typeof v.toMillis === 'function') return v.toMillis()
  if (typeof v.seconds === 'number') return v.seconds * 1000
  const ms = Date.parse(v)
  return Number.isFinite(ms) ? ms : null
}

/** Heure d'impression du ticket (création de la commande à la borne) */
export const imprimeA = (c) => enMs(c?.collectedAt) ?? enMs(c?.createdAt) ?? enMs(c?.timestamp)

/** Heure de Paris, « 21h25 » */
export const hm = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).replace(':', 'h')

export function mediane(valeurs) {
  const v = valeurs.filter(Number.isFinite).sort((a, b) => a - b)
  if (!v.length) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

/**
 * Tickets d'un stand pour le relevé commencé à `debut` :
 * aRemettre (imprimés depuis 45 min, pas encore touchés), remis (touchés pendant ce relevé)
 */
export function ticketsReleve(commandes = [], standId, debut, now = Date.now()) {
  const aRemettre = [], remis = []
  for (const c of commandes) {
    if (!c || c.status === 'cancelled') continue
    if (!(Array.isArray(c.items) && c.items.some(i => i?.standId === standId))) continue
    const imp = imprimeA(c)
    if (imp == null) continue
    const rem = enMs(c.remiseStand?.[standId])
    const t = { id: c.id, numero: c.numero, imprimeA: imp, remisA: rem }
    if (rem != null) { if (rem >= debut) remis.push(t) }
    else if (imp >= now - FENETRE_TICKETS && imp <= now + 60000) aRemettre.push(t)
  }
  aRemettre.sort((a, b) => a.imprimeA - b.imprimeA || (a.numero || 0) - (b.numero || 0))
  remis.sort((a, b) => b.remisA - a.remisA)
  return { aRemettre, remis }
}

/** Résumé d'un relevé : nombre de tickets remis, attente médiane en minutes (null sous 5 tickets) */
export function resumeReleve(remis = []) {
  const nb = remis.length
  const m = mediane(remis.map(t => (t.remisA - t.imprimeA) / 60000).filter(x => x >= 0))
  return { nb, mediane: nb >= MIN_TICKETS && m != null ? Math.max(1, Math.round(m)) : null }
}

/** Texte court d'une attente renvoyée par le serveur */
export function texteAttente(a) {
  if (!a) return null
  if (a.mediane != null) return `≈ ${a.mediane} min`
  return LIBELLE_NIVEAU[a.niveau] || null
}
