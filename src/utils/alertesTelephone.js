/**
 * utils/alertesTelephone.js — jeton de notification du téléphone du titulaire (alertes des bracelets,
 * maquette validée le 28/11/2026). Même service que les notifications de l'équipe (hooks/useFCM.js) :
 * même clé publique VAPID et même service worker /firebase-messaging-sw.js.
 * Sur iPhone, les notifications ne marchent que si l'appli est installée sur l'écran d'accueil.
 */
const VAPID_KEY = 'BIWPnTVnzojV9EQHpD584iIpp9F4uE3cGrv9ofEC01z6pSSFqJPxKidcYg4Fq28msKgOYR7z9lL8UjUT4YCYn-k'

const cleLocale = (ev, specId) => `yllacash-alertes-${ev}-${specId}`
export const jetonMemorise = (ev, specId) => { try { return localStorage.getItem(cleLocale(ev, specId)) || '' } catch { return '' } }
export const memoriserJeton = (ev, specId, jeton) => {
  try { if (jeton) localStorage.setItem(cleLocale(ev, specId), jeton); else localStorage.removeItem(cleLocale(ev, specId)) } catch { /* rien */ }
}

/** Le téléphone peut-il recevoir des alertes ? → '' si oui, sinon la raison à afficher */
export function raisonSansAlertes(nav = typeof navigator !== 'undefined' ? navigator : null, win = typeof window !== 'undefined' ? window : null) {
  if (!nav || !win || !('serviceWorker' in nav) || !('Notification' in win)) {
    const ios = /iPad|iPhone|iPod/.test(nav?.userAgent || '')
    return ios ? "Sur iPhone, installez d'abord « Mon solde » sur l'écran d'accueil (Partager › Sur l'écran d'accueil), puis ouvrez-le depuis l'icône."
      : 'Ce navigateur ne reçoit pas de notifications.'
  }
  if (win.Notification.permission === 'denied') return 'Les notifications sont bloquées pour ce site dans les réglages du téléphone.'
  return ''
}

/** Demande l'autorisation et renvoie le jeton de ce téléphone (lève une Error lisible sinon) */
export async function obtenirJeton() {
  const raison = raisonSansAlertes()
  if (raison) throw new Error(raison)
  if (Notification.permission !== 'granted') {
    const p = await Notification.requestPermission()
    if (p !== 'granted') throw new Error('Alertes non autorisées sur ce téléphone.')
  }
  const { isSupported, getMessaging, getToken } = await import('firebase/messaging')
  if (!(await isSupported())) throw new Error('Ce navigateur ne reçoit pas de notifications.')
  const { default: app } = await import('../firebase/config')
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/firebase-cloud-messaging-push-scope', updateViaCache: 'none' })
  const jeton = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg })
  if (!jeton) throw new Error("Impossible d'activer les alertes sur ce téléphone. Réessayez.")
  return jeton
}
