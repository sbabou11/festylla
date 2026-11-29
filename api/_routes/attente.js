/**
 * api/attente.js — attente au stand, lue par le téléphone du spectateur, la borne et « En direct »
 * (amélioration 5, maquette validée le 29/11/2026)
 *
 * POST /api/attente { action: 'public', ev }
 *   → { stands: { [standId]: { mediane, mesureA } | { niveau: 'calme' | 'anime' | 'tres' } }, maintenant }
 * Public et en lecture seule : rien que des chiffres par stand, aucune donnée personnelle.
 * Le compte des tickets des 15 dernières minutes est gardé deux minutes (settings/attente-niveaux)
 * pour ne pas relire les commandes à chaque téléphone.
 */
const { admin, getDb, readBody } = require('../_billets/admin')
const { QUART, ticketsParStand, attentePublique } = require('../_borne/attente')

const ID = /^[\w-]{1,128}$/
const FRAIS = 2 * 60 * 1000

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST attendu.' }); return }
  let body
  try { body = await readBody(req) } catch { res.status(400).json({ error: 'Requête illisible.' }); return }
  if (body?.action !== 'public' || !ID.test(String(body.ev || ''))) { res.status(400).json({ error: 'Requête invalide.' }); return }
  try {
    const db = getDb()
    const evRef = db.collection('events').doc(body.ev)
    const now = Date.now()
    const [att, cache] = await Promise.all([
      evRef.collection('settings').doc('attente').get(),
      evRef.collection('settings').doc('attente-niveaux').get(),
    ])
    let comptes = cache.exists ? cache.data().comptes : null
    if (!comptes || !(now - Number(cache.data().calculeA) < FRAIS)) {
      const ev = await evRef.get()
      if (!ev.exists) { res.status(404).json({ error: 'Événement introuvable.' }); return }
      const snap = await evRef.collection('commandes').where('createdAt', '>=', admin.firestore.Timestamp.fromMillis(now - QUART)).get()
      comptes = ticketsParStand(snap.docs.map(d => d.data()))
      await evRef.collection('settings').doc('attente-niveaux').set({ comptes, calculeA: now })
    }
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ stands: attentePublique({ releves: att.exists ? att.data().stands : {}, comptes, now }), maintenant: now })
  } catch (e) {
    console.warn('attente', e.message)
    res.status(500).json({ error: 'Attente indisponible.' })
  }
}
