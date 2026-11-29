import { describe, it, expect } from 'vitest'
import { ventesParStand, affluence, ventesEntre, partsParStand, attenteParStand } from './directData'

const NOW = new Date('2027-05-15T21:07:00').getTime()
const at = (min) => new Date(NOW - min * 60000).toISOString()
const menu = [{ nom: 'Bière', standId: 'bar' }, { nom: 'Mafé', standId: 'cuisine' }]
const stands = [{ id: 'bar', nom: 'Bar Scène A', numero: 1 }, { id: 'cuisine', nom: 'Cuisine', numero: 2 }, { id: 'crepes', nom: 'Crêpes', numero: 3 }]

describe('page En direct', () => {
  it('répartit une commande entre stands au prorata', () => {
    const t = { montant: 1200, items: [{ nom: 'Bière', qty: 1, prixUnit: 400 }, { nom: 'Mafé', qty: 1, prixUnit: 800 }] }
    const parNom = new Map(menu.map(m => [m.nom.toLowerCase(), m]))
    expect(Object.fromEntries(partsParStand(t, parNom))).toEqual({ bar: 400, cuisine: 800 })
  })

  it('ventes par stand : heure, heure d\'avant, évolution, hors consignes et bénévoles', () => {
    const logs = [
      { type: 'debit', montant: 500, timestamp: at(10), items: [{ nom: 'Bière', qty: 1, prixUnit: 500 }] },
      { type: 'debit', montant: 400, timestamp: at(80), items: [{ nom: 'Bière', qty: 1, prixUnit: 400 }] },
      { type: 'retrait', montant: 900, timestamp: at(20), items: [{ nom: 'Mafé', qty: 1, prix: 900 }] },
      { type: 'consigne', montant: 100, timestamp: at(5) },
      { type: 'benev-retrait', montant: 900, timestamp: at(5), items: [{ nom: 'Mafé', qty: 1 }] },
    ]
    const r = ventesParStand({ logs, menu, stands, now: NOW })
    const bar = r.find(l => l.id === 'bar'), cuisine = r.find(l => l.id === 'cuisine')
    expect(bar).toMatchObject({ heure: 500, avant: 400, evolution: 25 })
    expect(cuisine).toMatchObject({ heure: 900, avant: 0, evolution: null })
    expect(r[0].id).toBe('cuisine')
    expect(r.find(l => l.id === 'crepes').heure).toBe(0)
  })

  it('commandes en attente comptées une fois par stand', () => {
    const resas = [
      { status: 'pending', items: [{ nom: 'Bière' }, { nom: 'Mafé' }, { nom: 'Mafé' }] },
      { status: 'processing', items: [{ nom: 'Mafé' }] },
      { status: 'ready', items: [{ nom: 'Mafé' }] },
    ]
    const parNom = new Map(menu.map(m => [m.nom.toLowerCase(), m]))
    expect(attenteParStand(resas, parNom)).toEqual({ bar: 1, cuisine: 2 })
  })

  it('affluence : payeurs différents par quart d\'heure, sans compter deux fois', () => {
    const logs = [
      { type: 'debit', bracelet: 'A', timestamp: at(2) },
      { type: 'debit', bracelet: 'A', timestamp: at(3) },
      { type: 'debit', specId: 'x', timestamp: at(4) },
      { type: 'credit', bracelet: 'B', timestamp: at(4) },
      { type: 'debit', bracelet: 'C', timestamp: new Date(NOW - 24 * 3600000 - 3 * 60000).toISOString() },
    ]
    const a = affluence(logs, NOW)
    const enCours = a.find(q => q.enCours)
    expect(enCours.aujourdhui).toBe(2)
    expect(enCours.hier).toBe(1)
    expect(a).toHaveLength(16)
    expect(a[15].aujourdhui).toBeNull()
  })

  it('ventes entre deux instants', () => {
    const logs = [{ type: 'debit', montant: 300, timestamp: at(10) }, { type: 'consigne', montant: 100, timestamp: at(10) }]
    expect(ventesEntre(logs, NOW - 3600000, NOW)).toBe(300)
  })
})
