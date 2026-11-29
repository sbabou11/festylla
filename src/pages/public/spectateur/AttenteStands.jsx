/**
 * pages/public/spectateur/AttenteStands.jsx — « Attente aux stands » au-dessus des articles de la
 * catégorie affichée (amélioration 5, maquette validée le 29/11/2026). Rien si aucun chiffre.
 */
import React from 'react'
import { Clock } from 'lucide-react'
import clsx from 'clsx'
import { LIBELLE_NIVEAU, hm } from '../../../utils/attente'
import s from './AttenteStands.module.css'
import { tr, LANGUE, locale } from '../../../i18n/spectateur'

/** Stands des articles, dans l'ordre de la carte, avec une attente connue */
export function standsAvecAttente(items = [], stands = [], attente = {}) {
  const ids = new Set(items.map(m => m.standId).filter(Boolean))
  return stands.filter(st => ids.has(st.id) && attente[st.id]).map(st => ({ st, a: attente[st.id] }))
}

export default function AttenteStands({ items, stands, attente }) {
  const lignes = standsAvecAttente(items, stands, attente)
  if (!lignes.length) return null
  return (
    <div className={clsx('nv-card', s.boite)}>
      <span className={s.titre}>{tr("Attente aux stands")}</span>
      {lignes.map(({ st, a }) => (
        <div key={st.id} className={s.ligne}>
          <span className={s.nom}><Clock size={14} aria-hidden="true" /> {st.nom || tr("Stand {numero}", { numero: st.numero })}</span>
          {a.mediane != null
            ? <b className={s.temps}>≈ {a.mediane} {tr("min")} <span className={s.mu}>{tr("· mesuré à")} {hm(Date.parse(a.mesureA))}</span></b>
            : <span className={clsx(s.niveau, s[a.niveau])}>{tr(LIBELLE_NIVEAU[a.niveau])}</span>}
        </div>
      ))}
      <span className={s.note}>{tr("Temps indicatif, mesuré au stand. Il peut changer d'ici à votre passage.")}</span>
    </div>
  )
}
