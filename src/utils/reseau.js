/**
 * utils/reseau.js — réseau de la borne (amélioration 8, maquette validée le 30/11/2026)
 *
 * navigator.onLine ne suffit pas (Wi-Fi branché mais Internet coupé) : on sonde un petit fichier
 * du site, jamais mis en cache. En ligne : une sonde toutes les 30 s (coupure retenue après deux
 * échecs). Hors ligne : une sonde toutes les 10 s, et la borne reprend dès qu'elle répond.
 * Une erreur réseau vue ailleurs (identification, paiement) signale aussi la coupure.
 * La borne ne paie jamais hors ligne : cet état sert seulement à le dire clairement.
 */
import { useEffect, useState } from 'react'

export const SONDE_EN_LIGNE_MS = 30_000
export const SONDE_HORS_LIGNE_MS = 10_000

/** Erreur due au réseau (et non un refus du serveur, qui porte un statut) */
export const estErreurReseau = (e) => {
  if (!e || e.status) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (e.code === 'unavailable' || e.code === 'deadline-exceeded') return true
  return e.name === 'TypeError' || e.name === 'AbortError' || /network|failed to fetch|load failed|offline/i.test(String(e.message || ''))
}

let etat = { enLigne: typeof navigator === 'undefined' || navigator.onLine !== false, depuis: null }
if (!etat.enLigne) etat = { enLigne: false, depuis: Date.now() }
const abonnes = new Set()
let minuteur = null
let echecs = 0

const publier = (e) => { etat = e; abonnes.forEach(f => f(etat)) }
const coupe = () => { if (etat.enLigne) publier({ enLigne: false, depuis: Date.now() }) }

async function sonder() {
  const c = typeof AbortController !== 'undefined' ? new AbortController() : null
  const t = setTimeout(() => c?.abort(), 5000)
  try {
    const r = await fetch(`/manifest.webmanifest?reseau=${Date.now()}`, { cache: 'no-store', signal: c?.signal })
    return r.ok
  } catch { return false } finally { clearTimeout(t) }
}

function planifier(ms) {
  clearTimeout(minuteur)
  if (!abonnes.size) return
  minuteur = setTimeout(tour, ms ?? (etat.enLigne ? SONDE_EN_LIGNE_MS : SONDE_HORS_LIGNE_MS))
}

async function tour() {
  const ok = await sonder()
  if (ok) { echecs = 0; if (!etat.enLigne) publier({ enLigne: true, depuis: null }) }
  else if (etat.enLigne && ++echecs >= 2) { echecs = 0; coupe() }
  else if (etat.enLigne) { planifier(5000); return }   // premier échec : on revérifie vite
  planifier()
}

/** Une erreur réseau a été vue : la borne passe hors ligne et sonde toutes les 10 s */
export function signalerCoupure() { coupe(); planifier() }

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => { coupe(); planifier() })
  window.addEventListener('online', () => { planifier(0) })
}

/** État du réseau : { enLigne, depuis } (depuis = début de la coupure, en ms) */
export function useReseau() {
  const [e, setE] = useState(etat)
  useEffect(() => {
    abonnes.add(setE)
    setE(etat)
    if (abonnes.size === 1) planifier()
    return () => { abonnes.delete(setE); if (!abonnes.size) clearTimeout(minuteur) }
  }, [])
  return e
}

/** Clé unique d'une commande de la borne : renvoyée telle quelle, elle ne débite jamais deux fois */
export const nouvelleCle = () => {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const n = new Uint32Array(20)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(n)
  else for (let i = 0; i < n.length; i++) n[i] = Math.floor(Math.random() * 2 ** 32)
  return 'brn' + Array.from(n, x => a[x % a.length]).join('')
}
export const CLE_RE = /^brn[A-Za-z0-9]{20}$/
