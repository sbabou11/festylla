import { describe, it, expect } from 'vitest'
import { arrondiDe, LIBELLE_ARRONDI } from './dons'

describe('arrondi solidaire', () => {
  it('ce qui manque pour l\'euro supérieur, rien si le total est rond', () => {
    expect(arrondiDe(1240)).toBe(60)
    expect(arrondiDe(1201)).toBe(99)
    expect(arrondiDe(1200)).toBe(0)
    expect(arrondiDe(0)).toBe(0)
    expect(arrondiDe('abc')).toBe(0)
  })
  it('libellé de l\'opération', () => { expect(LIBELLE_ARRONDI).toBe('Arrondi solidaire · ONG Ylla') })
})
