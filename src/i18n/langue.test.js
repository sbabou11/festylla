import { describe, it, expect } from 'vitest'
import { nomArticle, descriptionArticle, nomFrancaisSiTraduit, remplir } from './langue'

describe('noms des articles en anglais', () => {
  const yassa = { nom: 'Yassa poulet', nomEn: ' Chicken yassa ', description: 'Poulet, citron', descriptionEn: '' }
  it('nom anglais seulement en anglais et s\'il est rempli', () => {
    expect(nomArticle(yassa, 'fr')).toBe('Yassa poulet')
    expect(nomArticle(yassa, 'en')).toBe('Chicken yassa')
    expect(nomArticle({ nom: 'Mafé' }, 'en')).toBe('Mafé')
  })
  it('composition : le français quand l\'anglais est vide', () => {
    expect(descriptionArticle(yassa, 'en')).toBe('Poulet, citron')
    expect(descriptionArticle({ ...yassa, descriptionEn: 'Chicken, lemon' }, 'en')).toBe('Chicken, lemon')
  })
  it('nom français rappelé sous le nom anglais', () => {
    expect(nomFrancaisSiTraduit(yassa, 'en')).toBe('Yassa poulet')
    expect(nomFrancaisSiTraduit(yassa, 'fr')).toBe('')
    expect(nomFrancaisSiTraduit({ nom: 'Halal' , nomEn: 'Halal' }, 'en')).toBe('')
  })
  it('remplit les valeurs', () => { expect(remplir('{n} items', { n: 2 })).toBe('2 items') })
})
