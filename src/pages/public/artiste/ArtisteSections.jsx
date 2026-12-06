/**
 * pages/public/artiste/ArtisteSections.jsx — contenu des onglets de l'espace artiste
 * Droits, Consos, Réserver, Mes résas, Programme. Composants d'affichage seulement :
 * toutes les écritures restent dans EspaceArtiste.jsx et arrivent ici en callbacks.
 */
import React, { useState } from 'react'
import clsx from 'clsx'
import { Gift, History, ShoppingCart, Bookmark, CalendarDays, Plus, Minus, AlertCircle, X, ChevronRight, CreditCard, Eye, EyeOff } from 'lucide-react'
import { Badge, Button, Empty } from '../../../ui'
import DetailSheet from '../../../components/DetailSheet'
import { TYPES, consoOf, fmtHour, fmtDate, fmtDateShort } from './artisteUtils'
import s from './EspaceArtiste.module.css'

// Cartes cliquables (23/11/2026, maquette validée) : la ligne entière est un bouton qui ouvre une
// DetailSheet en lecture seule. On garde les classes de la carte, on retire seulement l'aspect bouton.
const BTN = { width: '100%', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }
// Couleur de la pastille de la fenêtre de détail, d'après le ton (jetons de l'appli, clair et sombre)
const TON_COULEUR = { brand: 'var(--brand)', gold: 'var(--gold-dark)', coral: 'var(--coral-dark)' }

function Section({ title, hint, children }) {
  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <h2>{title}</h2>
      </div>
      {hint && <p className={s.muted}>{hint}</p>}
      {children}
    </section>
  )
}

/* ── Mes droits ─────────────────────────────────────────── */
export function DroitsTab({ av, used, pending }) {
  const none = av.drinks === 0 && av.meals === 0 && av.eaux === 0
  const [ouvert, setOuvert] = useState(null)   // { type, label, total, used, pending }
  const o = ouvert
  const reste = o ? Math.max(0, o.total - (o.used || 0) - (o.pending || 0)) : 0
  return (
    <Section title="Vos avantages aujourd'hui">
      {none ? (
        <Empty icon={Gift} title="Aucun avantage prévu">Vos boissons, repas et eau apparaîtront ici si l'organisation en ajoute à votre créneau.</Empty>
      ) : (
        <div className={s.droits}>
          <DroitBar type="drink" label="Boissons" total={av.drinks || 0} used={used.drink} pending={pending.drink} onOpen={setOuvert}/>
          <DroitBar type="meal"  label="Repas"    total={av.meals  || 0} used={used.meal}  pending={pending.meal}  onOpen={setOuvert}/>
          <DroitBar type="eau"   label="Eau"      total={av.eaux   || 0} used={used.eau}   pending={pending.eau}   onOpen={setOuvert}/>
        </div>
      )}
      <DetailSheet open={!!o} onClose={() => setOuvert(null)}
        title={o ? o.label : ''} icon={o ? consoOf(o.type).icon : null} color={o ? TON_COULEUR[consoOf(o.type).tone] : undefined}
        status={o ? (reste === 0 ? { label: 'Tout utilisé', tone: 'danger' } : o.pending > 0 ? { label: `${o.pending} en attente`, tone: 'warning' } : null) : null}
        value={o ? `${reste} sur ${o.total}` : ''} sub="restant aujourd'hui"
        sections={o ? [{ label: "Aujourd'hui", rows: [
          ['Offerts', String(o.total)],
          ['Déjà servis', String(o.used || 0)],
          ['Réservés, pas encore servis', o.pending ? String(o.pending) : ''],
          ['Restants', String(reste)],
        ] }] : []} />
    </Section>
  )
}

function DroitBar({ type, label, total, used, pending = 0, onOpen }) {
  const c = consoOf(type)
  const Icon = c.icon
  const remain = Math.max(0, total - used - pending)
  const usedPct = total > 0 ? Math.min(100, (used / total) * 100) : 0
  const pendingPct = total > 0 ? Math.min(100 - usedPct, (pending / total) * 100) : 0
  const allConsumed = total > 0 && remain === 0

  if (total === 0) {
    return (
      <div className={clsx(s.droit, s.droitOff)}>
        <span className={s.droitLabel}><span className={clsx(s.typeIcon, s[c.tone])}><Icon size={16} aria-hidden="true"/></span>{label}</span>
        <span className={s.droitNone}>Non offert</span>
      </div>
    )
  }

  return (
    <button type="button" className={s.droit} style={{ ...BTN, padding: 0, border: 0, background: 'none' }} aria-haspopup="dialog"
      onClick={() => onOpen?.({ type, label, total, used: used || 0, pending })}
      aria-label={`${label} : ${remain} restant${remain > 1 ? 's' : ''} sur ${total}. Voir le détail`}>
      <span className={s.droitRow}>
        <span className={s.droitLabel}><span className={clsx(s.typeIcon, s[c.tone])}><Icon size={16} aria-hidden="true"/></span>{label}</span>
        <span className={clsx(s.droitCount, allConsumed && s.droitDone)}>
          <b>{remain}</b>/{total}
        </span>
      </span>
      <span className={s.bar} style={{ display: 'flex' }} aria-hidden="true">
        <span className={s.barUsed} style={{ width: usedPct + '%' }}/>
        <span className={s.barPending} style={{ width: pendingPct + '%' }}/>
      </span>
      {(pending > 0 || allConsumed) && (
        <span className={s.droitMeta} style={{ display: 'flex' }}>
          {pending > 0 && <Badge tone="warning">{pending} en attente</Badge>}
          {allConsumed && <Badge tone="danger">Tout utilisé</Badge>}
        </span>
      )}
    </button>
  )
}

/* ── Consommations ──────────────────────────────────────── */
export function ConsosTab({ consumptions }) {
  const [ouverte, setOuverte] = useState(null)
  const o = ouverte
  return (
    <Section title="Historique de vos consommations">
      {consumptions.length === 0 ? (
        <Empty icon={History} title="Aucune consommation pour l'instant">Vos boissons et repas servis apparaîtront ici.</Empty>
      ) : (
        <ul className={clsx(s.list, 'yc-stagger')}>
          {consumptions.map(c => {
            const t = consoOf(c.type)
            const Icon = t.icon
            return (
              <li key={c.id}>
                <button type="button" className={s.row} style={BTN} onClick={() => setOuverte(c)} aria-haspopup="dialog"
                  aria-label={`${c.articleNom || t.label}, servi à ${fmtHour(c.servedAt)}. Voir le détail`}>
                  <span className={clsx(s.typeIcon, s.typeIconLg, s[t.tone])}><Icon size={18} aria-hidden="true"/></span>
                  <span className={s.rowText}>
                    <b>{c.articleNom || '—'}</b>
                    <span>{fmtHour(c.servedAt)} {c.servedBy?.name && '· par ' + c.servedBy.name}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--muted)', flexShrink: 0 }}/>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <DetailSheet open={!!o} onClose={() => setOuverte(null)}
        title={o ? (o.articleNom || consoOf(o.type).label) : ''} icon={o ? consoOf(o.type).icon : null}
        color={o ? TON_COULEUR[consoOf(o.type).tone] : undefined}
        status={o ? { label: 'Servi', tone: 'success' } : null}
        value={o ? fmtHour(o.servedAt) : ''} sub={o && o.servedAt ? fmtDate(o.servedAt) : ''}
        sections={o ? [{ label: 'Détail', rows: [
          ['Avantage', consoOf(o.type).label],
          ['Article', o.articleNom],
          ['Servi par', o.servedBy?.name],
        ] }] : []} />
    </Section>
  )
}

/* ── Réserver ───────────────────────────────────────────── */
export function ReserverTab({ av, eligibleArticles, cart, remain, cartTotal, onAdd, onRemove, onReserve, resaErr, onSeeResas }) {
  const noRights = av.drinks + av.meals + av.eaux === 0
  return (
    <Section title="Réserver vos avantages"
      hint="Préparez votre commande à l'avance : les caissiers sont prévenus et vous servent dès votre arrivée.">
      {resaErr && (
        <div className={s.error} role="alert"><AlertCircle size={16} aria-hidden="true"/><span>{resaErr}</span></div>
      )}

      {eligibleArticles.length === 0 ? (
        <Empty icon={ShoppingCart} title={noRights ? 'Aucun avantage à réserver' : 'Tout est réservé'}
          action={noRights ? null : <Button size="sm" variant="secondary" icon={Bookmark} onClick={onSeeResas}>Voir mes réservations</Button>}>
          {noRights
            ? 'Les articles à réserver apparaîtront ici si votre créneau comprend des avantages.'
            : 'Tous vos avantages ont été utilisés ou réservés.'}
        </Empty>
      ) : (
        <>
          <div className={s.articles}>
            {eligibleArticles.map(a => {
              const key = a.id + '-' + a._type
              const qty = cart[key] || 0
              const t = consoOf(a._type)
              const Icon = t.icon
              return (
                <div key={key} className={clsx(s.article, qty > 0 && s.articleOn)}>
                  <span className={clsx(s.typeIcon, s.typeIconLg, s[t.tone])}><Icon size={18} aria-hidden="true"/></span>
                  <b className={s.articleName}>{a.nom}</b>
                  <div className={s.stepper}>
                    <button type="button" className={s.stepBtn} onClick={() => onRemove(a)} disabled={qty === 0}
                      aria-label={`Retirer ${a.nom}`}>
                      <Minus size={16}/>
                    </button>
                    <span className={s.qty} aria-live="polite">{qty}</span>
                    <button type="button" className={clsx(s.stepBtn, s.stepAdd)} onClick={() => onAdd(a)}
                      disabled={qty >= (remain[a._type] || 0)} aria-label={`Ajouter ${a.nom}`}>
                      <Plus size={16}/>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          {cartTotal > 0 && (
            <Button block size="lg" icon={ShoppingCart} onClick={onReserve}>
              Réserver {cartTotal} article{cartTotal > 1 ? 's' : ''}
            </Button>
          )}
        </>
      )}
    </Section>
  )
}

/* ── Mes réservations ───────────────────────────────────── */
const STATUT = {
  pending: { label: 'En attente', tone: 'warning' },
  servie:  { label: 'Servie',     tone: 'success' },
  annule:  { label: 'Annulée',    tone: 'danger'  },
}

export function ResasTab({ reservations, onCancel, onReserve }) {
  const [ouverte, setOuverte] = useState(null)
  const o = ouverte
  return (
    <Section title="Mes réservations">
      {reservations.length === 0 ? (
        <Empty icon={Bookmark} title="Aucune réservation pour l'instant"
          action={<Button size="sm" icon={ShoppingCart} onClick={onReserve}>Réserver mes avantages</Button>}>
          Vos réservations apparaîtront ici.
        </Empty>
      ) : (
        <ul className={clsx(s.list, 'yc-stagger')}>
          {reservations.map(r => {
            const st = STATUT[r.statut] || STATUT.annule
            return (
              <li key={r.id} className={s.resa}>
                <div className={s.resaHead}>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {r.statut === 'pending' && (
                    <Button variant="ghost" size="sm" icon={X} onClick={() => onCancel(r.id)}>Annuler</Button>
                  )}
                </div>
                {/* Articles et suivi : toucher ouvre le détail ; « Annuler » reste dans l'en-tête (23/11/2026) */}
                <button type="button" onClick={() => setOuverte(r)} aria-haspopup="dialog"
                  aria-label={`Réservation ${st.label} : ${(r.items || []).map(i => i.nom).join(', ')}. Voir le détail`}
                  style={{ ...BTN, display: 'grid', gap: 6, padding: 0, border: 0, background: 'none', borderRadius: 8 }}>
                  <span className={s.items} style={{ display: 'flex' }}>
                    {(r.items || []).map((i, idx) => {
                      const t = consoOf(i.type)
                      const Icon = t.icon
                      return (
                        <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span className={clsx(s.typeIcon, s[t.tone])}><Icon size={14} aria-hidden="true"/></span>{i.nom}</span>
                      )
                    })}
                  </span>
                  <span className={s.resaMeta}>
                    {r.servedAt ? 'Servie à ' + fmtHour(r.servedAt) : r.createdAt ? 'Demandée à ' + fmtHour(r.createdAt) : ''}
                    {r.servedBy?.name && ' · par ' + r.servedBy.name}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <DetailSheet open={!!o} onClose={() => setOuverte(null)}
        title="Ma réservation" icon={Bookmark} color="var(--brand)"
        status={o ? (STATUT[o.statut] || STATUT.annule) : null}
        sections={o ? [
          { label: 'Articles', rows: (o.items || []).map(i => [consoOf(i.type).label, i.nom]) },
          { label: 'Suivi', rows: [
            ['Demandée', o.createdAt ? `${fmtDateShort(o.createdAt)} à ${fmtHour(o.createdAt)}` : ''],
            ['Servie', o.servedAt ? `${fmtDateShort(o.servedAt)} à ${fmtHour(o.servedAt)}` : ''],
            ['Servie par', o.servedBy?.name],
          ] },
        ] : []}
        actions={o?.statut === 'pending' && (
          <Button variant="secondary" block icon={X} onClick={() => { const id = o.id; setOuverte(null); onCancel(id) }}>Annuler la réservation</Button>
        )} />
    </Section>
  )
}

/* ── Programme ──────────────────────────────────────────── */
export function ProgrammeTab({ planning, creneauId, artisteNom = null }) {
  const [ouvert, setOuvert] = useState(null)
  const o = ouvert
  const oType = o ? (TYPES[o.type] || TYPES.autre) : null
  const oMoi = o ? (o.id === creneauId || (!!artisteNom && o.artiste === artisteNom)) : false
  return (
    <Section title="Programme du festival">
      {planning.length === 0 ? (
        <Empty icon={CalendarDays} title="Programme à venir">Les créneaux apparaîtront ici dès leur publication.</Empty>
      ) : (
        <ul className={clsx(s.list, 'yc-stagger')}>
          {[...planning].sort((a, b) => {
            const ta = a.debut?.toMillis ? a.debut.toMillis() : new Date(a.debut || 0).getTime()
            const tb = b.debut?.toMillis ? b.debut.toMillis() : new Date(b.debut || 0).getTime()
            return ta - tb
          }).map(p => {
            const pt = TYPES[p.type] || TYPES.autre
            const Icon = pt.icon
            const isMe = p.id === creneauId || (!!artisteNom && p.artiste === artisteNom)
            const isAnnulePrg = p.statut === 'annule'
            return (
              <li key={p.id}>
                <button type="button" className={clsx(s.row, isMe && s.rowMe, isAnnulePrg && s.rowOff)} style={BTN}
                  onClick={() => setOuvert(p)} aria-haspopup="dialog"
                  aria-label={`${p.artiste}${isMe ? ' (vous)' : ''}${isAnnulePrg ? ', annulé' : ''}, ${fmtDateShort(p.debut)} ${fmtHour(p.debut)}. Voir le détail`}>
                  <span className={clsx(s.typeIcon, s.typeIconLg, s[pt.tone])}><Icon size={18} aria-hidden="true"/></span>
                  <span className={s.rowText}>
                    <span className={s.rowTitle}>
                      <b>{p.artiste}</b>
                      {isMe && <Badge tone="brand">Vous</Badge>}
                      {isAnnulePrg && <Badge tone="danger">Annulé</Badge>}
                    </span>
                    <span>{fmtDateShort(p.debut)} · {fmtHour(p.debut)} → {fmtHour(p.fin)}{p.scene && ' · ' + p.scene}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" style={{ color: 'var(--muted)', flexShrink: 0 }}/>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <DetailSheet open={!!o} onClose={() => setOuvert(null)}
        title={o ? o.artiste || 'Créneau' : ''} icon={oType?.icon} color={oType ? TON_COULEUR[oType.tone] : undefined}
        status={o ? (o.statut === 'annule' ? { label: 'Annulé', tone: 'danger' } : oMoi ? { label: 'Votre créneau', tone: 'brand' } : null) : null}
        value={o ? `${fmtHour(o.debut)} → ${fmtHour(o.fin)}` : ''}
        sub={o ? fmtDate(o.debut) : ''}
        sections={o ? [{ label: 'Détail', rows: [
          ['Type', oType?.label],
          ['Scène', o.scene],
        ] }] : []} />
    </Section>
  )
}

/* ── Mon solde (25/11/2026, solde des artistes) ─────────── */
const fmtEur = (c) => ((Number(c) || 0) / 100).toFixed(2).replace('.', ',') + ' €'
const libelleMvt = (t) => t.type === 'credit'
  ? (t.moyen === 'en-ligne' ? 'Recharge en ligne · carte' : `Recharge billetterie · ${t.moyen === 'cb' ? 'carte' : 'espèces'}`)
  : (t.label || 'Achat').replace(/^Commande #\d+ (\(code \d+\) )?— /, '')
const signeMvt = (t) => (t.type === 'credit' ? '+ ' : '− ')

// L'œil (06/12/2026, maquette validée) : « ••• € », lu « solde caché »
const MASQUE = <span aria-label="Solde caché">••• €</span>

/** Carte « Mon solde » de l'onglet Droits : solde, recharge en ligne, commande de toute la carte.
 *  vue = useSoldeCache() (l'œil, même choix que les espaces spectateur et bénévole sur ce téléphone) */
export function SoldeArtiste({ pm, vue, onRecharger, onCommander, children }) {
  const cache = !!vue?.cache
  if (pm.erreur) return <section className={s.card}><h2 className={s.overline}>Mon solde</h2><p className={s.muted}>{pm.erreur}</p></section>
  if (!pm.compte) return null
  const derniers = pm.mouvements.filter(t => t.type === 'credit' || t.type === 'debit').slice(0, 3)
  return (
    <section className={s.card} aria-label="Mon solde">
      <div className={s.soldeLab}>
        <h2 className={s.overline}>Mon solde</h2>
        {vue && (
          <button type="button" className={clsx(s.headBtn, s.oeil)} onClick={vue.basculer}
            aria-label={cache ? 'Afficher le solde' : 'Cacher le solde'} aria-pressed={cache}>
            {cache ? <EyeOff size={18} aria-hidden="true"/> : <Eye size={18} aria-hidden="true"/>}
          </button>
        )}
      </div>
      <b style={{ font: '800 36px var(--font-display)', lineHeight: 1.1 }}>
        {cache ? <span aria-label="Solde caché"><span aria-hidden="true">•••</span><small aria-hidden="true" style={{ fontSize: '.6em' }}> €</small></span> : fmtEur(pm.compte.solde)}
      </b>
      <p className={s.muted}>À dépenser sur toute la carte, en plus de vos avantages. Remboursable 2 mois, ou à donner à l'ONG Ylla.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <Button icon={CreditCard} onClick={onRecharger}>Recharger</Button>
        <Button variant="secondary" icon={ShoppingCart} onClick={onCommander}>Commander</Button>
      </div>
      <p className={s.muted} style={{ textAlign: 'center' }}>Ou à la billetterie, en espèces ou par carte : montrez votre QR ci-dessus.</p>
      {children}
      {derniers.length > 0 && (
        <div>
          {derniers.map((t, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', borderTop: i ? '1px solid var(--border)' : 0, fontSize: 'var(--fs-14)' }}>
              <span>{libelleMvt(t)}</span><b>{cache ? MASQUE : `${signeMvt(t)}${fmtEur(t.montant)}`}</b>
            </div>
          ))}
        </div>
      )}
      <span className={s.muted} style={{ textAlign: 'center', fontSize: 'var(--fs-12)' }}>N° de porte-monnaie : {pm.compte.id}</span>
    </section>
  )
}

/** Onglet Consos : mouvements du solde (recharges, achats), à part des consommations offertes */
export function MouvementsSolde({ pm, cache = false }) {
  const liste = (pm.mouvements || []).filter(t => t.type === 'credit' || t.type === 'debit')
  if (!pm.compte || liste.length === 0) return null
  return (
    <Section title="Mon solde" hint="Offert et payé sont comptés à part, ici et dans les rapports de l'organisation.">
      <div>
        {liste.map((t, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', borderTop: i ? '1px solid var(--border)' : 0, fontSize: 'var(--fs-14)' }}>
            <span>{libelleMvt(t)}<br/><span className={s.muted} style={{ fontSize: 'var(--fs-12)' }}>{t.date || ''} {t.heure ? t.heure.slice(0, 5) : ''}</span></span>
            <b>{cache ? MASQUE : `${signeMvt(t)}${fmtEur(t.montant)}`}</b>
          </div>
        ))}
      </div>
    </Section>
  )
}
