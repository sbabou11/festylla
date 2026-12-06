/**
 * store/useEventStore.js
 * Gestion de l'événement actif — persisté dans localStorage
 * Structure Firestore : events/{eventId}/... (toutes les collections)
 * Collection globale : events/ { nom, description, date, lieu, logo, couleur, actif, createdAt }
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { db } from '../firebase/config'
import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  onSnapshot, serverTimestamp, query, orderBy, getDoc, getDocs, setDoc, setReadOnlyEvents,
} from 'firebase/firestore'

// Édition archivée remise en base pour consultation : jamais active, jamais modifiable
export const isArchiveEvent = (e) => !!e?.archive?.readOnly

// Champs de la fiche d'un événement repris par la duplication (ceux du formulaire)
const CHAMPS_FICHE = ['description', 'date', 'dateFin', 'lieu', 'couleur', 'emoji', 'logoSrc']

const useEventStore = create(
  persist(
    (set, get) => ({
      events:         [],
      currentEventId: null,   // ID de l'événement actif
      eventLoading:   true,

      // Retourne le chemin de base pour les sous-collections
      eventPath: () => {
        const id = get().currentEventId
        if (!id) throw new Error('Aucun événement sélectionné')
        return `events/${id}`
      },

      // Retourne une sous-collection de l'événement actif
      subCol: (name) => {
        const id = get().currentEventId
        if (!id) throw new Error('Aucun événement sélectionné')
        return collection(db, 'events', id, name)
      },

      // Écouter tous les événements en temps réel
      watchEvents: (callback) => {
        const unsub = onSnapshot(
          query(collection(db, 'events'), orderBy('createdAt', 'desc')),
          snap => {
            const evts    = snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(e => !e.deleted)
            const current = get().currentEventId
            setReadOnlyEvents(evts.filter(isArchiveEvent).map(e => e.id))

            // Auto-sélectionner l'événement actif (actif: true) en priorité
            // Si aucun actif, prendre le premier de la liste. Les archives ne sont
            // jamais choisies automatiquement.
            const live         = evts.filter(e => !isArchiveEvent(e))
            const activeEvent  = live.find(e => e.actif === true)
            const stillValid   = current && evts.some(e => e.id === current)
            const viewingArchive = isArchiveEvent(evts.find(e => e.id === current))

            if (!stillValid && (live.length || evts.length) > 0) {
              set({ currentEventId: (activeEvent || live[0] || evts[0]).id })
            } else if (stillValid && !viewingArchive && activeEvent && activeEvent.id !== current) {
              // L'admin a changé l'événement actif — synchroniser tous les appareils
              set({ currentEventId: activeEvent.id })
            }

            set({ events: evts, eventLoading: false })
            callback?.(evts)
          },
          () => set({ eventLoading: false })
        )
        return unsub
      },

      // Sélectionner un événement
      selectEvent: async (id) => {
        set({ currentEventId: id })
        // Consulter une archive ne concerne que cet appareil : les stands et la borne
        // restent sur l'édition en cours
        if (isArchiveEvent(get().events.find(e => e.id === id))) return
        // Marquer cet événement comme actif dans Firebase
        // et désactiver tous les autres — synchronise tous les appareils
        try {
          const snap = await getDocs(collection(db, 'events'))
          const batch = (await import('firebase/firestore')).writeBatch(db)
          snap.docs.forEach(d => {
            batch.update(d.ref, { actif: d.id === id })
          })
          await batch.commit()
        } catch (e) { console.warn('selectEvent sync error:', e) }
      },

      // Créer un nouvel événement
      createEvent: async (data) => {
        const ref = await addDoc(collection(db, 'events'), {
          ...data,
          actif: false,
          createdAt: serverTimestamp(),
        })
        // Initialiser les réglages de l'événement (06/12/2026) : dans la fiche « global », la seule lue
        // par l'appli (getSettings). Avant, une fiche au nom tiré au hasard, jamais lue : le nouvel
        // événement gardait le nom du festival de l'événement précédent.
        await setDoc(doc(db, 'events', ref.id, 'settings', 'global'), {
          festName: data.nom,
          createdAt: serverTimestamp(),
        }, { merge: true })
        return ref.id
      },

      // Modifier un événement
      updateEvent: async (id, patch) => {
        await updateDoc(doc(db, 'events', id), patch)
      },

      // Supprimer un événement (et toutes ses données)
      deleteEvent: async (id) => {
        // Firestore ne supprime pas les sous-collections automatiquement
        // On marque comme supprimé et un admin nettoiera via console si besoin
        await updateDoc(doc(db, 'events', id), { deleted: true, deletedAt: serverTimestamp() })
        if (get().currentEventId === id) set({ currentEventId: null })
      },

      // Dupliquer un événement (copie le menu et le staff)
      // Dupliquer un événement (corrigé le 06/12/2026) :
      // - de la fiche, seulement ce qu'on saisit dans le formulaire (jamais le reversement à l'ONG,
      //   Event Manager, l'archive, la sécurité, l'objectif du jour ni les compteurs) ;
      // - la carte entière : rayons et stands (settings/carte), catégories et articles, avec les mêmes
      //   identifiants pour que chaque article reste rangé et garde son stand ; stock remis à 100 ;
      // - rien d'autre : ni spectateurs, ni ventes, ni équipe.
      duplicateEvent: async (sourceId, nom) => {
        const src = (await getDoc(doc(db, 'events', sourceId))).data() || {}
        const fiche = { nom }
        for (const k of CHAMPS_FICHE) if (src[k] !== undefined && src[k] !== null) fiche[k] = src[k]
        const newId = await get().createEvent(fiche)
        const { writeBatch } = await import('firebase/firestore')
        const [carte, cats, menu] = await Promise.all([
          getDoc(doc(db, 'events', sourceId, 'settings', 'carte')),
          getDocs(collection(db, 'events', sourceId, 'categories')),
          getDocs(collection(db, 'events', sourceId, 'menu')),
        ])
        const ecritures = []
        if (carte.exists()) ecritures.push([doc(db, 'events', newId, 'settings', 'carte'), carte.data()])
        cats.docs.forEach(d => ecritures.push([doc(db, 'events', newId, 'categories', d.id), d.data()]))
        menu.docs.forEach(d => ecritures.push([doc(db, 'events', newId, 'menu', d.id), { ...d.data(), stock: 100 }]))
        for (let i = 0; i < ecritures.length; i += 450) {
          const lot = writeBatch(db)
          ecritures.slice(i, i + 450).forEach(([ref, data]) => lot.set(ref, data))
          await lot.commit()
        }
        return newId
      },

      currentEvent: () => {
        const { events, currentEventId } = get()
        return events.find(e => e.id === currentEventId) || null
      },
    }),
    {
      name: 'yllacash-event',
      // Verrou des archives actif dès le rechargement, avant la réponse de Firestore
      onRehydrateStorage: () => (state) => {
        setReadOnlyEvents((state?.events || []).filter(isArchiveEvent).map(e => e.id))
      },
      // Persiste l'ID actif + un cache léger des events de base (id, nom, dates,
      // logo, couleur) pour permettre un affichage immédiat au reload, en
      // attendant que Firestore livre la version fraîche du cache offline.
      partialize: (s) => ({
        currentEventId: s.currentEventId,
        events: (s.events || []).map(e => ({
          id: e.id, nom: e.nom, date: e.date, dateFin: e.dateFin,
          logoSrc: e.logoSrc, couleur: e.couleur, actif: e.actif, archive: e.archive ? { readOnly: !!e.archive.readOnly } : undefined,
        })),
      }),
    }
  )
)

export default useEventStore

// Registre global pour accès inter-modules sans import circulaire
if (typeof window !== 'undefined') {
  window.__yllacash_stores__ = window.__yllacash_stores__ || {}
  window.__yllacash_stores__.eventStore = useEventStore
}
