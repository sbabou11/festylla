/**
 * utils/directData.js — page « En direct » (maquette validée le 29/11/2026)
 *
 * Ventes par stand (dernière heure, heure d'avant, journée), affluence par quart d'heure
 * (bracelets ou comptes différents qui paient), commandes en attente par stand.
 * Montants en centimes. Chiffres indicatifs : hors consignes de gobelets (types à part)
 * et hors consommations bénévoles (« benev-retrait », valeur offerte). La clôture fait foi.
 * Aucune donnée nouvelle : tout vient des opérations et réservations déjà suivies.
 */
import { txTime, dayStart } from './dashboardData'

const MIN = 60 * 1000
const QUART = 15 * MIN
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** Ventes réelles (pas de consigne, pas de valeur offerte aux bénévoles) */
export const TYPES_VENTE = ['debit', 'retrait']
/** Opérations où quelqu'un paie (pour l'affluence) */
const TYPES_PAIEMENT = ['debit', 'retrait', 'reservation']
const SANS_STAND = '_sans'

const cleNom = (n) => String(n || '').trim().toLowerCase()
const montantDe = (t) => Math.max(0, Math.round(Number(t?.montant) || 0))

/** Part de chaque stand dans une opération : [[standId, montant]] (répartie au prorata des articles) */
export function partsParStand(t, parNom) {
  const total = montantDe(t)
  const items = Array.isArray(t.items) ? t.items : []
  const valeur = (i) => Number(i.total) || (Number(i.qty) || 1) * (Number(i.prixUnit ?? i.prix) || 0)
  const somme = items.reduce((s, i) => s + valeur(i), 0)
  if (!items.length || !somme) {
    const st = t.standId || SANS_STAND
    return [[st, total]]
  }
  const parts = new Map()
  for (const i of items) {
    const st = i.standId || parNom.get(cleNom(i.nom))?.standId || SANS_STAND
    parts.set(st, (parts.get(st) || 0) + Math.round(total * valeur(i) / somme))
  }
  return [...parts.entries()]
}

const nomStand = (id, standById) => {
  if (id === SANS_STAND) return 'Sans stand'
  const st = standById.get(id)
  return st ? (st.nom || `Stand ${st.numero}`) : 'Stand supprimé'
}

/**
 * Ventes par stand : dernière heure, heure d'avant, évolution (%), journée festival, commandes en attente.
 * Trié par ventes de la dernière heure, puis de la journée.
 */
export function ventesParStand({ logs = [], menu = [], stands = [], reservations = [], now = Date.now() }) {
  const parNom = new Map(menu.map(m => [cleNom(m.nom), m]))
  const standById = new Map(stands.map(s => [s.id, s]))
  const debutJour = dayStart(now)
  const lignes = new Map()
  const ligne = (id) => {
    if (!lignes.has(id)) lignes.set(id, { id, nom: nomStand(id, standById), heure: 0, avant: 0, jour: 0, attente: 0 })
    return lignes.get(id)
  }
  stands.forEach(s => ligne(s.id))

  for (const t of logs) {
    if (!t || !TYPES_VENTE.includes(t.type)) continue
    const ms = txTime(t)
    if (ms == null || ms > now || ms < Math.min(debutJour, now - 2 * HOUR)) continue
    for (const [st, m] of partsParStand(t, parNom)) {
      const l = ligne(st)
      if (ms >= debutJour) l.jour += m
      if (ms >= now - HOUR) l.heure += m
      else if (ms >= now - 2 * HOUR) l.avant += m
    }
  }
  for (const [id, n] of Object.entries(attenteParStand(reservations, parNom))) ligne(id).attente += n

  return [...lignes.values()]
    .filter(l => l.id !== SANS_STAND || l.jour || l.heure || l.attente)
    .map(l => ({ ...l, evolution: l.avant ? Math.round((l.heure - l.avant) / l.avant * 100) : null }))
    .sort((a, b) => b.heure - a.heure || b.jour - a.jour || a.nom.localeCompare(b.nom))
}

/** Réservations à préparer (en attente ou en préparation), comptées une fois par stand concerné */
export function attenteParStand(reservations = [], parNom = new Map()) {
  const n = {}
  for (const r of reservations) {
    if (!r || !['pending', 'processing'].includes(r.status)) continue
    const ids = new Set((Array.isArray(r.items) ? r.items : [])
      .map(i => i.standId || parNom.get(cleNom(i.nom))?.standId || SANS_STAND))
    if (!ids.size) ids.add(r.standId || SANS_STAND)
    ids.forEach(id => { n[id] = (n[id] || 0) + 1 })
  }
  return n
}

/** Qui paie : bracelet, sinon compte spectateur, sinon bénévole (jamais de nom) */
const payeur = (t) => t.bracelet ? `b:${t.bracelet}` : t.specId ? `s:${t.specId}` : t.benevoleId ? `v:${t.benevoleId}` : null

/**
 * Affluence : nombre de payeurs différents par quart d'heure.
 * passes quarts terminés + le quart en cours + futurs à venir ; veille à la même heure pour comparer.
 */
export function affluence(logs = [], now = Date.now(), { passes = 12, futurs = 3 } = {}) {
  const debutQuart = Math.floor(now / QUART) * QUART
  const premier = debutQuart - passes * QUART
  const n = passes + 1 + futurs
  const auj = Array.from({ length: n }, () => new Set())
  const hier = Array.from({ length: n }, () => new Set())
  for (const t of logs) {
    if (!t || !TYPES_PAIEMENT.includes(t.type)) continue
    const p = payeur(t)
    const ms = txTime(t)
    if (!p || ms == null || ms > now) continue
    const i = Math.floor((ms - premier) / QUART)
    if (i >= 0 && i < n) auj[i].add(p)
    const j = Math.floor((ms + DAY - premier) / QUART)
    if (j >= 0 && j < n) hier[j].add(p)
  }
  return Array.from({ length: n }, (_, i) => ({
    debut: premier + i * QUART,
    aujourdhui: i <= passes ? auj[i].size : null,
    hier: hier[i].size,
    enCours: i === passes,
  }))
}

/** Ventes (hors consignes et bénévoles) entre deux instants */
export function ventesEntre(logs = [], from, to) {
  let s = 0
  for (const t of logs) {
    if (!t || !TYPES_VENTE.includes(t.type)) continue
    const ms = txTime(t)
    if (ms != null && ms >= from && ms < to) s += montantDe(t)
  }
  return s
}
