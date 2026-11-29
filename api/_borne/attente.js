/**
 * api/_borne/attente.js — attente au stand (amélioration 5, maquette validée le 29/11/2026)
 *
 * Aucun événement n'est enregistré au stand : un bénévole « Suivi » fait de temps en temps un relevé
 * (il touche le numéro de chaque ticket remis). Temps d'un ticket = remise − impression.
 * Affiché : la médiane du dernier relevé (au moins 5 tickets) pendant une heure ;
 * sinon un niveau d'affluence d'après les tickets imprimés pour le stand ces 15 dernières minutes.
 * Jamais de donnée personnelle : un temps par stand, jamais par personne.
 */
const QUART = 15 * 60 * 1000
const DUREE_AFFICHAGE = 60 * 60 * 1000
const MIN_TICKETS = 5
// Tickets imprimés pour un stand en 15 minutes
const SEUILS = { anime: 5, tres: 15 }

const niveauDe = (n) => n >= SEUILS.tres ? 'tres' : n >= SEUILS.anime ? 'anime' : 'calme'

/** Stands d'une commande (un ticket par stand) */
function standsDe(c) {
  return new Set((Array.isArray(c?.items) ? c.items : []).map(i => i && i.standId).filter(Boolean))
}

/** Tickets par stand (commandes non annulées) */
function ticketsParStand(commandes = []) {
  const n = {}
  for (const c of commandes) {
    if (!c || c.status === 'cancelled') continue
    standsDe(c).forEach(id => { n[id] = (n[id] || 0) + 1 })
  }
  return n
}

/** Relevé encore affiché : au moins 5 tickets, mesuré il y a moins d'une heure */
const enMs = (v) => v && typeof v.toMillis === 'function' ? v.toMillis() : Date.parse(v)

function releveValable(r, now) {
  const ms = enMs(r?.mesureA)
  return !!r && Number(r.nb) >= MIN_TICKETS && Number.isFinite(Number(r.mediane)) && ms <= now && now - ms < DUREE_AFFICHAGE
}

/**
 * Attente affichée par stand : { [standId]: { mediane, mesureA } | { niveau } }
 * releves : settings/attente.stands ; comptes : tickets des 15 dernières minutes
 */
function attentePublique({ releves = {}, comptes = {}, now = Date.now() }) {
  const out = {}
  for (const [id, n] of Object.entries(comptes || {})) if (n > 0) out[id] = { niveau: niveauDe(n) }
  for (const [id, r] of Object.entries(releves || {})) {
    if (releveValable(r, now)) out[id] = { mediane: Math.max(1, Math.round(Number(r.mediane))), mesureA: new Date(enMs(r.mesureA)).toISOString() }
  }
  return out
}

module.exports = { QUART, DUREE_AFFICHAGE, MIN_TICKETS, SEUILS, niveauDe, ticketsParStand, releveValable, attentePublique }
