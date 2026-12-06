/**
 * Cacher / afficher son solde (variante D, maquette validée le 06/12/2026).
 * - L'œil de l'accueil cache ou affiche le montant d'un appui ; le choix est gardé sur ce téléphone.
 * - Réglage « Cacher mon solde à l'ouverture » : le solde arrive caché à chaque ouverture.
 * Préférence d'affichage demandée par la personne, gardée sur le téléphone seulement (aucun envoi).
 */
import { useState } from 'react'

const CLE_OEIL = 'yllacash.solde.cache'
const CLE_OUVERTURE = 'yllacash.solde.cacherOuverture'

const lire = (cle) => { try { return localStorage.getItem(cle) === '1' } catch { return false } }
const garder = (cle, v) => { try { localStorage.setItem(cle, v ? '1' : '0') } catch { /* stockage indisponible */ } }

/** État de départ : caché si le réglage d'ouverture est actif, sinon le dernier choix de l'œil */
export const soldeCacheAuDepart = () => lire(CLE_OUVERTURE) || lire(CLE_OEIL)

export default function useSoldeCache() {
  const [cache, setCache] = useState(soldeCacheAuDepart)
  const [cacherOuverture, setOuverture] = useState(() => lire(CLE_OUVERTURE))
  const basculer = () => setCache(c => { garder(CLE_OEIL, !c); return !c })
  const setCacherOuverture = (v) => { garder(CLE_OUVERTURE, v); setOuverture(v) }
  return { cache, basculer, cacherOuverture, setCacherOuverture }
}
