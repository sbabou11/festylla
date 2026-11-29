/**
 * pages/admin/Direct.jsx — page « En direct » (amélioration 4, maquette validée le 29/11/2026)
 *
 * Quatre chiffres (ventes de la dernière heure, commandes en attente, bracelets qui paient,
 * ruptures prévues), ventes par stand, affluence par quart d'heure, ruptures prévues.
 * Mode « Grand écran » pour la régie : masque le menu et grossit les chiffres.
 * Mêmes droits que les Statistiques (super admin, admin, consultation). Chiffres indicatifs :
 * hors consignes de gobelets et consommations bénévoles ; la clôture de caisse fait foi.
 * Aucune lecture en plus : opérations, réservations et menu viennent du store, déjà suivis en direct.
 */
import React, { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { createPortal } from 'react-dom'
import { Maximize2, Minimize2, TrendingUp, TrendingDown, Minus, Info, Clock } from 'lucide-react'
import useAppStore from '../../store/useAppStore'
import useEventStore from '../../store/useEventStore'
import useAuthStore from '../../store/useAuthStore'
import { watchCarte } from '../../menu/carte'
import { fmt } from '../../utils/helpers'
import { stockForecast } from '../../utils/analyticsData'
import { ventesParStand, affluence, ventesEntre, attenteParStand } from '../../utils/directData'
import { Card, Badge } from '../../ui'
import useAttente from '../../hooks/useAttente'
import { LIBELLE_NIVEAU, hm as hmParis } from '../../utils/attente'
import s from './direct/Direct.module.css'

const HOUR = 3600 * 1000
const hm = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Pastille « En direct · il y a N s » (depuis le dernier changement des données) */
export function PastilleDirect({ depuis, now, titre = false }) {
  const sec = Math.max(0, Math.round((now - depuis) / 1000))
  const txt = sec < 60 ? `il y a ${sec} s` : `il y a ${Math.round(sec / 60)} min`
  // Dans l'appli, la barre du haut dit déjà « En direct » : on ne répète le mot qu'en grand écran et sur l'Accueil
  return <span className={s.pastille}><i aria-hidden="true" />{titre ? `En direct · ${txt}` : `Mis à jour ${txt}`}</span>
}

/** Horloge partagée (toutes les 5 s) et heure du dernier changement des données */
export function useDirect() {
  const { logs = [], reservations = [], menu = [] } = useAppStore()
  const [now, setNow] = useState(Date.now())
  const [depuis, setDepuis] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t) }, [])
  useEffect(() => { setDepuis(Date.now()); setNow(Date.now()) }, [logs, reservations])
  return { logs, reservations, menu, now, depuis }
}

/** Résumé pour le bloc de l'Accueil et les quatre chiffres */
export function resumeDirect({ logs, reservations, menu, stands = [], now }) {
  const heure = ventesEntre(logs, now - HOUR, now)
  const avant = ventesEntre(logs, now - 2 * HOUR, now - HOUR)
  const attente = reservations.filter(r => ['pending', 'processing'].includes(r?.status)).length
  const aff = affluence(logs, now)
  const enCours = aff.find(q => q.enCours)?.aujourdhui || 0
  const ruptures = stockForecast(logs, menu, now).filter(f => f.status === 'rupture' || f.status === 'avant-fermeture')
  const parStand = ventesParStand({ logs, menu, stands, reservations, now })
  const parNom = new Map(menu.map(m => [String(m.nom || '').trim().toLowerCase(), m]))
  const att = attenteParStand(reservations, parNom)
  const plusAttente = Object.entries(att).sort((a, b) => b[1] - a[1])[0]
  return {
    heure, avant, evolution: avant ? Math.round((heure - avant) / avant * 100) : null,
    attente, plusAttente: plusAttente && plusAttente[1] > 0 ? { nom: parStand.find(l => l.id === plusAttente[0])?.nom, n: plusAttente[1] } : null,
    bracelets: enCours, ruptures, parStand, aff,
    actif: parStand.find(l => l.heure > 0) || null,
    vide: heure === 0 && avant === 0 && !parStand.some(l => l.jour > 0),
  }
}

function Evolution({ v }) {
  if (v == null) return <span className={s.evoNeutre}>—</span>
  const Icon = v > 0 ? TrendingUp : v < 0 ? TrendingDown : Minus
  return <span className={clsx(s.evo, v > 0 ? s.evoHaut : v < 0 ? s.evoBas : s.evoNeutre)}><Icon size={14} aria-hidden="true" /> {v > 0 ? '+' : ''}{v} %</span>
}

// Amélioration 5 (29/11/2026) : médiane du dernier relevé, sinon niveau d'affluence
const TON_NIVEAU = { calme: 'brand', anime: 'coral', tres: 'danger' }
function AttenteStand({ a }) {
  if (a?.mediane != null) return <span className={s.attStand}><b className={s.teal}>≈ {a.mediane} min</b><small>mesuré à {hmParis(Date.parse(a.mesureA))}</small></span>
  if (a?.niveau) return <span className={s.attStand}><Badge tone={TON_NIVEAU[a.niveau]}>{LIBELLE_NIVEAU[a.niveau]}</Badge><small>pas de relevé récent</small></span>
  return <span className={clsx(s.attStand, s.tiret)}>—</span>
}

function Vide({ titre, children }) {
  return <div className={s.vide}><Clock size={26} aria-hidden="true" /><b>{titre}</b>{children && <span>{children}</span>}</div>
}

export default function Direct({ onNavigate }) {
  const { logs, reservations, menu, now, depuis } = useDirect()
  const { currentEventId } = useEventStore()
  const { canAccessPage } = useAuthStore()
  const [carte, setCarte] = useState({ rayons: [], stands: [] })
  useEffect(() => currentEventId ? watchCarte(currentEventId, setCarte, () => {}) : undefined, [currentEventId])
  const stands = carte?.stands || []
  const [filtre, setFiltre] = useState('tous')
  const [grand, setGrand] = useState(false)
  const attStand = useAttente(currentEventId)

  const r = useMemo(() => resumeDirect({ logs, reservations, menu, stands, now }), [logs, reservations, menu, stands, now])
  const lignes = filtre === 'tous' ? r.parStand : r.parStand.filter(l => l.id === filtre)
  const maxHeure = Math.max(1, ...r.parStand.map(l => l.heure))
  const maxAff = Math.max(1, ...r.aff.map(q => Math.max(q.aujourdhui || 0, q.hier)))
  const standDe = (id) => {
    const m = menu.find(x => x.id === id)
    const st = m?.standId ? stands.find(x => x.id === m.standId) : null
    return st ? (st.nom || `Stand ${st.numero}`) : null
  }

  // Grand écran : plein écran du navigateur quand c'est possible, Échap pour sortir
  const ouvrirGrand = () => {
    setGrand(true)
    try { document.documentElement.requestFullscreen?.().catch(() => {}) } catch { /* navigateur sans plein écran */ }
  }
  const fermerGrand = () => {
    setGrand(false)
    try { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}) } catch { /* rien */ }
  }
  useEffect(() => {
    if (!grand) return
    const onFs = () => { if (!document.fullscreenElement) setGrand(false) }
    const onKey = (e) => { if (e.key === 'Escape') setGrand(false) }
    document.addEventListener('fullscreenchange', onFs)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey) }
  }, [grand])

  const chiffres = [
    { label: 'Ventes, dernière heure', value: fmt(r.heure), tone: s.coral,
      sub: r.vide ? 'Aucune vente pour l\'instant' : r.evolution == null ? 'Rien l\'heure d\'avant' : `${r.evolution > 0 ? '+' : ''}${r.evolution} % sur l'heure d'avant` },
    { label: 'Commandes en attente', value: r.attente, tone: s.gold,
      sub: r.plusAttente ? `dont ${r.plusAttente.n} à ${r.plusAttente.nom}` : 'Aucune à préparer' },
    { label: 'Bracelets qui paient', value: r.bracelets, tone: s.teal, sub: 'ces 15 dernières minutes' },
    { label: 'Ruptures prévues', value: r.vide ? '—' : r.ruptures.length, tone: s.red, sub: 'avant la fermeture' },
  ]

  const contenu = (
    <div className={clsx(s.page, grand && s.grand)}>
      <header className={s.tete}>
        {grand && <b className={s.titreGrand}>En direct</b>}
        <PastilleDirect depuis={depuis} now={now} titre={grand} />
        <span className={s.flex} />
        {!grand && (
          <select className={s.select} value={filtre} onChange={e => setFiltre(e.target.value)} aria-label="Stand affiché">
            <option value="tous">Tous les stands</option>
            {r.parStand.map(l => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
        )}
        <button type="button" className={s.btnGrand} onClick={grand ? fermerGrand : ouvrirGrand}>
          {grand ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          {grand ? 'Quitter le grand écran' : 'Grand écran'}
        </button>
      </header>

      <div className={s.chiffres}>
        {chiffres.map(c => (
          <div key={c.label} className={s.chiffre}>
            <span className={s.lab}>{c.label}</span>
            <b className={clsx(s.num, c.tone)}>{c.value}</b>
            <span className={s.sub}>{c.sub}</span>
          </div>
        ))}
      </div>

      <div className={s.deux}>
        <Card title="Ventes par stand" subtitle="Dernière heure · évolution · commandes · attente au stand">
          {r.vide && !r.attente ? <Vide titre="Aucune vente aujourd'hui">Les stands apparaîtront dès la première vente.</Vide> : (
            <div className={s.stands}>
              {lignes.map(l => (
                <div key={l.id} className={s.stand}>
                  <b className={s.standNom}>{l.nom}</b>
                  <span className={s.barre}><i style={{ width: `${(l.heure / maxHeure) * 100}%` }} /></span>
                  <b className={s.montant}>{fmt(l.heure)}</b>
                  <Evolution v={l.evolution} />
                  <span className={s.attente}>{l.attente > 0 ? <Badge tone={l.attente >= 5 ? 'coral' : 'warning'}>{l.attente} en attente</Badge> : <span className={s.tiret}>—</span>}</span>
                  <AttenteStand a={attStand[l.id]} />
                </div>
              ))}
              {!lignes.length && <Vide titre="Aucun stand">Ajoutez des stands dans Carte &amp; menu.</Vide>}
              <p className={s.note}>Attente : médiane mesurée par un bénévole (au moins 5 tickets, affichée une heure). Sinon, niveau d'affluence d'après les tickets des 15 dernières minutes.</p>
            </div>
          )}
        </Card>

        <Card title="Affluence">
          {r.aff.every(q => !q.aujourdhui && !q.hier) ? <Vide titre="Pas encore d'affluence">Les barres se remplissent à chaque quart d'heure.</Vide> : (
            <>
              <div className={s.legende}>
                <span><i className={s.lAuj} /> Aujourd'hui</span>
                <span><i className={s.lHier} /> Hier, même heure</span>
              </div>
              <div className={s.aff} role="img" aria-label={`${r.bracelets} bracelets ont payé ce quart d'heure`}>
                {r.aff.map(q => (
                  <span key={q.debut} className={s.col} title={`${hm(q.debut)} : ${q.aujourdhui ?? '—'} aujourd'hui, ${q.hier} hier`}>
                    <i className={s.hier} style={{ height: `${(q.hier / maxAff) * 100}%` }} />
                    {q.aujourdhui != null && <i className={clsx(s.auj, q.enCours && s.encours)} style={{ height: `${(q.aujourdhui / maxAff) * 100}%` }} />}
                  </span>
                ))}
              </div>
              <div className={s.heures}>
                {r.aff.map(q => <span key={q.debut}>{new Date(q.debut).getMinutes() === 0 ? `${new Date(q.debut).getHours()}h` : ''}</span>)}
              </div>
              <p className={s.note}>Nombre de bracelets différents qui ont payé dans chaque quart d'heure. Le quart d'heure en cours est en orange.</p>
            </>
          )}
        </Card>
      </div>

      <Card title="Ruptures prévues"
        actions={!grand && canAccessPage?.('analytics') && onNavigate && (
          <button type="button" className={s.lien} onClick={() => onNavigate('analytics')}>Voir toutes les prévisions →</button>
        )}>
        {r.vide ? <Vide titre="Rien à prévoir">La prévision démarre après quelques ventes.</Vide>
          : !r.ruptures.length ? <p className={s.rien}>Aucune rupture prévue avant la fermeture.</p> : (
            <div className={s.ruptures}>
              {r.ruptures.slice(0, grand ? 6 : 8).map(f => (
                <div key={f.id || f.nom} className={s.rupture}>
                  <div className={s.flex}>
                    <b>{f.nom}</b>
                    <span className={s.sub}>{[standDe(f.id), f.stock > 0 ? `reste ${f.stock}` : null].filter(Boolean).join(' · ')}</span>
                  </div>
                  <Badge tone={f.status === 'rupture' ? 'danger' : 'warning'}>
                    {f.status === 'rupture' ? 'Rupture' : `Vide vers ${hm(f.ruptureAt)}`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
      </Card>

      <p className={s.mention}><Info size={14} aria-hidden="true" /> Chiffres indicatifs, hors consignes de gobelets et consommations bénévoles. La clôture de caisse fait foi.</p>
    </div>
  )

  // Grand écran rendu à la racine du document : rien de l'appli (menu, barre du haut) ne passe par-dessus
  return grand ? createPortal(<div className={s.calque} role="dialog" aria-modal="true" aria-label="En direct, grand écran">{contenu}</div>, document.body) : contenu
}

/** Bloc « En direct » de l'Accueil : résumé et bouton vers la page */
export function DirectBlock({ go }) {
  const { logs, reservations, menu, now, depuis } = useDirect()
  const { currentEventId } = useEventStore()
  const [carte, setCarte] = useState({ rayons: [], stands: [] })
  useEffect(() => currentEventId ? watchCarte(currentEventId, setCarte, () => {}) : undefined, [currentEventId])
  const stands = carte?.stands || []
  const r = useMemo(() => resumeDirect({ logs, reservations, menu, stands, now }), [logs, reservations, menu, stands, now])
  return (
    <Card title="En direct" actions={<PastilleDirect depuis={depuis} now={now} titre />}>
      {r.vide && !r.attente ? <Vide titre="Aucune vente pour l'instant" /> : (
        <dl className={s.resume}>
          <div><dt>Ventes, dernière heure</dt><dd className={s.coral}>{fmt(r.heure)}</dd></div>
          <div><dt>Stand le plus actif</dt><dd>{r.actif?.nom || '—'}</dd></div>
          <div><dt>Commandes en attente</dt><dd>{r.attente}</dd></div>
          <div><dt>Ruptures prévues</dt><dd className={r.ruptures.length ? s.red : undefined}>{r.ruptures.length}</dd></div>
        </dl>
      )}
      {go && <button type="button" className={s.ouvrir} onClick={() => go('direct')}>Ouvrir En direct</button>}
    </Card>
  )
}
