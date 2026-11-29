/**
 * firebase/attente.js — relevé d'attente au stand (amélioration 5, maquette validée le 29/11/2026)
 *
 * Écrit par le bénévole dont l'onglet « Suivi » est ouvert (mêmes droits qu'aujourd'hui sur les
 * commandes et les réglages, règles inchangées) :
 *   - events/{ev}/commandes/{id}.remiseStand.{standId} : heure de remise du ticket au stand
 *   - events/{ev}/settings/attente.stands.{standId} : { mediane, nb, mesureA } (aucun nom)
 * Lu par tous via /api/attente (médiane ou niveau d'affluence par stand).
 */
import { collection, deleteField, doc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore'
import { db } from './config'
import { apiFetch } from './session'

const ID = /^[\w-]{1,128}$/

/** Commandes des 90 dernières minutes (tickets proposés au relevé) */
export function watchTicketsRecents(eventId, cb) {
  if (!eventId) { cb([]); return () => {} }
  const depuis = Timestamp.fromMillis(Date.now() - 90 * 60 * 1000)
  return onSnapshot(query(collection(db, 'events', eventId, 'commandes'), where('createdAt', '>=', depuis)),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))), () => cb([]))
}

/** Ticket remis (heure du serveur, comme l'impression) ou remise annulée */
export async function marquerRemis(eventId, commandeId, standId, remis) {
  if (!ID.test(standId || '')) throw new Error('Stand inconnu')
  await updateDoc(doc(db, 'events', eventId, 'commandes', commandeId), { [`remiseStand.${standId}`]: remis ? serverTimestamp() : deleteField() })
}

/** Publie le relevé d'un stand (à partir de 5 tickets) ; null le retire (moins de 5 après une annulation) */
export async function publierReleve(eventId, standId, releve) {
  if (!ID.test(standId || '')) throw new Error('Stand inconnu')
  await setDoc(doc(db, 'events', eventId, 'settings', 'attente'), {
    stands: { [standId]: releve ? { mediane: releve.mediane, nb: releve.nb, mesureA: serverTimestamp() } : deleteField() },
  }, { merge: true })
}

/** Derniers relevés publiés (par stand) */
export function watchReleves(eventId, cb) {
  if (!eventId) { cb({}); return () => {} }
  return onSnapshot(doc(db, 'events', eventId, 'settings', 'attente'), snap => cb(snap.data({ serverTimestamps: 'estimate' })?.stands || {}), () => cb({}))
}

/** Attente affichée par stand, calculée par le serveur */
export async function lireAttente(eventId) {
  const r = await apiFetch('/api/attente', { body: { action: 'public', ev: eventId } })
  return r.stands || {}
}
