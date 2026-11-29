/**
 * hooks/useAttente.js — attente par stand (médiane mesurée ou niveau d'affluence), relue chaque minute
 * tant que l'écran est visible. Rien d'affiché si le service ne répond pas.
 */
import { useEffect, useState } from 'react'
import { lireAttente } from '../firebase/attente'

export default function useAttente(eventId, { actif = true, intervalle = 60000 } = {}) {
  const [attente, setAttente] = useState({})
  useEffect(() => {
    if (!eventId || !actif) return
    let fini = false
    const lire = () => {
      if (document.visibilityState === 'hidden') return
      lireAttente(eventId).then(a => { if (!fini) setAttente(a) }).catch(() => {})
    }
    lire()
    const t = setInterval(lire, intervalle)
    const vu = () => { if (document.visibilityState === 'visible') lire() }
    document.addEventListener('visibilitychange', vu)
    return () => { fini = true; clearInterval(t); document.removeEventListener('visibilitychange', vu) }
  }, [eventId, actif, intervalle])
  return attente
}
