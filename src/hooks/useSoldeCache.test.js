import { describe, it, expect, beforeEach } from 'vitest'
import { soldeCacheAuDepart } from './useSoldeCache'

const store = {}
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) } }
})

describe('solde caché au départ', () => {
  it('visible par défaut', () => expect(soldeCacheAuDepart()).toBe(false))
  it("garde le dernier choix de l'œil", () => { store['yllacash.solde.cache'] = '1'; expect(soldeCacheAuDepart()).toBe(true) })
  it("caché à l'ouverture même si l'œil était ouvert", () => {
    store['yllacash.solde.cache'] = '0'; store['yllacash.solde.cacherOuverture'] = '1'
    expect(soldeCacheAuDepart()).toBe(true)
  })
})
