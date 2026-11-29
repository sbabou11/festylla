import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parse } from '@babel/parser'
import { EN_SPECTATEUR, LANGUE, tr, locale } from './spectateur'

// Toutes les phrases littérales passées à tr() dans l'espace spectateur ont leur anglais
const FICHIERS = ['SoldePage', 'spectateur/MesBracelets', 'spectateur/PlanningSpec', 'spectateur/BilanHistorique', 'spectateur/AttenteStands']
function cles(f) {
  const ast = parse(readFileSync(new URL(`../pages/public/${f}.jsx`, import.meta.url), 'utf-8'), { sourceType: 'module', plugins: ['jsx'] })
  const out = []
  const feuilles = (x) => {
    if (x.type === 'StringLiteral') out.push(x.value)
    else if (x.type === 'ConditionalExpression') { feuilles(x.consequent); feuilles(x.alternate) }
    else if (x.type === 'LogicalExpression') { feuilles(x.left); feuilles(x.right) }
  }
  const marche = (n) => {
    if (!n || typeof n.type !== 'string') return
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'tr' && n.arguments[0]) feuilles(n.arguments[0])
    for (const k of Object.keys(n)) {
      if (k === 'loc') continue
      const v = n[k]
      if (Array.isArray(v)) v.forEach(marche); else if (v && typeof v.type === 'string') marche(v)
    }
  }
  marche(ast.program)
  return out
}

describe('espace spectateur en anglais', () => {
  it('chaque texte a sa traduction', () => {
    const manquants = FICHIERS.flatMap(cles).filter(k => !(k in EN_SPECTATEUR))
    expect(manquants).toEqual([])
  })
  it('français par défaut, anglais seulement si choisi', () => {
    LANGUE.code = 'fr'
    expect(tr('Mon solde')).toBe('Mon solde')
    expect(locale()).toBe('fr-FR')
    LANGUE.code = 'en'
    expect(tr('Mon solde')).toBe('My balance')
    expect(tr('{n} opérations', { n: 4 })).toBe('4 transactions')
    expect(locale()).toBe('en-GB')
    LANGUE.code = 'fr'
  })
})
