/**
 * pages/admin/Evenements.jsx — v2 (design system)
 * - Icône = logo de l'événement (logoSrc) ou emoji fallback
 * - Bouton "Nouvel événement" en bas (FAB sur mobile)
 * - Copie nommée dans une fenêtre, suppression confirmée par appui long
 * La couleur d'un événement est une donnée : elle passe par la variable CSS --c.
 * Archives : télécharger une édition en ZIP, la supprimer définitivement, la rouvrir
 * en lecture seule (voir evenements/ArchiveDialogs.jsx et src/archive/).
 */
import React, { useState, useEffect, useRef } from 'react'
import clsx from 'clsx'
import useEventStore, { isArchiveEvent } from '../../store/useEventStore'
import { ArchiveDialog, RestoreDialog, RemoveArchiveDialog, SecuriteDialog } from './evenements/ArchiveDialogs'
import { etatSuppressionEvenement, evenementSupprimable, supprimerEvenementEssai, buildArchive, downloadBlob } from '../../archive/archiveService'
import LiaisonsDialog from './evenements/LiaisonsDialog'
import Calendrier, { PastilleConservation } from './evenements/Calendrier'
import { compressImage } from '../../utils/imageUtils'
import useAuthStore  from '../../store/useAuthStore'
import useAppStore   from '../../store/useAppStore'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { friendlyError } from '../../utils/errors'
import {
  Plus, Pencil, Trash2, Copy, X, Save,
  Calendar, MapPin, CheckCircle, ArrowRight, Upload, Info, Archive, Eye, FolderOpen, Shield, Link2,
  Check, Download, AlertTriangle,
} from 'lucide-react'
import { Button, Empty, Skeleton, Dialog, HoldButton, Field, focusFirstInvalid, toast } from '../../ui'
import s from './evenements/evenements.module.css'

const COULEURS = [
  '#1a6b7a','#534AB7','#BA7517','#0F6E56','#A32D2D',
  '#2563EB','#7C3AED','#D97706','#059669','#DC2626',
]
const EMOJI_OPTIONS = ['🎵','🎪','🎭','🎨','🎤','🥁','🎸','🎺','🎻','🎹','🎡','🎢','🎠','🏟️','⭐']

const formatDate = (d) => {
  if (!d) return null
  try { return new Date(d).toLocaleDateString('fr-FR', { day:'numeric', month:'short', year:'numeric' }) }
  catch { return d }
}

// ── Icône de l'événement : logo si dispo, sinon emoji ───────────
// size : sm (36) | md (44) | lg (48)
const EventIcon = ({ event, size = 'md' }) => {
  const couleur = event.couleur || '#1a6b7a'
  const logoSrc = event.logoSrc || null
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [logoSrc])
  return (
    <div className={clsx(s.icon, s[`icon_${size}`])} style={{ '--c': couleur }}>
      {logoSrc && !broken
        ? <img src={logoSrc} alt={event.nom} className={s.iconImg} onError={() => setBroken(true)}/>
        : <span className={s.iconEmoji} aria-hidden="true">{event.emoji || '🎵'}</span>
      }
    </div>
  )
}

// ── Carte événement ──────────────────────────────────────────────
const EventCard = ({ event, isActive, onSelect, onEdit, onDuplicate, onArchive, onCloseArchive, onSecurite, onLiaisons, isMobile }) => {
  const couleur = event.couleur || '#1a6b7a'
  const archived = isArchiveEvent(event)
  return (
    <article className={clsx(s.card, isActive && s.cardActive)} style={{ '--c': couleur }}>
      {/* Header : icône + nom + badge actif */}
      <div className={s.cardHead}>
        <EventIcon event={event} size={isMobile ? 'sm' : 'lg'}/>
        <div className={s.cardInfo}>
          <div className={s.cardTitleRow}>
            <h3 className={s.cardTitle}>{event.nom}</h3>
            {archived
              ? <span className={s.archiveTag}><Archive size={11} aria-hidden="true"/> Archive · lecture seule</span>
              : isActive ? <span className={s.activeTag}>Actif</span> : <PastilleConservation event={event}/>}
          </div>
          {event.description && <p className={s.cardDesc}>{event.description}</p>}
          {/* Infos date + lieu */}
          <div className={s.meta}>
            {event.date && (
              <span className={s.metaItem}>
                <Calendar size={12} aria-hidden="true"/> {formatDate(event.date)}
                {event.dateFin && ` → ${formatDate(event.dateFin)}`}
              </span>
            )}
            {event.lieu && (
              <span className={s.metaItem}>
                <MapPin size={12} aria-hidden="true"/> {event.lieu}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Conservation des données (24/11/2026) : édition passée, ni active ni archive consultée */}
      {!archived && !isActive && <Calendrier event={event}/>}

      {/* Actions */}
      {archived ? (
        <div className={s.cardActions}>
          {isActive
            ? <span className={s.activeLabel}><Eye size={14} aria-hidden="true"/> En consultation</span>
            : <Button size="sm" icon={Eye} onClick={() => onSelect(event.id)}>Consulter</Button>}
          <Button variant="secondary" size="sm" icon={Copy} iconOnly title="Dupliquer (nouvelle édition à partir de cette carte)"
            aria-label={`Dupliquer ${event.nom}`} onClick={() => onDuplicate(event)}/>
          <Button variant="secondary" size="sm" icon={Archive} className={s.pushRight}
            onClick={() => onCloseArchive(event)}>Refermer</Button>
        </div>
      ) : (
      <div className={s.cardActions}>
        {!isActive ? (
          <Button size="sm" icon={ArrowRight} onClick={() => onSelect(event.id)}>Activer</Button>
        ) : (
          <span className={s.activeLabel}><CheckCircle size={14} aria-hidden="true"/> Actif</span>
        )}
        <Button variant="secondary" size="sm" icon={Pencil} onClick={() => onEdit(event)}
          iconOnly={isMobile} aria-label={`Modifier ${event.nom}`}>Modifier</Button>
        <Button variant="secondary" size="sm" icon={Copy} iconOnly title="Dupliquer"
          aria-label={`Dupliquer ${event.nom}`} onClick={() => onDuplicate(event)}/>
        <Button variant="secondary" size="sm" icon={Link2} iconOnly title="Liaisons : clés des sites de billetterie et d'Event Manager"
          aria-label={`Liaisons de ${event.nom}`} onClick={() => onLiaisons(event)}/>
        <Button variant="secondary" size="sm" icon={Shield} iconOnly title={event.securite === 'fermee' ? 'Base protégée' : 'Sécurité de la base'}
          aria-label={`Sécurité de ${event.nom}`} onClick={() => onSecurite(event)}/>
        <Button variant="secondary" size="sm" icon={Archive} iconOnly={isMobile} className={s.pushRight}
          aria-label={`Archiver ${event.nom}`} title="Télécharger une archive, puis supprimer si besoin" onClick={() => onArchive(event)}>Archiver</Button>
      </div>
      )}
    </article>
  )
}

// ── Formulaire ──────────────────────────────────────────────────
const EventForm = ({ initial, onSave, onCancel, onSupprimer }) => {
  const { theme } = useAppStore()
  const [form, setForm] = useState({
    nom:         initial?.nom         || '',
    description: initial?.description || '',
    date:        initial?.date        || '',
    dateFin:     initial?.dateFin     || '',
    lieu:        initial?.lieu        || '',
    couleur:     initial?.couleur     || COULEURS[0],
    emoji:       initial?.emoji       || '🎵',
    // 06/12/2026 : le logo de l'appli seulement pour un nouvel événement (un logo supprimé ne revient plus)
    logoSrc:     initial ? (initial.logoSrc || null) : (theme?.logoSrc || null),
  })
  const [saving, setSaving] = useState(false)
  const [tried, setTried]   = useState(false)
  const formRef = useRef(null)
  const nomError = form.nom.trim() ? null : 'Indique un nom pour cet événement'

  const handleSave = async () => {
    if (nomError) { setTried(true); focusFirstInvalid(formRef.current); return }
    setSaving(true)
    try { await onSave(form) }
    catch (e) { toast.error(friendlyError(e, initial ? "L'événement n'a pas été enregistré." : "L'événement n'a pas été créé."), { action: { label: 'Réessayer', onClick: () => handleSave() } }) }
    finally { setSaving(false) }
  }

  return (
    // Fiche dans une fenêtre au milieu de l'écran (maquette validée le 06/12/2026)
    <Dialog saisie open className={s.eventDialog}
      onClose={() => { if (!saving) onCancel() }}
      title={initial ? `Modifier « ${initial.nom || "l'événement"} »` : 'Nouvel événement'}
      footer={(fermer) => <>
        <Button variant="secondary" icon={X} disabled={saving} onClick={fermer}>Annuler</Button>
        <Button icon={Save} onClick={handleSave} loading={saving}>
          {saving ? 'Sauvegarde…' : initial ? 'Enregistrer' : 'Créer'}
        </Button>
      </>}>
    <div ref={formRef} className={s.formBody}>

      {/* Icône + Nom */}
      <div className={s.nameRow}>
        <div className={s.field}>
          <label className={s.label} htmlFor="evt-emoji">Icône</label>
          <select id="evt-emoji" className={clsx(s.input, s.emojiSelect)} value={form.emoji}
            onChange={e => setForm(f => ({...f, emoji:e.target.value}))}>
            {EMOJI_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>
        <Field className={s.grow} label={<span className={s.label}>Nom *</span>} error={nomError} valid={!nomError} showError={tried}>
          <input id="evt-nom" value={form.nom}
            onChange={e => setForm(f => ({...f,nom:e.target.value}))}
            placeholder="ex : Fest'Ylla 2026"/>
        </Field>
      </div>

      <div className={s.field}>
        <label className={s.label} htmlFor="evt-desc">Description</label>
        <input id="evt-desc" className={s.input} value={form.description}
          onChange={e => setForm(f => ({...f,description:e.target.value}))}
          placeholder="Festival afro de Strasbourg"/>
      </div>

      <div className={s.grid2}>
        <div className={s.field}>
          <label className={s.label} htmlFor="evt-debut">Début</label>
          <input id="evt-debut" type="date" className={s.input} value={form.date}
            onChange={e => setForm(f => ({...f,date:e.target.value}))}/>
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor="evt-fin">Fin</label>
          <input id="evt-fin" type="date" className={s.input} value={form.dateFin}
            onChange={e => setForm(f => ({...f,dateFin:e.target.value}))}/>
        </div>
      </div>

      <div className={s.field}>
        <label className={s.label} htmlFor="evt-lieu">Lieu</label>
        <input id="evt-lieu" className={s.input} value={form.lieu}
          onChange={e => setForm(f => ({...f,lieu:e.target.value}))}
          placeholder="Strasbourg, Bas-Rhin"/>
      </div>

      {/* Logo — fichier ou URL */}
      <div className={s.field}>
        <span className={s.label}>Logo / Icône de l'événement</span>

        {/* Aperçu */}
        {form.logoSrc && (
          <div className={s.logoPreview}>
            <img src={form.logoSrc} alt="Logo" className={s.logoImg}
              onError={e => e.target.style.display='none'}/>
            <div className={s.grow}>
              <div className={s.logoTitle}>Logo chargé</div>
              <div className={s.hint}>Choisissez un autre fichier pour le changer</div>
            </div>
            <Button variant="ghost" size="sm" className={s.dangerText}
              onClick={() => setForm(f => ({...f, logoSrc:null}))}>Supprimer</Button>
          </div>
        )}

        {/* Bouton upload fichier */}
        <div className={s.logoRow}>
          <label className={s.fileBtn}>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className={s.fileInput}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                try {
                  const src = await compressImage(file, 256, 0.85)
                  setForm(f => ({...f, logoSrc: src}))
                } catch { toast.error('Impossible de charger ce fichier') }
                e.target.value = ''
              }}
            />
            <Upload size={15} aria-hidden="true"/> {form.logoSrc ? 'Changer' : 'Choisir un fichier'}
          </label>

          {/* Ou par URL */}
          <input value={form.logoSrc?.startsWith('data:') ? '' : (form.logoSrc || '')}
            onChange={e => setForm(f => ({...f, logoSrc:e.target.value||null}))}
            placeholder="Ou coller une URL https://…"
            aria-label="URL du logo"
            className={clsx(s.input, s.urlInput)}/>
        </div>
        <span className={s.hint}>PNG, JPG, SVG — recommandé 256×256px minimum</span>
      </div>

      {/* Couleur */}
      <div className={s.field}>
        <span className={s.label}>Couleur principale</span>
        <div className={s.swatches}>
          {COULEURS.map(c => (
            <button key={c} type="button" aria-label={`Couleur ${c}`} aria-pressed={form.couleur === c}
              className={clsx(s.swatch, form.couleur === c && s.swatchOn)} style={{ '--c': c }}
              onClick={() => setForm(f => ({...f,couleur:c}))}/>
          ))}
          <input type="color" aria-label="Couleur personnalisée" className={s.colorInput}
            value={form.couleur} onChange={e => setForm(f => ({...f,couleur:e.target.value}))}/>
        </div>
      </div>

      {/* Aperçu */}
      <div className={s.preview} style={{ '--c': form.couleur }}>
        <EventIcon event={form} size="sm"/>
        <div className={s.previewInfo}>
          <div className={s.previewName}>{form.nom || 'Nom de l\'événement'}</div>
          {form.lieu && <div className={s.hint}>{form.lieu}</div>}
        </div>
        <span className={s.activeTag}>Aperçu</span>
      </div>

      {/* Zone de danger (01/12/2026) : on supprime seulement depuis la fiche */}
      {initial && onSupprimer && (
        <div className={s.dangerZone}>
          <span className={s.dangerLabel}>Zone de danger</span>
          <div className={s.dangerRow}>
            <div>
              <b>Supprimer cet événement</b>
              <small>Seulement un événement d'essai, sans aucune opération. Sinon, utilisez « Archiver ».</small>
            </div>
            <Button variant="danger" icon={Trash2} onClick={() => onSupprimer(initial)}>Supprimer l'événement…</Button>
          </div>
        </div>
      )}
    </div>
    </Dialog>
  )
}

// ── Page principale ──────────────────────────────────────────────
export default function Evenements() {
  const { events, currentEventId, eventLoading, watchEvents,
          selectEvent, createEvent, updateEvent, duplicateEvent } = useEventStore()
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState(null)
  const { isMobile }            = useBreakpoint()
  // Fenêtres (remplacent window.confirm et prompt)
  const [pendingDel, setPendingDel] = useState(null)   // événement à supprimer
  const [copy,       setCopy]       = useState(null)   // { evt, nom }
  const [copyTried,  setCopyTried]  = useState(false)
  const copyFormRef = useRef(null)
  const [archiving,    setArchiving]    = useState(null)   // événement à archiver
  const [restoring,    setRestoring]    = useState(false)
  const [closingArch,  setClosingArch]  = useState(null)   // archive à refermer
  const [securite,     setSecurite]     = useState(null)   // événement dont on règle la sécurité
  const [liaisons,     setLiaisons]     = useState(null)   // événement dont on gère les clés de liaison

  useEffect(() => {
    const unsub = watchEvents()
    return () => unsub?.()
  }, [])

  const handleCreate = async (data) => {
    const id = await createEvent(data)
    setShowForm(false)
    if (events.filter(e => !e.deleted).length === 0) selectEvent(id)
  }

  const handleUpdate = async (data) => {
    await updateEvent(editing.id, data)
    setEditing(null)
  }

  // Suppression sûre (maquette validée le 01/12/2026) : { evt, etat, progress, copie }
  // « Supprimer » efface vraiment un événement d'essai ; sinon « Archiver » (il ne sert plus à masquer)
  const handleDelete = async (evt) => {
    setPendingDel({ evt, etat: null })
    try {
      const etat = await etatSuppressionEvenement({ ...evt, actif: evt.actif || evt.id === currentEventId })
      setPendingDel(x => x && x.evt.id === evt.id ? { ...x, etat } : x)
    } catch (e) {
      setPendingDel(null)
      toast.error(friendlyError(e, "Impossible de vérifier cet événement. Réessayez."))
    }
  }
  const telechargerCopie = async () => {
    const evt = pendingDel?.evt
    if (!evt) return
    setPendingDel(x => ({ ...x, copie: true }))
    try {
      const { blob, fileName } = await buildArchive(evt.id, { onProgress: p => setPendingDel(x => x && ({ ...x, progress: p })) })
      downloadBlob(blob, fileName)
      toast.success('Copie téléchargée')
    } catch (e) { toast.error(friendlyError(e, "La copie n'a pas pu être créée.")) }
    finally { setPendingDel(x => x && ({ ...x, copie: false, progress: null })) }
  }
  const confirmDelete = async () => {
    const evt = pendingDel?.evt
    if (!evt) return
    setPendingDel(x => ({ ...x, busy: true }))
    try {
      await supprimerEvenementEssai({ ...evt, actif: evt.actif || evt.id === currentEventId }, { onProgress: p => setPendingDel(x => x && ({ ...x, progress: p })) })
      setPendingDel(null)
      setEditing(null)
      toast.success(`« ${evt.nom} » supprimé`)
    } catch (e) {
      setPendingDel(x => x && ({ ...x, busy: false, progress: null }))
      toast.error(friendlyError(e, `« ${evt.nom} » n'a pas été entièrement supprimé : relancez pour terminer.`))
    }
  }

  const handleDuplicate = (evt) => { setCopyTried(false); setCopy({ evt, nom: `${evt.nom} — Copie` }) }
  const duplicate = async (evt, nom) => {
    try {
      await duplicateEvent(evt.id, { ...evt, nom, actif:false, id:undefined })
      toast.success(`« ${nom} » créé`)
    } catch (e) {
      toast.error(friendlyError(e, "La copie de l'événement n'a pas été créée."), { action: { label: 'Réessayer', onClick: () => duplicate(evt, nom) } })
    }
  }
  const confirmDuplicate = () => {
    const evt = copy?.evt
    const nom = copy?.nom?.trim()
    if (!evt) return
    if (!nom) { setCopyTried(true); focusFirstInvalid(copyFormRef.current); return }
    setCopy(null)
    duplicate(evt, nom)
  }

  const visible = events.filter(e => !e.deleted)

  if (eventLoading) return (
    <div className={s.page} aria-busy="true">
      {[0, 1, 2].map(i => (
        <div key={i} className={s.skeletonCard}>
          <Skeleton width={48} height={48} radius={12}/>
          <div className={s.grow}>
            <Skeleton height={16} width="55%"/>
            <Skeleton height={12} width="35%" className={s.skLine}/>
          </div>
        </div>
      ))}
    </div>
  )

  const activeEvent = visible.find(e => e.id === currentEventId && !isArchiveEvent(e))

  return (
    <div className={clsx(s.page, isMobile && s.pageFab)}>

      {/* Bannière événement actif */}
      {activeEvent && (
        <div className={s.banner} style={{ '--c': activeEvent.couleur || '#1a6b7a' }}>
          <EventIcon event={activeEvent} size={isMobile ? 'sm' : 'md'}/>
          <div className={s.bannerInfo}>
            <div className={s.bannerKicker}>Événement actif</div>
            <div className={s.bannerName}>{activeEvent.nom}</div>
            {activeEvent.lieu && (
              <div className={s.metaItem}><MapPin size={12} aria-hidden="true"/> {activeEvent.lieu}</div>
            )}
          </div>
          <CheckCircle size={20} aria-hidden="true" className={s.bannerCheck}/>
        </div>
      )}

      {/* Formulaires */}
      {showForm && <EventForm onSave={handleCreate} onCancel={() => setShowForm(false)}/>}
      {editing   && <EventForm initial={editing} onSave={handleUpdate} onCancel={() => setEditing(null)} onSupprimer={handleDelete}/>}

      {/* Liste */}
      {visible.length === 0 ? (
        <Empty icon={Calendar} title="Aucun événement pour l'instant"
          action={<Button icon={Plus} onClick={() => setShowForm(true)}>Créer un événement</Button>}>
          Tes événements apparaîtront ici, chacun avec ses spectateurs, sa carte et son équipe.
        </Empty>
      ) : (
        <div className={clsx(s.list, 'yc-stagger')}>
          {visible.map(evt => (
            <EventCard
              key={evt.id}
              event={evt}
              isActive={evt.id === currentEventId}
              onSelect={selectEvent}
              onEdit={setEditing}
              onDuplicate={handleDuplicate}
              onArchive={setArchiving}
              onCloseArchive={setClosingArch}
              onSecurite={setSecurite}
              onLiaisons={setLiaisons}
              isMobile={isMobile}
            />
          ))}
        </div>
      )}

      {/* Rouvrir une édition archivée */}
      {(
        <div className={s.restoreRow}>
          <Button variant="ghost" size="sm" icon={FolderOpen} onClick={() => setRestoring(true)}>Consulter une archive</Button>
        </div>
      )}

      {/* Info isolation */}
      {visible.length > 0 && (
        <div className={s.note}>
          <Info size={15} aria-hidden="true" className={s.noteIcon}/>
          <p><strong>Isolation complète</strong> — spectateurs, transactions, réservations, menu et staff sont séparés par événement.</p>
        </div>
      )}

      {/* ── Bouton "Nouvel événement" — FAB mobile / bouton bas desktop ── */}
      {(
        isMobile ? (
          /* FAB fixe en bas sur mobile */
          <button type="button" className={s.fab} onClick={() => setShowForm(true)}
            title="Nouvel événement" aria-label="Nouvel événement">
            <Plus size={26} aria-hidden="true"/>
          </button>
        ) : (
          /* Bouton en bas de la liste sur desktop */
          <Button icon={Plus} block onClick={() => setShowForm(true)}>Nouvel événement</Button>
        )
      )}

      {/* Copie : nom de la nouvelle édition (remplace prompt) */}
      <Dialog saisie open={!!copy} onClose={() => setCopy(null)} title="Dupliquer l'événement"
        footer={<>
          <Button variant="secondary" onClick={() => setCopy(null)}>Annuler</Button>
          <Button icon={Copy} onClick={confirmDuplicate}>Dupliquer</Button>
        </>}>
        {copy && (
          <form ref={copyFormRef} className={s.dialogStack} onSubmit={e => { e.preventDefault(); confirmDuplicate() }}>
            <Field label={<span className={s.label}>Nom de la copie de « {copy.evt.nom} »</span>}
              error={copy.nom.trim() ? null : 'Indique un nom pour la copie'} valid={!!copy.nom.trim()} showError={copyTried}>
              <input id="evt-copy-nom" value={copy.nom} autoFocus
                onFocus={e => e.target.select()}
                onChange={e => setCopy(c => ({ ...c, nom: e.target.value }))}/>
            </Field>
          </form>
        )}
      </Dialog>

      <ArchiveDialog event={archiving} onClose={() => setArchiving(null)}/>
      <RestoreDialog open={restoring} onClose={() => setRestoring(false)} onRestored={(id) => selectEvent(id)}/>
      <RemoveArchiveDialog event={closingArch} onClose={() => setClosingArch(null)}/>
      <SecuriteDialog event={securite} onClose={() => setSecurite(null)}/>
      <LiaisonsDialog event={liaisons} onClose={() => setLiaisons(null)}/>

      {/* Suppression sûre d'un événement (maquette validée le 01/12/2026) */}
      {(() => {
        const d = pendingDel
        const e = d?.etat
        const ok = evenementSupprimable(e)
        const occupe = !!(d?.busy || d?.copie)
        return (<>
          <Dialog open={!!e && ok} onClose={() => !occupe && setPendingDel(null)} title={`Supprimer « ${d?.evt.nom || ''} » ?`}
            footer={<>
              <Button variant="secondary" onClick={() => setPendingDel(null)} disabled={occupe}>Garder l'événement</Button>
              <HoldButton tone="danger" icon={Trash2} duration={3000} disabled={occupe} onConfirm={confirmDelete}>
                Maintenir 3 s pour supprimer l'événement
              </HoldButton>
            </>}>
            {e && (
              <div className={s.dialogStack}>
                <div>
                  <span className={s.label}>Sera effacé de la base</span>
                  <ul className={s.supprListe}>
                    <li><X size={14} aria-hidden="true"/> La carte : {e.articles} article{e.articles > 1 ? 's' : ''}{e.stands ? `, ${e.stands} stand${e.stands > 1 ? 's' : ''}` : ''}, leurs photos</li>
                    {e.equipe > 0 && <li><X size={14} aria-hidden="true"/> L'équipe de cet événement : {e.equipe} personne{e.equipe > 1 ? 's' : ''}</li>}
                    {e.comptes > 0 && <li><X size={14} aria-hidden="true"/> {e.comptes} compte{e.comptes > 1 ? 's' : ''} d'essai vide{e.comptes > 1 ? 's' : ''}</li>}
                    <li><X size={14} aria-hidden="true"/> Les réglages et les liaisons (clés des sites)</li>
                  </ul>
                </div>
                <div>
                  <span className={s.label}>Vérifié</span>
                  <ul className={clsx(s.supprListe, s.supprOk)}>
                    <li><Check size={14} aria-hidden="true"/> Aucune opération (recharge, vente, remboursement, don, dépense)</li>
                    <li><Check size={14} aria-hidden="true"/> Aucun compte avec de l'argent</li>
                  </ul>
                </div>
                {d.progress
                  ? <p className={s.dialogHint} role="status">{d.progress.label}…</p>
                  : <div><Button variant="secondary" size="sm" icon={Download} onClick={telechargerCopie} disabled={occupe}>Télécharger une copie (archive ZIP)</Button></div>}
              </div>
            )}
          </Dialog>
          <Dialog open={!!e && !ok} onClose={() => setPendingDel(null)} title={`Impossible de supprimer « ${d?.evt.nom || ''} »`}
            footer={<>
              <Button variant="secondary" onClick={() => setPendingDel(null)}>Fermer</Button>
              {e && !e.actif && <Button icon={Archive} onClick={() => { const evt = d.evt; setPendingDel(null); setEditing(null); setArchiving(evt) }}>Archiver…</Button>}
            </>}>
            {e && (
              <div className={s.dialogStack}>
                <div className={s.supprRefus}>
                  <AlertTriangle size={16} aria-hidden="true"/>
                  <div>
                    {e.actif && <p><b>C'est l'édition active</b> : les stands, la billetterie et la borne l'utilisent en ce moment.</p>}
                    {e.operations > 0 && <p><b>{e.operations.toLocaleString('fr-FR')} opération{e.operations > 1 ? 's' : ''}{e.comptes ? ` et ${e.comptes.toLocaleString('fr-FR')} compte${e.comptes > 1 ? 's' : ''}` : ''}</b> : ce sont des pièces comptables à garder 10 ans.</p>}
                    {e.comptesArgent > 0 && <p><b>{e.comptesArgent} compte{e.comptesArgent > 1 ? 's ont' : ' a'} encore de l'argent</b> (au total {(e.totalArgent / 100).toFixed(2).replace('.', ',')} €).</p>}
                  </div>
                </div>
                <p className={s.dialogText}>
                  <b>Que faire :</b> {e.actif
                    ? "activez d'abord une autre édition, puis revenez ici."
                    : "utilisez « Archiver ». L'appli télécharge une archive ZIP complète, la vérifie, puis seulement efface l'événement de la base. Suivez le calendrier de conservation (remboursements, reversement à l'ONG, puis effacement)."}
                </p>
              </div>
            )}
          </Dialog>
        </>)
      })()}
    </div>
  )
}
