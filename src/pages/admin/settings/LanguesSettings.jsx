/**
 * pages/admin/settings/LanguesSettings.jsx — langues proposées au public (amélioration 6,
 * maquette validée le 29/11/2026)
 *
 * Un interrupteur pour tout l'événement, dans events/{id}/settings/global.anglais :
 * « English » sur l'accueil de la borne et dans le profil du spectateur. Désactivé par défaut :
 * le français reste la langue de l'appli (loi Toubon) ; l'anglais n'est qu'un ajout.
 * Le ticket imprimé et les conditions d'utilisation restent en français. Réservé aux administrateurs,
 * noté au journal d'audit.
 */
import React, { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { Languages } from 'lucide-react'
import { db } from '../../../firebase/config'
import { saveSettings, addAuditLog } from '../../../firebase/service'
import useEventStore from '../../../store/useEventStore'
import useAuthStore from '../../../store/useAuthStore'
import { friendlyError } from '../../../utils/errors'
import { Card, toast } from '../../../ui'
import s from './settings.module.css'

const heure = (iso) => { try { return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) } catch { return '' } }

export default function LanguesSettings() {
  const { currentEventId } = useEventStore()
  const { user } = useAuthStore()
  const [etat, setEtat] = useState({})
  const [busy, setBusy] = useState(false)
  const admin = ['admin', 'super_admin'].includes(user?.role)

  useEffect(() => {
    if (!currentEventId) return
    return onSnapshot(doc(db, 'events', currentEventId, 'settings', 'global'), snap => setEtat(snap.data() || {}), () => {})
  }, [currentEventId])

  if (!admin || !currentEventId) return null
  const actif = etat.anglais === true
  const basculer = async () => {
    setBusy(true)
    try {
      const qui = user?.nom || user?.email || 'Admin'
      await saveSettings({ anglais: !actif, anglaisLe: new Date().toISOString(), anglaisPar: qui }, currentEventId)
      addAuditLog(!actif ? 'ANGLAIS_ACTIVE' : 'ANGLAIS_DESACTIVE', {
        staff: qui, label: !actif ? 'Anglais proposé au public (borne et espace spectateur)' : 'Anglais retiré : tout repasse en français',
      }).catch(() => {})
      toast.success(!actif ? 'Anglais proposé au public' : 'Anglais retiré')
    } catch (e) { toast.error(friendlyError(e, 'Le réglage n\'a pas été enregistré.')) }
    finally { setBusy(false) }
  }

  return (
    <Card title={<span className={s.cardTitle}><Languages size={16}/>Langues proposées au public</span>}
      subtitle="Pour tout l'événement : borne et espace spectateur.">
      <div className={s.rows}>
        <label className={s.toggle}>
          <input type="checkbox" checked={actif} disabled={busy} onChange={basculer} />
          <span>
            <span className={s.toggleTitle}>Proposer l'anglais</span>
            <span className={s.hint}>Ajoute « English » sur l'accueil de la borne et dans le profil du spectateur. Le français reste la langue par défaut ; le ticket imprimé et les conditions d'utilisation restent en français.</span>
            {etat.anglaisLe && etat.anglaisPar && (
              <span className={s.hint}><b>{actif ? 'Activé' : 'Désactivé'} par {etat.anglaisPar} à {heure(etat.anglaisLe)}</b> · noté au journal d'audit</span>
            )}
          </span>
        </label>
        <p className={s.hint}>{actif
          ? 'Désactiver remet aussitôt en français les bornes et les téléphones déjà en anglais.'
          : 'Désactivé : personne ne voit de choix de langue, tout reste en français.'}</p>
      </div>
    </Card>
  )
}
