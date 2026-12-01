import { describe, it, expect } from 'vitest'
import { estErreurReseau, nouvelleCle, CLE_RE } from './reseau'

describe('borne hors réseau (amélioration 8)', () => {
  it('distingue une coupure d\'un refus du serveur', () => {
    expect(estErreurReseau(new TypeError('Failed to fetch'))).toBe(true)
    expect(estErreurReseau({ code: 'unavailable', message: 'x' })).toBe(true)
    expect(estErreurReseau(Object.assign(new Error('Solde insuffisant'), { status: 409 }))).toBe(false)
    expect(estErreurReseau(new Error('Solde insuffisant'))).toBe(false)
    expect(estErreurReseau(null)).toBe(false)
  })
  it('donne une clé unique au bon format', () => {
    const a = nouvelleCle(), b = nouvelleCle()
    expect(CLE_RE.test(a)).toBe(true)
    expect(a).not.toBe(b)
    expect(CLE_RE.test('brn../../x')).toBe(false)
  })
})
