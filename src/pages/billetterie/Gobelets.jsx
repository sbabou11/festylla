/**
 * pages/billetterie/Gobelets.jsx — rendre des gobelets consignés au bar (écocup, maquette validée le 28/11/2026)
 *
 * Le spectateur rapporte ses gobelets : on scanne le QR de son espace ou son bracelet, on voit combien
 * de gobelets il a en consigne, et « Rendre N gobelets » recrédite son solde. La consigne n'est pas
 * une vente : opération 'consigne-retour', notée au journal (api/qr, gobelets-*).
 * Sans compte (paiement à la billetterie), la consigne se rend en espèces, hors de cette page.
 */
import React, { useState } from 'react'
import { Check } from 'lucide-react'
import useEventStore from '../../store/useEventStore'
import useAuthStore from '../../store/useAuthStore'
import QrScanner from '../../components/QrScanner'
import { apiFetch } from '../../firebase/session'
import { fmt } from '../../utils/helpers'
import { friendlyError } from '../../utils/errors'
import { parseQrTournant } from '../../utils/qrTournant'
import { lireBracelet } from '../../utils/bracelet'
import { Button } from '../../ui'
import t from './rembTicket.module.css'
import s from './demandes.module.css'

export default function Gobelets() {
  const { currentEventId } = useEventStore()
  const { user } = useAuthStore()
  const [compte, setCompte] = useState(null)   // { docId, id, nom, solde, gobelets }
  const [nb, setNb] = useState(1)
  const [fini, setFini] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const appel = (body) => apiFetch('/api/qr', { body: { ev: currentEventId, staff: user?.nom || 'Bar', ...body } })
  const recommencer = () => { setCompte(null); setNb(1); setFini(''); setErr('') }

  const scanne = async (texte) => {
    setBusy(true); setErr('')
    try {
      const jeton = parseQrTournant(texte)
      const bracelet = jeton ? null : lireBracelet(texte)
      if (!jeton && !bracelet) throw new Error("Scannez le QR de l'espace du spectateur ou son bracelet.")
      let c
      if (jeton) {
        const r = await appel({ action: 'identifier', qr: jeton })
        c = (await appel({ action: 'gobelets-voir', docId: r.compte.docId })).compte
      } else {
        c = (await appel({ action: 'gobelets-voir', bracelet })).compte
      }
      setCompte(c); setNb(Math.max(1, c.gobelets || 0))
    } catch (e) { setErr(friendlyError(e, 'Lecture impossible, réessayez.')) }
    finally { setBusy(false) }
  }

  const rendre = async () => {
    setBusy(true); setErr('')
    try {
      const r = await appel({ action: 'gobelets-rendre', docId: compte.docId, nb })
      setCompte(r.compte)
      setFini(`${nb} gobelet${nb > 1 ? 's' : ''} rendu${nb > 1 ? 's' : ''} : ${fmt(r.rendu)} recrédités sur le solde de ${r.compte.nom || r.compte.id}.`)
    } catch (e) { setErr(friendlyError(e, 'Enregistrement impossible, réessayez.')) }
    finally { setBusy(false) }
  }

  const wrap = { maxWidth: 520, margin: '0 auto' }

  if (fini) {
    return (
      <div className={t.stack} style={wrap}>
        <div className={t.done}>
          <span className={t.doneIcon}><Check size={28} aria-hidden="true" /></span>
          <h2>{fini}</h2>
        </div>
        <p className={t.muted} style={{ textAlign: 'center' }}>Encore {compte?.gobelets || 0} gobelet{(compte?.gobelets || 0) > 1 ? 's' : ''} en consigne sur ce compte · noté dans le journal.</p>
        <Button block onClick={recommencer}>Spectateur suivant</Button>
      </div>
    )
  }

  if (compte) {
    const max = compte.gobelets || 0
    return (
      <div className={t.stack} style={wrap}>
        <section className={t.card}>
          <div className={s.head}>
            <div><b className={s.nom}>{compte.nom || '—'}</b><span className={t.muted}>{compte.id}</span></div>
            <span className={t.muted}>Solde <b>{fmt(compte.solde || 0)}</b></span>
          </div>
          <p className={t.muted}>{max ? `${max} gobelet${max > 1 ? 's' : ''} en consigne sur ce compte.` : "Aucun gobelet en consigne sur ce compte : rien à rendre."}</p>
          {err && <p className={t.err} role="alert">{err}</p>}
          {max > 0 && (<>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
              <Button variant="secondary" disabled={busy || nb <= 1} onClick={() => setNb(n => Math.max(1, n - 1))} aria-label="Un gobelet de moins">−</Button>
              <b style={{ fontSize: 28, minWidth: 32, textAlign: 'center' }}>{nb}</b>
              <Button variant="secondary" disabled={busy || nb >= max} onClick={() => setNb(n => Math.min(max, n + 1))} aria-label="Un gobelet de plus">+</Button>
            </div>
            <Button block loading={busy} onClick={rendre}>Rendre {nb} gobelet{nb > 1 ? 's' : ''}</Button>
            <p className={t.muted}>La consigne revient sur son solde ; ce n'est pas une vente.</p>
          </>)}
          <Button variant="secondary" block disabled={busy} onClick={recommencer}>Annuler</Button>
        </section>
      </div>
    )
  }

  return (
    <div className={t.stack} style={wrap}>
      <p className={t.hint}>Le spectateur rapporte ses gobelets : scannez le QR de son espace ou son bracelet.</p>
      <section className={t.card}>
        <b>QR du spectateur ou bracelet</b>
        {err && <p className={t.err} role="alert">{err}</p>}
        <QrScanner onScan={scanne} onIllisible={() => setErr("Scannez le QR de l'espace du spectateur ou son bracelet.")}
          placeholder="QR ou numéro du bracelet" hint="Pointez la caméra vers le QR" completerBillet={false} />
      </section>
      <p className={t.muted}>Sans compte (payé à la billetterie) : la consigne se rend en espèces.</p>
    </div>
  )
}
