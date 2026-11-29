import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { EN_BORNE, LANGUE, tr } from './borne'
import { labelAllergene, ALLERGENES_UE } from '../utils/allergenes'
import { REGIMES, MENTION_INDICATIVE } from '../menu/regimes'

// Toutes les phrases littérales passées à tr() à la borne ont leur anglais
const cles = (fichier) => {
  const src = readFileSync(new URL(fichier, import.meta.url), 'utf-8')
  return [...src.matchAll(/\btr\(\s*(?:[\w.?\s>]+\?\s*)?(['"])((?:\.|(?!\1).)*)\1/g)].map(m => m[2].replace(/\'/g, "'"))
}

describe('borne en anglais', () => {
  it('chaque texte de la borne a sa traduction', () => {
    const manquants = [...cles('../pages/public/Borne.jsx'), ...cles('../pages/public/borne/BorneImprimante.jsx')]
      .filter(k => !(k in EN_BORNE))
    expect(manquants).toEqual([])
  })
  it('français par défaut, anglais seulement si choisi, avec les valeurs', () => {
    LANGUE.code = 'fr'
    expect(tr('Toucher pour commencer')).toBe('Toucher pour commencer')
    LANGUE.code = 'en'
    expect(tr('Toucher pour commencer')).toBe('Touch to start')
    expect(tr('{n} articles', { n: 3 })).toBe('3 items')
    expect(tr('Texte absent de la table')).toBe('Texte absent de la table')
    expect(tr(MENTION_INDICATIVE)).toMatch(/^Guidance only/)
    LANGUE.code = 'fr'
  })
  it('allergènes et régimes ont leur nom anglais', () => {
    expect(ALLERGENES_UE.every(a => a.labelEn)).toBe(true)
    expect(labelAllergene('arachides', 'en')).toBe('Peanuts')
    expect(labelAllergene('arachides')).toBe('Arachides')
    expect(REGIMES.every(r => r.labelEn && r.courtEn)).toBe(true)
  })
})
