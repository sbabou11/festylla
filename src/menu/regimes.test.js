import { describe, it, expect } from 'vitest'
import { regimesDe, passeFiltres, nbFiltres } from './regimes'

describe('filtres alimentaires', () => {
  const accras = { nom: 'Accras', vegan: true, allergenes: ['gluten'] }
  const mafe = { nom: 'Mafé', halal: true, halalCertificateur: 'AVS', allergenes: ['arachides'] }
  const yassa = { nom: 'Yassa', halal: true, halalCertificateur: '', allergenes: [] }

  it('un végan est aussi végétarien', () => {
    expect(regimesDe(accras)).toEqual(['vege', 'vegan'])
  })
  it('halal dès que la case est cochée, avec ou sans certificateur', () => {
    expect(regimesDe(mafe)).toContain('halal')
    expect(regimesDe(yassa)).toContain('halal')
    expect(regimesDe({ nom: 'Thiéboudienne', halal: false, halalCertificateur: 'AVS' })).not.toContain('halal')
  })
  it('sans filtre, tout passe', () => {
    expect(passeFiltres(yassa, { regimes: [], sans: [] })).toBe(true)
  })
  it('filtre régime et allergènes', () => {
    expect(passeFiltres(accras, { regimes: ['vege'], sans: [] })).toBe(true)
    expect(passeFiltres(mafe, { regimes: ['vege'], sans: [] })).toBe(false)
    expect(passeFiltres(mafe, { regimes: [], sans: ['arachides'] })).toBe(false)
    expect(passeFiltres(accras, { regimes: [], sans: ['arachides'] })).toBe(true)
    expect(passeFiltres(yassa, { regimes: ['halal'], sans: [] })).toBe(true)
    expect(passeFiltres(accras, { regimes: ['halal'], sans: [] })).toBe(false)
  })
  it('compte les filtres', () => {
    expect(nbFiltres({ regimes: ['vege'], sans: ['lait', 'gluten'] })).toBe(3)
  })
})
