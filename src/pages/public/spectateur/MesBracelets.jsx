/**
 * MesBracelets.jsx — « Mes bracelets » dans l'espace du spectateur
 * (plusieurs bracelets par compte, maquette v2 validée le 28/11/2026 ; remplace « Mon bracelet de secours »)
 *
 * Un seul solde, jusqu'à 6 bracelets (famille, petit groupe). Pour chacun : un prénom facultatif,
 * une case « mineur » (pas d'alcool à la borne), un plafond par jour, et son code à 4 chiffres.
 * Un bracelet « mineur » est sans code par défaut : son plafond est alors obligatoire (30 € par jour
 * au plus, 10 € par achat). Un bracelet perdu se bloque d'ici, sans toucher aux autres.
 * Tout est vérifié et gardé par le serveur (/api/qr, actions bracelet-*) ; le code n'est jamais
 * conservé sur le téléphone. Seule la billetterie décoche « mineur ».
 *
 * useBracelets() sert aussi à la carte de l'accueil (accès rapide).
 */
import React, { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, Lock, Watch, ChevronRight, Plus, ExternalLink } from 'lucide-react'
import QrScanner from '../../../components/QrScanner'
import { Badge, Button, CodeInput, toast } from '../../../ui'
import { apiFetch } from '../../../firebase/session'
import { lireBracelet, erreurCode, numeroAffiche } from '../../../utils/bracelet'
import { obtenirJeton, jetonMemorise, memoriserJeton, raisonSansAlertes } from '../../../utils/alertesTelephone'
import s from './BraceletSecours.module.css'
import { tr, LANGUE, locale } from '../../../i18n/spectateur'

export const MAX_BRACELETS = 6
export const PLAFOND_SANS_CODE_MAX = 30
export const ACHAT_SANS_CODE_MAX = 10
const CONDITIONS_BRACELETS = 'https://festylla.com/conditions-yllacash/#bracelets'

const DEMO = [
  { numero: 'K7Q3PX9M', statut: 'actif', prenom: 'Moi', mineur: false, avecCode: true, plafondJour: null, relieMs: 1 },
  { numero: 'R4TW8HNE', statut: 'actif', prenom: 'Léa', mineur: true, avecCode: false, plafondJour: 20, relieMs: 2 },
  { numero: 'M2XC7TQA', statut: 'actif', prenom: 'Tom', mineur: true, avecCode: true, plafondJour: 30, relieMs: 3 },
]

/** Appel au serveur ; en démonstration, une petite base en mémoire */
function useAppel(eventId, demo) {
  return useCallback(async (body) => {
    if (!demo) return apiFetch('/api/qr', { body: { ev: eventId, ...body } })
    const liste = useAppel.demo || (useAppel.demo = DEMO.map(b => ({ ...b })))
    const b = liste.find(x => x.numero === body.numero)
    if (body.action === 'bracelet-relier') {
      liste.push({ numero: lireBracelet(body.bracelet), statut: 'actif', prenom: body.prenom || '', mineur: !!body.mineur,
        avecCode: body.code !== null, plafondJour: body.plafondJour || null, relieMs: Date.now() })
    }
    if (body.action === 'bracelet-modifier' && b) Object.assign(b, { prenom: body.prenom ?? b.prenom, mineur: body.mineur ?? b.mineur, plafondJour: body.plafondJour ?? null })
    if (body.action === 'bracelet-code' && b) b.avecCode = body.code !== null
    if (body.action === 'bracelet-bloquer' && b) Object.assign(b, { statut: 'bloque', motif: 'perdu', bloqueMs: Date.now() })
    if (body.action === 'bracelet-alertes' && b) b.alertes = { achat: body.achat, plafond: body.plafond, refus: body.refus }
    if (body.action === 'bracelet-alertes-telephone') useAppel.telephones = body.retirer ? 0 : 1
    return { bracelets: liste.map(x => ({ alertes: { achat: true, plafond: true, refus: false }, ...x })), telephones: useAppel.telephones || 0 }
  }, [eventId, demo])
}

/** Bracelets du compte : undefined pendant le chargement, puis une liste (actifs d'abord) */
export function useBracelets(eventId, demo = false, compte = '') {
  const appel = useAppel(eventId, demo)
  const [bracelets, setBracelets] = useState(undefined)
  const [telephones, setTelephones] = useState(0)   // téléphones qui reçoivent les alertes (28/11/2026)
  const recharger = useCallback(() => appel({ action: 'bracelet-etat' })
    .then(r => { setBracelets(r.bracelets || (r.bracelet ? [r.bracelet] : [])); setTelephones(r.telephones || 0) })
    .catch(() => setBracelets(b => b || [])), [appel])
  // compte : rechargé quand l'espace s'ouvre ou change de compte
  useEffect(() => { if (compte) recharger(); else setBracelets(undefined) }, [recharger, compte])
  return { bracelets, setBracelets, appel, recharger, telephones, setTelephones, eventId, compte, demo }
}

export const nomBracelet = (b) => b?.prenom || `Bracelet ${numeroAffiche(b?.numero)}`
const euros = (n) => `${Number(n).toLocaleString(locale(), { maximumFractionDigits: 2 })} €`

/** « Sans code · 20 €/jour » */
export function resumeBracelet(b) {
  if (b.statut === 'bloque') return b.motif === 'essais' ? tr("Bloqué après 3 codes faux · ne paie plus") : tr("Bloqué · ne paie plus")
  return [b.avecCode ? tr("Avec code") : tr("Sans code"), b.plafondJour ? tr("{v}/jour", { v: euros(b.plafondJour) }) : ''].filter(Boolean).join(' · ')
}

/** Carte de l'accueil (accès rapide) : seulement si au moins un bracelet est relié */
export function CarteBraceletsAccueil({ bracelets, onOpen }) {
  const actifs = (bracelets || []).filter(b => b.statut === 'actif')
  if (!actifs.length) return null
  const enfants = actifs.filter(b => b.mineur).map(b => b.prenom).filter(Boolean)
  return (
    <button type="button" className={`nv-glass nv-press ${s.accueil}`} onClick={onOpen} aria-label={tr("Mes bracelets")}>
      <span className={s.ic} aria-hidden="true"><Watch size={20} /></span>
      <span className={s.txt}>
        <b>{tr("Mes bracelets")}</b>
        <span className="nv-mu">{tr(actifs.length > 1 ? '{n} reliés' : '{n} relié', { n: actifs.length })}{enfants.length ? ` · ${enfants.join(', ')}` : ''}</span>
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  )
}

const VIDE = { prenom: '', mineur: false, avecCode: true, plafond: '' }

/** solde : solde du compte déjà mis en forme (« 27,50 € ») */
export default function MesBracelets({ solde, etat }) {
  // etat : useBracelets() de la page, partagé avec la carte de l'accueil
  const { bracelets, setBracelets, appel, setTelephones, eventId, compte, demo } = etat
  // Alertes : ce téléphone est-il inscrit ? (jeton gardé sur le téléphone)
  const [jeton, setJeton] = useState(() => jetonMemorise(eventId, compte))
  const [alertePlusTard, setAlertePlusTard] = useState(false)
  // vue : liste | scan | infos | code1 | code2 | detail | modifier | bloquer
  const [vue, setVue] = useState('liste')
  const [numero, setNumero] = useState('')        // bracelet scanné (ajout) ou choisi (détail)
  const [form, setForm] = useState(VIDE)
  const [modeCode, setModeCode] = useState('relier')   // relier | changer
  const [code1, setCode1] = useState('')
  const [code2, setCode2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [tour, setTour] = useState(0)
  const [aBloquer, setABloquer] = useState('')   // numéro en attente de confirmation dans la liste

  const aller = (v) => { setVue(v); setCode1(''); setCode2(''); setErr(''); setTour(n => n + 1) }
  const choisi = (bracelets || []).find(b => b.numero === numero)
  const actifs = (bracelets || []).filter(b => b.statut === 'actif')

  const envoyer = async (body, ok, retour = 'liste') => {
    setBusy(true)
    try {
      const r = await appel(body)
      setBracelets(r.bracelets || [])
      if (typeof r.telephones === 'number') setTelephones(r.telephones)
      if (ok) toast.success(ok)
      aller(retour)
      return true
    } catch (e) {
      setErr(e.message || tr("Enregistrement impossible, réessayez."))
      return false
    } finally { setBusy(false) }
  }

  const plafondNombre = () => {
    const t = String(form.plafond).replace(',', '.').replace(/[^\d.]/g, '')
    return t ? Number(t) : null
  }
  /** Vérifie les réglages saisis avant d'aller plus loin (le serveur revérifie) */
  const erreurInfos = () => {
    const p = plafondNombre()
    if (form.plafond !== '' && (!p || p <= 0)) return tr("Plafond par jour : un montant en euros.")
    if (!form.avecCode && !form.mineur) return tr("Un bracelet sans code doit être celui d'un mineur.")
    if (!form.avecCode && !p) return tr("Sans code, le plafond par jour est obligatoire.")
    if (!form.avecCode && p > PLAFOND_SANS_CODE_MAX) return tr("Sans code, le plafond est de {PLAFOND_SANS_CODE_MAX} € par jour au plus.", { PLAFOND_SANS_CODE_MAX: PLAFOND_SANS_CODE_MAX })
    return ''
  }

  const scanne = (texte) => {
    const n = lireBracelet(texte)
    if (!n) { setErr(tr("Ce QR n'est pas celui d'un bracelet YllaCash. Scannez le QR imprimé sur le bracelet.")); return }
    if ((bracelets || []).some(b => b.numero === n && b.statut === 'actif')) { setErr(tr("Ce bracelet est déjà relié à votre compte.")); return }
    setNumero(n); setForm({ ...VIDE, prenom: actifs.length ? '' : 'Moi' }); aller('infos')
  }

  const validerInfos = () => {
    const e = erreurInfos()
    if (e) { setErr(e); return }
    if (form.avecCode) { setModeCode('relier'); aller('code1'); return }
    envoyer({ action: 'bracelet-relier', bracelet: numero, code: null, prenom: form.prenom, mineur: form.mineur, plafondJour: plafondNombre() },
      tr("Bracelet {v} relié, sans code", { v: form.prenom || numeroAffiche(numero) }))
  }

  const premierCode = (c) => {
    const e = erreurCode(c)
    if (e) { setErr(e); setCode1(''); setTour(n => n + 1); return }
    setErr(''); setCode1(c); setVue('code2')
  }
  const secondCode = (c) => {
    if (c !== code1) { aller('code1'); setErr(tr("Les deux codes ne correspondent pas. Recommencez.")); return }
    if (modeCode === 'relier') {
      envoyer({ action: 'bracelet-relier', bracelet: numero, code: c, prenom: form.prenom, mineur: form.mineur, plafondJour: plafondNombre() },
        tr("Bracelet relié, code enregistré"))
    } else {
      envoyer({ action: 'bracelet-code', numero, code: c }, choisi?.avecCode ? tr("Nouveau code enregistré") : tr("Code ajouté"), 'detail')
    }
  }

  // Autoriser les alertes sur ce téléphone (consentement explicite), ou les couper
  const autoriserAlertes = async () => {
    setBusy(true); setErr('')
    try {
      const j = demo ? 'demo-jeton' : await obtenirJeton()
      const r = await appel({ action: 'bracelet-alertes-telephone', token: j })
      memoriserJeton(eventId, compte, j); setJeton(j)
      if (typeof r.telephones === 'number') setTelephones(r.telephones)
      toast.success(tr("Alertes activées sur ce téléphone"))
    } catch (e) { setErr(e.message || tr("Impossible d'activer les alertes.")) }
    finally { setBusy(false) }
  }
  const couperAlertes = async () => {
    setBusy(true); setErr('')
    try {
      await appel({ action: 'bracelet-alertes-telephone', token: jeton, retirer: true })
      memoriserJeton(eventId, compte, ''); setJeton('')
      toast.success(tr("Alertes coupées sur ce téléphone"))
    } catch (e) { setErr(e.message || tr("Impossible de couper les alertes.")) }
    finally { setBusy(false) }
  }
  const reglerAlerte = (b, champ) => {
    const a = { ...(b.alertes || { achat: true, plafond: true, refus: false }) }
    a[champ] = !a[champ]
    envoyer({ action: 'bracelet-alertes', numero: b.numero, ...a }, null, 'detail')
  }

  if (bracelets === undefined) return null

  let corps
  if (vue === 'scan') {
    corps = (<>
      <b>{tr("Scannez le QR du bracelet")}</b>
      <QrScanner onScan={scanne} parse={lireBracelet} onIllisible={() => setErr(tr("Ce QR n'est pas celui d'un bracelet YllaCash. Scannez le QR imprimé sur le bracelet."))}
        placeholder={tr("Numéro du bracelet (ex : K7Q3 PX9M)")} hint={tr("Pointez la caméra vers le QR du bracelet")} simulate={['FYB-TESTQR26']} completerBillet={false} />
      <Button variant="secondary" block onClick={() => aller('liste')}>{tr("Annuler")}</Button>
    </>)
  } else if (vue === 'infos' || vue === 'modifier') {
    const ajout = vue === 'infos'
    const mineurVerrou = !ajout && choisi?.mineur
    corps = (<>
      <b>{ajout ? tr("Nouveau bracelet") : tr("Modifier {v}", { v: nomBracelet(choisi) })}</b>
      <p className="nv-mu">{tr("Bracelet n°")} {numeroAffiche(numero)}{ajout ? tr(" scanné") : ''}</p>
      <label className={s.lab} htmlFor="br-prenom">{tr("Prénom ou surnom (facultatif)")}</label>
      <input id="br-prenom" className={s.input} value={form.prenom} maxLength={30} autoComplete="off"
        onChange={e => setForm(f => ({ ...f, prenom: e.target.value }))} placeholder={tr("Ex : Léa")} />
      <div className={s.ligneSwitch}>
        <span className={s.txt}><b>{tr("Mineur")}</b><span className="nv-mu">{mineurVerrou ? tr("Se décoche seulement à la billetterie") : tr("Pas d'alcool avec ce bracelet")}</span></span>
        <button type="button" role="switch" aria-checked={form.mineur} className={s.switch} disabled={mineurVerrou || busy}
          aria-label={tr("Bracelet d'un mineur")}
          onClick={() => setForm(f => ({ ...f, mineur: !f.mineur, avecCode: !f.mineur ? false : true }))} />
      </div>
      {ajout && form.mineur && (
        <div className={s.ligneSwitch}>
          <span className={s.txt}><b>{tr("Définir un code")}</b><span className="nv-mu">{form.avecCode ? tr("4 chiffres demandés à la borne") : tr("Sans code : l'enfant paie en présentant le bracelet")}</span></span>
          <button type="button" role="switch" aria-checked={form.avecCode} className={s.switch} disabled={busy}
            aria-label={tr("Définir un code pour ce bracelet")} onClick={() => setForm(f => ({ ...f, avecCode: !f.avecCode }))} />
        </div>
      )}
      <label className={s.lab} htmlFor="br-plafond">{tr("Plafond par jour (")}{(ajout ? !form.avecCode : !choisi?.avecCode) ? tr("obligatoire sans code") : tr("facultatif")})</label>
      <input id="br-plafond" className={s.input} value={form.plafond} inputMode="decimal" autoComplete="off"
        onChange={e => setForm(f => ({ ...f, plafond: e.target.value }))} placeholder={tr("Ex : 20 €")} />
      {(ajout ? !form.avecCode : !choisi?.avecCode) && (
        <p className="nv-mu">{PLAFOND_SANS_CODE_MAX} {tr("€ par jour au plus,")} {ACHAT_SANS_CODE_MAX} {tr("€ au plus par achat. Perdu : bloquez-le ici en un geste.")}</p>
      )}
      {ajout && form.avecCode && <p className="nv-mu">{tr("Étape suivante : choisir son code à 4 chiffres, tapé deux fois.")}</p>}
      {ajout
        ? <Button block loading={busy} onClick={validerInfos}>{form.avecCode ? tr("Continuer") : tr("Relier le bracelet")}</Button>
        : <Button block loading={busy} onClick={() => {
            const sansCode = !choisi?.avecCode
            const p = plafondNombre()
            if (form.plafond !== '' && (!p || p <= 0)) { setErr(tr("Plafond par jour : un montant en euros.")); return }
            if (sansCode && !p) { setErr(tr("Sans code, le plafond par jour est obligatoire.")); return }
            if (sansCode && p > PLAFOND_SANS_CODE_MAX) { setErr(tr("Sans code, le plafond est de {PLAFOND_SANS_CODE_MAX} € par jour au plus.", { PLAFOND_SANS_CODE_MAX: PLAFOND_SANS_CODE_MAX })); return }
            envoyer({ action: 'bracelet-modifier', numero, prenom: form.prenom, mineur: form.mineur, plafondJour: p }, tr("Bracelet modifié"), 'detail')
          }}>{tr("Enregistrer")}</Button>}
      <Button variant="secondary" block disabled={busy} onClick={() => aller(ajout ? 'liste' : 'detail')}>{tr("Annuler")}</Button>
    </>)
  } else if (vue === 'code1' || vue === 'code2') {
    const premier = vue === 'code1'
    corps = (<>
      <b>{premier ? (modeCode === 'relier' ? tr("Choisissez son code") : choisi?.avecCode ? tr("Choisissez le nouveau code") : tr("Choisissez un code")) : tr("Tapez-le une 2ᵉ fois")}</b>
      <p className="nv-mu">{tr("Bracelet n°")} {numeroAffiche(numero)}{form.prenom || choisi?.prenom ? ` · ${form.prenom || choisi?.prenom}` : ''}</p>
      <p className="nv-mu">{tr("4 chiffres. Il sera demandé à la borne, seulement pour payer avec ce bracelet. Évitez 1234 ou une année de naissance.")}</p>
      <CodeInput key={`${vue}-${tour}`} length={4} numeric mask autoFocus disabled={busy} label={premier ? tr("Code à 4 chiffres") : tr("Confirmez le code")}
        value={premier ? code1 : code2} onChange={premier ? setCode1 : setCode2} onComplete={premier ? premierCode : secondCode}
        status={err ? 'error' : null} className={s.code} />
      <Button variant="secondary" block disabled={busy} onClick={() => aller(modeCode === 'relier' ? 'liste' : 'detail')}>{tr("Annuler")}</Button>
    </>)
  } else if (vue === 'bloquer' && choisi) {
    corps = (<>
      <b>{tr("Bloquer")} {nomBracelet(choisi)} ?</b>
      <p className="nv-mu">{tr("Bracelet n°")} {numeroAffiche(choisi.numero)}{tr(". Il ne permettra plus de payer, même avec le bon code. Les autres bracelets ne changent pas.")}</p>
      <Button variant="danger" block loading={busy} onClick={() => envoyer({ action: 'bracelet-bloquer', numero: choisi.numero }, tr("Bracelet bloqué"))}>{tr("Bloquer ce bracelet")}</Button>
      <Button variant="secondary" block disabled={busy} onClick={() => aller('detail')}>{tr("Annuler")}</Button>
    </>)
  } else if (vue === 'detail' && choisi) {
    const peutSansCode = choisi.mineur && choisi.plafondJour && choisi.plafondJour <= PLAFOND_SANS_CODE_MAX
    corps = (<>
      <b>{choisi.prenom ? tr("Bracelet de {prenom}", { prenom: choisi.prenom }) : tr("Bracelet n° {v}", { v: numeroAffiche(choisi.numero) })}</b>
      <p className="nv-mu">n° {numeroAffiche(choisi.numero)}{choisi.mineur ? tr(" · mineur") : ''} · {resumeBracelet(choisi).toLowerCase()}</p>
      {choisi.statut === 'actif' ? (<>
        <p className={s.ok}><ShieldCheck size={16} aria-hidden="true" /> {choisi.avecCode
          ? tr("Prêt : à la borne, présentez le bracelet puis tapez son code.{v}", { v: choisi.mineur ? tr(" L'alcool est refusé.") : '' })
          : tr("Prêt : à la borne, {v} présente son bracelet, sans code. L'alcool est refusé.", { v: choisi.prenom || tr('le porteur') })}</p>
        {/* Alertes au titulaire (maquette validée le 28/11/2026) */}
        <span className={s.lab}>{tr("Me prévenir")}</span>
        {jeton ? (<>
          {[
            ['achat', tr("À chaque achat"), tr("« {v} a payé 4,00 € · Crêpes »", { v: choisi.prenom || tr('Ce bracelet') })],
            ['plafond', tr("Plafond presque atteint"), tr("Quand il reste moins de 5 € aujourd'hui")],
            ['refus', tr("Achat refusé"), tr("Plafond dépassé, article interdit")],
          ].map(([champ, titre, aide]) => (
            <div key={champ} className={s.ligneSwitch}>
              <span className={s.txt}><b>{titre}</b><span className="nv-mu">{aide}</span></span>
              <button type="button" role="switch" aria-checked={!!(choisi.alertes || { achat: true, plafond: true })[champ]} className={s.switch} disabled={busy}
                aria-label={tr("Alerte : {titre}", { titre: titre })} onClick={() => reglerAlerte(choisi, champ)} />
            </div>
          ))}
          <p className={`nv-mu ${s.petit}`}>{tr("Les alertes ne concernent que les achats faits à la borne avec ce bracelet.")} <button type="button" className={s.lienBtn} disabled={busy} onClick={couperAlertes}>{tr("Couper les alertes sur ce téléphone")}</button></p>
        </>) : !alertePlusTard ? (
          <div className={s.ligneSwitch} style={{ display: 'grid', gap: 8 }}>
            <b>{tr("Recevoir les alertes sur ce téléphone ?")}</b>
            <span className="nv-mu">{tr("YllaCash vous prévient quand un de vos bracelets paie. Les alertes ne montrent que le prénom, le montant et l'article. Vous pouvez les couper ici à tout moment.")}</span>
            {raisonSansAlertes() && <span className="nv-mu">{raisonSansAlertes()}</span>}
            <Button block loading={busy} onClick={autoriserAlertes}>{tr("Autoriser les alertes")}</Button>
            <Button variant="secondary" block disabled={busy} onClick={() => setAlertePlusTard(true)}>{tr("Plus tard")}</Button>
          </div>
        ) : (
          <button type="button" className={s.lienBtn} onClick={() => setAlertePlusTard(false)}>{tr("Activer les alertes sur ce téléphone")}</button>
        )}
        <Button variant="secondary" block onClick={() => { setForm({ prenom: choisi.prenom || '', mineur: !!choisi.mineur, avecCode: choisi.avecCode, plafond: choisi.plafondJour ? String(choisi.plafondJour).replace('.', ',') : '' }); aller('modifier') }}>
          {tr("Modifier prénom, mineur, plafond")}
        </Button>
        <Button variant="secondary" block onClick={() => { setModeCode('changer'); aller('code1') }}>{choisi.avecCode ? tr("Changer son code") : tr("Définir un code")}</Button>
        {choisi.avecCode && peutSansCode && (
          <Button variant="secondary" block loading={busy} onClick={() => envoyer({ action: 'bracelet-code', numero: choisi.numero, code: null }, tr("Code retiré"), 'detail')}>{tr("Retirer le code")}</Button>
        )}
        <Button variant="secondary" block icon={Lock} onClick={() => aller('bloquer')}>{tr("Perdu : bloquer ce bracelet")}</Button>
      </>) : (<>
        <p className={s.err}>{resumeBracelet(choisi)}.</p>
        <p className="nv-mu">{tr("Prenez un nouveau bracelet à l'entrée ou au guichet, puis reliez-le ici.")}</p>
      </>)}
      <Button variant="secondary" block onClick={() => aller('liste')}>{tr("Retour à mes bracelets")}</Button>
    </>)
  } else {
    corps = (<>
      {(bracelets || []).length === 0 ? (
        <p className="nv-mu">{tr("Si un téléphone est déchargé, ou pour un enfant sans téléphone : payez à la borne avec un bracelet relié à ce compte. Prenez des bracelets à l'entrée ou au guichet.")}</p>
      ) : (
        <p className="nv-mu">{tr("Ils paient tous sur votre solde")}{solde ? tr(" de {solde}", { solde: solde }) : ''}{tr(". Jusqu'à")} {MAX_BRACELETS} {tr("bracelets.")}</p>
      )}
      {(bracelets || []).map(b => (
        <div key={b.numero} className={s.ligne}>
          <button type="button" className={`nv-press ${s.ligneBtn}`} onClick={() => { setNumero(b.numero); aller('detail') }}
            aria-label={tr("{v} : voir le détail", { v: nomBracelet(b) })}>
            <span className={s.ic} aria-hidden="true" style={b.statut !== 'actif' ? { opacity: 0.55 } : undefined}><Watch size={20} /></span>
            <span className={s.txt}>
              <span className={s.nomLigne}><b>{nomBracelet(b)}</b>
                {b.mineur && <Badge tone="warning">{tr("Mineur")}</Badge>}
                {b.statut !== 'actif' && <Badge tone="danger">{tr("Bloqué")}</Badge>}
              </span>
              <span className="nv-mu">{resumeBracelet(b)}</span>
            </span>
          </button>
          {b.statut === 'actif' && (aBloquer === b.numero ? (
            <span className={s.confirme} role="group" aria-label={tr("Bloquer {v} ?", { v: nomBracelet(b) })}>
              <span className="nv-mu">{tr("Bloquer")} {nomBracelet(b)} ?</span>
              <Button size="sm" variant="danger" loading={busy} onClick={async () => { if (await envoyer({ action: 'bracelet-bloquer', numero: b.numero }, tr("{v} : bracelet bloqué", { v: nomBracelet(b) }))) setABloquer('') }}>{tr("Confirmer")}</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => setABloquer('')}>{tr("Annuler")}</Button>
            </span>
          ) : (
            <button type="button" className={`nv-press ${s.bloquer}`} onClick={() => { setErr(''); setABloquer(b.numero) }} aria-label={tr("Bloquer {v}", { v: nomBracelet(b) })}>
              <Lock size={14} aria-hidden="true" />{tr("Bloquer")}
            </button>
          ))}
        </div>
      ))}
      {actifs.length < MAX_BRACELETS
        ? <Button block icon={Plus} onClick={() => { setNumero(''); setABloquer(''); aller('scan') }}>{(bracelets || []).length ? tr("Ajouter un bracelet") : tr("Relier un bracelet")}</Button>
        : <p className="nv-mu">{MAX_BRACELETS} {tr("bracelets au plus : bloquez-en un pour en relier un autre.")}</p>}
      {(bracelets || []).length > 0 && (
        <p className={`nv-mu ${s.petit}`}>{tr("Vous répondez des paiements faits avec vos bracelets : avec un code, s'il a été donné ; sans code, jusqu'au plafond du jour, tant que le bracelet n'est pas bloqué ici.")}</p>
      )}
      {(bracelets || []).length > 0 && (
        // Conditions générales, article « Les bracelets » (validé le 28/11/2026, site Fest'Ylla)
        <a className={s.lienConditions} href={CONDITIONS_BRACELETS} target="_blank" rel="noopener noreferrer">
          {tr("Conditions des bracelets")} <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </>)
  }

  return (
    <section className={`nv-glass ${s.carte}`} aria-label={tr("Mes bracelets")}>
      {vue === 'liste' && <b>{tr("Mes bracelets")}</b>}
      {err && <p className={s.err} role="alert">{err}</p>}
      {corps}
    </section>
  )
}
