/**
 * pages/public/benevole/ReleveAttente.jsx — « Relevé d'attente » de l'onglet Suivi (amélioration 5,
 * maquette validée le 29/11/2026)
 *
 * Le bénévole se place au comptoir d'un stand 15 à 30 minutes et touche le numéro de chaque ticket
 * au moment où la commande est remise. Temps d'un ticket = remise − impression (heures du serveur).
 * À partir de 5 tickets, la médiane est publiée pour ce stand et affichée une heure (téléphone,
 * borne, « En direct »), puis le stand repasse au niveau d'affluence. Aucun nom n'est enregistré.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Check, Undo2, CircleDot } from 'lucide-react'
import useEventStore from '../../../store/useEventStore'
import { watchCarte } from '../../../menu/carte'
import { watchTicketsRecents, marquerRemis, publierReleve, watchReleves } from '../../../firebase/attente'
import { ticketsReleve, resumeReleve, MIN_TICKETS, DUREE_AFFICHAGE, enMs, hm } from '../../../utils/attente'
import { friendlyError } from '../../../utils/errors'
import { toast } from '../../../ui'
import s from './ReleveAttente.module.css'

// Marge pour l'écart d'heure entre le téléphone et le serveur
const MARGE = 2 * 60 * 1000
const cle = (ev) => `releve-attente:${ev}`
const lireEnCours = (ev) => { try { return JSON.parse(sessionStorage.getItem(cle(ev)) || 'null') } catch { return null } }
const garder = (ev, v) => { try { v ? sessionStorage.setItem(cle(ev), JSON.stringify(v)) : sessionStorage.removeItem(cle(ev)) } catch { /* navigation privée */ } }
const nomStand = (st) => st ? (st.nom || `Stand ${st.numero}`) : 'Stand'

export default function ReleveAttente({ onNavigate }) {
  const eventId = useEventStore(st => st.currentEventId)
  const [carte, setCarte] = useState({ stands: [] })
  useEffect(() => eventId ? watchCarte(eventId, setCarte, () => {}) : undefined, [eventId])
  const stands = useMemo(() => [...(carte?.stands || [])].sort((a, b) => (a.numero || 0) - (b.numero || 0)), [carte])
  const [releves, setReleves] = useState({})
  useEffect(() => watchReleves(eventId, setReleves), [eventId])

  // Relevé en cours gardé si la page se recharge
  const enCours = useRef(lireEnCours(eventId)).current
  const [etape, setEtape] = useState(enCours ? 'releve' : 'stand')
  const [standId, setStandId] = useState(enCours?.standId || '')
  const [debut, setDebut] = useState(enCours?.debut || 0)
  const [fin, setFin] = useState(null)
  useEffect(() => { if (!standId && stands.length) setStandId(stands[0].id) }, [stands, standId])

  const [commandes, setCommandes] = useState([])
  useEffect(() => etape === 'releve' ? watchTicketsRecents(eventId, setCommandes) : undefined, [etape, eventId])
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (etape !== 'releve') return
    const t = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(t)
  }, [etape])

  const { aRemettre, remis } = useMemo(() => ticketsReleve(commandes, standId, debut - MARGE, now), [commandes, standId, debut, now])
  const res = resumeReleve(remis)
  const stand = stands.find(x => x.id === standId)

  // Publié dès 5 tickets, mis à jour à chaque ticket ; retiré si une annulation repasse sous 5
  const publie = useRef(false)
  useEffect(() => {
    if (etape !== 'releve' || !standId) return
    if (res.mediane != null) { publie.current = true; publierReleve(eventId, standId, res).catch(() => {}) }
    else if (publie.current) { publie.current = false; publierReleve(eventId, standId, null).catch(() => {}) }
  }, [res.nb, res.mediane])   // eslint-disable-line react-hooks/exhaustive-deps

  const [occupe, setOccupe] = useState(null)
  const toucher = async (t, remettre) => {
    setOccupe(t.id)
    try { await marquerRemis(eventId, t.id, standId, remettre) }
    catch (e) { toast.error(friendlyError(e, 'Enregistrement impossible.')) }
    finally { setOccupe(null) }
  }

  const commencer = () => {
    if (!standId) return
    const d = Date.now()
    publie.current = false
    setDebut(d); setNow(d); setEtape('releve')
    garder(eventId, { standId, debut: d })
  }
  const terminer = () => {
    setFin({ stand: nomStand(stand), ...res, jusqua: Date.now() + DUREE_AFFICHAGE })
    garder(eventId, null)
    setEtape('fin')
  }

  if (etape === 'releve') {
    const minutes = Math.max(0, Math.floor((now - debut) / 60000))
    const manque = MIN_TICKETS - res.nb
    return (
      <div className={s.wrap}>
        <div className={s.tete}>
          <div className={s.flex}>
            <b className={s.nom}>{nomStand(stand)}</b>
            <span className={s.mu}><CircleDot size={12} className={s.rec} aria-hidden="true" /> Relevé en cours · {minutes} min</span>
          </div>
          <button type="button" className={`nv-press ${s.terminer}`} onClick={terminer}>Terminer</button>
        </div>
        <div className={s.deux}>
          <div className={`nv-glass ${s.compteur}`}><span className={s.lab}>Tickets remis</span><b className={s.chiffre}>{res.nb}</b></div>
          <div className={`nv-glass ${s.compteur}`}><span className={s.lab}>Attente médiane</span>
            <b className={`${s.chiffre} ${res.mediane != null ? s.teal : s.gris}`}>{res.mediane != null ? `≈ ${res.mediane} min` : res.nb ? '…' : '—'}</b></div>
        </div>
        {manque > 0 && <p className={s.mu}>Encore {manque} ticket{manque > 1 ? 's' : ''} avant d'afficher un temps.</p>}
        <p className={s.sec}>À remettre · touchez le numéro quand la commande est donnée</p>
        <div className={s.grille}>
          {aRemettre.map(t => (
            <button key={t.id} type="button" className={`nv-press ${s.ticket}`} disabled={occupe === t.id} onClick={() => toucher(t, true)}
              aria-label={`Ticket ${t.numero ?? ''} remis`}>
              <b>{t.numero ?? '—'}</b><span>imprimé {hm(t.imprimeA)}</span>
            </button>
          ))}
          {!aRemettre.length && <p className={`${s.mu} ${s.plein}`}>Aucun ticket en attente pour ce stand.</p>}
        </div>
        {remis.length > 0 && (
          <>
            <p className={s.sec}>Remis</p>
            <div className={s.remis}>
              {remis.map(t => (
                <button key={t.id} type="button" className={`nv-press ${s.puce}`} disabled={occupe === t.id} onClick={() => toucher(t, false)}
                  aria-label={`Annuler la remise du ticket ${t.numero ?? ''}`}>
                  <Check size={15} aria-hidden="true" /> {t.numero ?? '—'} <Undo2 size={14} aria-hidden="true" className={s.annul} />
                </button>
              ))}
            </div>
            <p className={s.petit}>Erreur ? Touchez un numéro remis pour l'annuler.</p>
          </>
        )}
      </div>
    )
  }

  if (etape === 'fin' && fin) {
    const ok = fin.mediane != null
    return (
      <div className={`${s.wrap} ${s.centre}`}>
        <span className={s.coche}><Check size={30} aria-hidden="true" /></span>
        <b className={s.titreFin}>{ok ? 'Relevé enregistré' : 'Relevé terminé'}</b>
        <div className={`nv-glass ${s.resume}`}>
          <div><span>Stand</span><b>{fin.stand}</b></div>
          <div><span>Tickets remis</span><b>{fin.nb}</b></div>
          <div><span>Attente médiane</span><b className={ok ? s.teal : ''}>{ok ? `≈ ${fin.mediane} min` : '—'}</b></div>
          {ok && <div><span>Affiché jusqu'à</span><b>{hm(fin.jusqua)}</b></div>}
        </div>
        <p className={s.mu}>{ok
          ? 'Le temps est affiché pendant une heure, puis le stand repasse au niveau d\'affluence.'
          : `Moins de ${MIN_TICKETS} tickets : aucun temps n'est affiché pour ce stand.`}</p>
        <button type="button" className="nv-btn nv-press" onClick={() => setEtape('stand')}>Relever un autre stand</button>
        <button type="button" className="nv-btn-sec nv-press" onClick={() => onNavigate?.('__menu')}>Retour au Suivi</button>
      </div>
    )
  }

  const derniers = Object.entries(releves)
    .map(([id, r]) => ({ id, ...r, ms: enMs(r?.mesureA) }))
    .filter(r => r.ms != null)
    .sort((a, b) => b.ms - a.ms).slice(0, 3)
  return (
    <div className={s.wrap}>
      <p className={s.mu}>Placez-vous au comptoir. À chaque commande remise, touchez le numéro du ticket. Restez 15 à 30 minutes.</p>
      <label className={s.champ}><span>Stand</span>
        <select value={standId} onChange={e => setStandId(e.target.value)} disabled={!stands.length}>
          {!stands.length && <option value="">Aucun stand sur la carte</option>}
          {stands.map(st => <option key={st.id} value={st.id}>N° {st.numero} · {nomStand(st)}</option>)}
        </select>
      </label>
      <button type="button" className="nv-btn nv-press" onClick={commencer} disabled={!standId}><Play size={18} aria-hidden="true" /> Commencer le relevé</button>
      {derniers.length > 0 && (
        <div className={`nv-glass ${s.derniers}`}>
          <b>Derniers relevés</b>
          {derniers.map(r => (
            <div key={r.id}><span>{nomStand(stands.find(x => x.id === r.id))} <span className={s.mu}>· {hm(r.ms)}</span></span>
              <b>≈ {r.mediane} min <span className={s.mu}>({r.nb} tickets)</span></b></div>
          ))}
        </div>
      )}
    </div>
  )
}
