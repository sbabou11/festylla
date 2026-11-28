import { describe, it, expect } from 'vitest'
const { gobeletsEnConsigne, gobeletsDuPanier, consigneDuPanier } = require('./consigne.js')
import * as ecran from '../../src/menu/consigne.js'

const menu = new Map([['biere', { ecocup: true }], ['bissap', { ecocup: true }], ['burger', {}]])
const eco = { actif: true, montant: 100 }

describe('gobelets consignés', () => {
  it('gobelets du panier et consigne', () => {
    const g = gobeletsDuPanier([{ id: 'biere', qty: 1 }, { id: 'bissap', qty: 2 }, { id: 'burger', qty: 1 }], menu)
    expect(g).toBe(3)
    expect(consigneDuPanier(eco, g, 1)).toEqual({ nb: 2, montantUnit: 100, total: 200 })
    expect(consigneDuPanier(eco, g, 9)).toEqual({ nb: 0, montantUnit: 100, total: 0 })
    expect(consigneDuPanier({ actif: false, montant: 100 }, g, 0).total).toBe(0)
  })
  it('gobelets encore en consigne', () => {
    expect(gobeletsEnConsigne([{ type: 'consigne', nb: 3 }, { type: 'consigne-retour', nb: 2 }, { type: 'debit', nb: 9 }])).toBe(1)
    expect(gobeletsEnConsigne([{ type: 'consigne-retour', nb: 2 }])).toBe(0)
  })
  it('même calcul à l’écran et au serveur', () => {
    expect(ecran.consigneDuPanier(eco, 3, 1)).toEqual(consigneDuPanier(eco, 3, 1))
    expect(ecran.gobeletsDuPanier([{ id: 'biere', qty: 2 }], menu)).toBe(2)
  })
})
