/**
 * api/_qr/alertes.js — alertes au titulaire quand un de ses bracelets paie (maquette validée le 28/11/2026)
 *
 * Consentement (RGPD) : rien ne part tant que le titulaire n'a pas autorisé les alertes sur son
 * téléphone ; il les coupe à tout moment. L'alerte ne montre que le prénom, le montant et l'article
 * ou le stand, jamais le solde complet ni le numéro du bracelet.
 *
 * Base (serveur seulement, comme les bracelets) :
 *   events/{ev}/bracelets/alertes-{specDoc}   { tokens: [jetons de notification], majMs }
 *   events/{ev}/bracelets/{numero}.alertes    { achat, plafond, refus } (par défaut : achat et plafond)
 */
const MAX_TELEPHONES = 5
const SEUIL_PLAFOND = 500   // centimes : « presque atteint » quand il reste moins de 5 €

const docAlertes = (evRef, specDoc) => evRef.collection('bracelets').doc(`alertes-${specDoc}`)
const reglagesAlertes = (b) => ({ achat: b?.alertes?.achat !== false, plafond: b?.alertes?.plafond !== false, refus: b?.alertes?.refus === true })
const euros = (c) => ((Number(c) || 0) / 100).toFixed(2).replace('.', ',') + ' €'

/**
 * Alertes à envoyer après un événement de bracelet, sans base de données (testé).
 * evenement : { type: 'achat'|'refus', prenom, total, resume, resteAvant, reste, plafond, message }
 */
function alertesPour(reglages, ev) {
  const qui = ev.prenom || 'Un bracelet'
  const out = []
  if (ev.type === 'achat') {
    if (reglages.achat) {
      out.push({ title: `${qui} a payé ${euros(ev.total)}`, body: [ev.resume, ev.reste != null ? `reste ${euros(ev.reste)} aujourd'hui` : ''].filter(Boolean).join(' · ') })
    }
    if (reglages.plafond && ev.reste != null && ev.reste < SEUIL_PLAFOND && !(ev.resteAvant != null && ev.resteAvant < SEUIL_PLAFOND)) {
      out.push({ title: `${qui} approche de son plafond`, body: `Reste ${euros(ev.reste)} aujourd'hui${ev.plafond ? ` sur ${euros(ev.plafond)}` : ''}` })
    }
  } else if (ev.type === 'refus' && reglages.refus) {
    out.push({ title: `Achat refusé pour ${qui}`, body: String(ev.message || '').slice(0, 160) })
  }
  return out
}

/** Envoie les alertes au(x) téléphone(s) du titulaire ; retire les jetons devenus invalides. Ne lève jamais. */
async function envoyerAlertes(admin, evRef, specDoc, alertes, { url = '/' } = {}) {
  if (!alertes.length) return 0
  try {
    const ref = docAlertes(evRef, specDoc)
    const snap = await ref.get()
    const tokens = (snap.exists && snap.data().tokens) || []
    if (!tokens.length) return 0
    const invalides = new Set()
    for (const a of alertes) {
      const r = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title: a.title, body: a.body },
        data: { url },
        webpush: { notification: { icon: '/logo-192.png', badge: '/logo-192.png', tag: `bracelet-${a.title}` }, fcmOptions: { link: url } },
      })
      r.responses.forEach((x, i) => {
        const code = x.error && x.error.code
        if (!x.success && (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token')) invalides.add(tokens[i])
      })
    }
    if (invalides.size) await ref.set({ tokens: tokens.filter(t => !invalides.has(t)) }, { merge: true })
    return alertes.length
  } catch (e) {
    console.error('alertes bracelet:', e.message)
    return 0
  }
}

/** Ajoute ou retire le téléphone du titulaire */
async function inscrireTelephone(evRef, specDoc, token, { retirer = false, now = Date.now() } = {}) {
  const t = String(token || '').trim()
  if (!t || t.length > 4096) return null
  const ref = docAlertes(evRef, specDoc)
  const snap = await ref.get()
  let tokens = (snap.exists && snap.data().tokens) || []
  tokens = tokens.filter(x => x !== t)
  if (!retirer) tokens = [...tokens, t].slice(-MAX_TELEPHONES)
  await ref.set({ tokens, majMs: now })
  return tokens.length
}

module.exports = { alertesPour, envoyerAlertes, inscrireTelephone, reglagesAlertes, docAlertes, SEUIL_PLAFOND }
