import { describe, it, expect } from 'vitest'
import { seuilAlerteDe } from './seuilAlerte'

describe('seuilAlerteDe', () => {
  it('respecte un seuil à 0', () => expect(seuilAlerteDe({ seuilAlerte: 0 })).toBe(0))
  it('respecte un seuil saisi', () => expect(seuilAlerteDe({ seuilAlerte: 3 })).toBe(3))
  it('lit un seuil écrit en texte', () => expect(seuilAlerteDe({ seuilAlerte: '5' })).toBe(5))
  it('prend 10 sans seuil saisi', () => {
    expect(seuilAlerteDe({})).toBe(10)
    expect(seuilAlerteDe({ seuilAlerte: null })).toBe(10)
    expect(seuilAlerteDe({ seuilAlerte: '' })).toBe(10)
    expect(seuilAlerteDe({ seuilAlerte: 'abc' })).toBe(10)
    expect(seuilAlerteDe({ seuilAlerte: -2 })).toBe(10)
  })
  it('accepte un autre seuil par défaut', () => expect(seuilAlerteDe({}, 25)).toBe(25))
})
