import { describe, it, expect } from 'vitest'
import { ticketsReleve, resumeReleve, mediane } from './attente'

const NOW = Date.parse('2027-05-15T21:30:00Z')
const at = (min) => ({ toMillis: () => NOW - min * 60000 })

describe('relevé d\'attente', () => {
  const cmds = [
    { id: 'a', numero: 412, createdAt: at(20), items: [{ standId: 'cuisine' }], remiseStand: { cuisine: at(12) } },
    { id: 'b', numero: 413, createdAt: at(15), items: [{ standId: 'cuisine' }] },
    { id: 'c', numero: 414, createdAt: at(10), items: [{ standId: 'bar' }] },
    { id: 'd', numero: 415, createdAt: at(60), items: [{ standId: 'cuisine' }] },
    { id: 'e', numero: 416, createdAt: at(40), items: [{ standId: 'cuisine' }], remiseStand: { cuisine: at(35) } },
    { id: 'f', numero: 417, createdAt: at(5), status: 'cancelled', items: [{ standId: 'cuisine' }] },
  ]
  it('tickets à remettre (45 min) et remis pendant ce relevé', () => {
    const { aRemettre, remis } = ticketsReleve(cmds, 'cuisine', NOW - 30 * 60000, NOW)
    expect(aRemettre.map(t => t.numero)).toEqual([413])
    expect(remis.map(t => t.numero)).toEqual([412])
  })
  it('médiane affichée à partir de 5 tickets', () => {
    const t = (attente) => ({ imprimeA: 0, remisA: attente * 60000 })
    expect(resumeReleve([t(5), t(7), t(9), t(6)])).toEqual({ nb: 4, mediane: null })
    expect(resumeReleve([t(5), t(7), t(9), t(6), t(30)])).toEqual({ nb: 5, mediane: 7 })
    expect(mediane([4, 1, 3, 2])).toBe(2.5)
  })
})
