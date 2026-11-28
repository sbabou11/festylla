import { describe, it, expect } from 'vitest'
const { alertesPour, reglagesAlertes } = require('./alertes.js')

const defaut = reglagesAlertes({})
describe('alertes au titulaire (28/11/2026)', () => {
  it('par défaut : achat et plafond, pas les refus', () => {
    expect(defaut).toEqual({ achat: true, plafond: true, refus: false })
  })
  it('achat : prénom, montant, articles et reste du jour', () => {
    expect(alertesPour(defaut, { type: 'achat', prenom: 'Léa', total: 400, resume: 'Crêpe', reste: 1000, resteAvant: 1400, plafond: 2000 }))
      .toEqual([{ title: 'Léa a payé 4,00 €', body: "Crêpe · reste 10,00 € aujourd'hui" }])
  })
  it('plafond presque atteint : une seule fois, au passage sous 5 €', () => {
    const a = alertesPour(defaut, { type: 'achat', prenom: 'Léa', total: 600, resume: 'Burger', reste: 400, resteAvant: 1000, plafond: 2000 })
    expect(a.map(x => x.title)).toEqual(['Léa a payé 6,00 €', 'Léa approche de son plafond'])
    expect(a[1].body).toBe("Reste 4,00 € aujourd'hui sur 20,00 €")
    expect(alertesPour(defaut, { type: 'achat', prenom: 'Léa', total: 100, reste: 300, resteAvant: 400 }).map(x => x.title)).toEqual(['Léa a payé 1,00 €'])
  })
  it('refus seulement si demandé ; rien si tout est coupé', () => {
    expect(alertesPour(defaut, { type: 'refus', prenom: 'Léa', message: 'Alcool' })).toEqual([])
    expect(alertesPour({ achat: true, plafond: true, refus: true }, { type: 'refus', prenom: 'Léa', message: "« Bière » contient de l'alcool" })[0].title).toBe('Achat refusé pour Léa')
    expect(alertesPour({ achat: false, plafond: false, refus: false }, { type: 'achat', prenom: 'Léa', total: 400, reste: 100, resteAvant: 600 })).toEqual([])
  })
})
