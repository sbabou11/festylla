import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { niveauDe, ticketsParStand, attentePublique } = require('./attente')

const NOW = Date.parse('2027-05-15T21:30:00Z')
const iso = (min) => new Date(NOW - min * 60000).toISOString()

describe('attente au stand (serveur)', () => {
  it('compte un ticket par stand et par commande, sans les annulées', () => {
    const cmds = [
      { items: [{ standId: 'bar' }, { standId: 'bar' }, { standId: 'cuisine' }] },
      { items: [{ standId: 'bar' }] },
      { status: 'cancelled', items: [{ standId: 'bar' }] },
      { items: [{ nom: 'sans stand' }] },
    ]
    expect(ticketsParStand(cmds)).toEqual({ bar: 2, cuisine: 1 })
  })
  it('niveaux d\'affluence', () => {
    expect([niveauDe(1), niveauDe(5), niveauDe(14), niveauDe(15)]).toEqual(['calme', 'anime', 'anime', 'tres'])
  })
  it('relevé d\'au moins 5 tickets de moins d\'une heure, sinon niveau', () => {
    const releves = {
      bar: { mediane: 6.4, nb: 12, mesureA: iso(50) },
      cuisine: { mediane: 9, nb: 4, mesureA: iso(5) },
      crepes: { mediane: 11, nb: 8, mesureA: iso(61) },
      chap: { mediane: 3, nb: 6, mesureA: { toMillis: () => NOW - 60000 } },
    }
    const r = attentePublique({ releves, comptes: { bar: 20, cuisine: 7, crepes: 2 }, now: NOW })
    expect(r.bar).toEqual({ mediane: 6, mesureA: iso(50) })
    expect(r.cuisine).toEqual({ niveau: 'anime' })
    expect(r.crepes).toEqual({ niveau: 'calme' })
    expect(r.chap.mediane).toBe(3)
  })
})
