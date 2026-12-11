// Banc de tests du verdict de review-story. `node --test .claude/workflows/review-story.test.mjs`
//
// Le workflow tourne dans le runtime Workflow de Claude Code, pas sous Node. On
// l'exécute ici avec des nœuds simulés : ce qu'on teste, c'est le gate du tour
// et le verdict de merge calculés en code — jamais ce qu'un modèle répondrait.

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(ICI, 'review-story.js'), 'utf8')
  .replace(/^export const meta/m, 'const meta')
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const workflow = new AsyncFunction('args', 'agent', 'parallel', 'phase', 'log', source)

// `reponses` : label du nœud -> findings, ou `null` pour un nœud mort.
// `verdicts` : `fichier:ligne` -> verdict du vérificateur, ou `null` s'il meurt.
async function lancer (args, reponses, verdicts = {}) {
  const appels = []
  const agent = async (_prompt, opts) => {
    appels.push(opts.agentType)
    if (opts.agentType === 'finding-verifier') {
      return verdicts[opts.label.replace(/^preuve:/, '')] ?? null
    }
    const r = reponses[opts.label]
    return r === null ? null : { findings: r ?? [] }
  }
  const parallel = (thunks) => Promise.all(thunks.map((t) => t()))
  const resultat = await workflow({ diffPath: '/tmp/x.diff', branch: 'us-1', story: 'US-001', epic: 'docs/backlog/E01.md', ...args }, agent, parallel, () => {}, () => {})
  return { ...resultat, appels }
}

const high = { file: 'app/a.php', line: 12, invariant: 'autorisation sur chaque ressource', severity: 'high', detail: 'IDOR' }
const preuve = (verdict) => ({ verdict, commande: 'php artisan test .socle/preuves/A.php', sortie: '…', attendu: '403' })
const caseSecrets = (r) => r.grille.find((l) => l.startsWith('secrets:'))

test('rien à signaler : tour approuvé, MERGE', async () => {
  const r = await lancer({ prouver: true }, {})
  assert.equal(r.approuve, true)
  assert.equal(r.verdict, 'MERGE')
  assert.ok(!r.appels.includes('finding-verifier'))
})

test('sans prouver : aucun vérificateur, un high bloque', async () => {
  const r = await lancer({}, { 'security-scanner': [high] })
  assert.equal(r.approuve, false)
  assert.ok(!r.appels.includes('finding-verifier'))
})

test('un nœud mort refuse le tour, même sans finding', async () => {
  const r = await lancer({}, { reviewer: null })
  assert.equal(r.approuve, false)
  assert.deepEqual(r.noeudsMuets, ['reviewer'])
})

test('prouvé : le high reste bloquant et porte sa commande', async () => {
  const r = await lancer({ prouver: true }, { 'security-scanner': [high] }, { 'app/a.php:12': preuve('prouve') })
  assert.equal(r.approuve, false)
  assert.equal(r.findings[0].severity, 'high')
  assert.match(r.findings[0].preuve.commande, /preuves/)
  assert.equal(r.verdict, 'HUMAIN')
  assert.match(caseSecrets(r), /^secrets: REFUS/)
})

test('réfuté par exécution : rétrogradé en medium, le tour passe, mais pas le merge seul', async () => {
  const r = await lancer({ prouver: true }, { 'security-scanner': [high] }, { 'app/a.php:12': preuve('refute') })
  assert.equal(r.approuve, true)
  assert.equal(r.findings.length, 1)
  assert.equal(r.findings[0].severity, 'medium')
  assert.match(r.findings[0].reclasse, /réfuté/)
  assert.equal(r.verdict, 'HUMAIN')
  assert.match(caseSecrets(r), /^secrets: DOUTE/)
})

test('non concluant : le high reste bloquant', async () => {
  const r = await lancer({ prouver: true }, { 'security-scanner': [high] }, { 'app/a.php:12': preuve('non_concluant') })
  assert.equal(r.approuve, false)
  assert.equal(r.findings[0].severity, 'high')
  assert.equal(r.verdict, 'HUMAIN')
})

test('vérificateur mort : échec fermé, le high reste bloquant', async () => {
  const r = await lancer({ prouver: true }, { 'security-scanner': [high] })
  assert.equal(r.approuve, false)
  assert.equal(r.findings[0].preuve.verdict, 'non_concluant')
  assert.equal(r.verdict, 'HUMAIN')
})

test('seuls les high passent au vérificateur', async () => {
  const medium = { ...high, line: 40, severity: 'medium' }
  const r = await lancer({ prouver: true }, { reviewer: [medium], 'security-scanner': [high] }, { 'app/a.php:12': preuve('prouve') })
  assert.equal(r.appels.filter((a) => a === 'finding-verifier').length, 1)
})

test('réfuté sur un nœud hors grille : HUMAIN quand même, réfuté n\'est pas innocenté', async () => {
  const conv = { ...high, invariant: 'style et conventions du code existant' }
  const r = await lancer({ prouver: true }, { reviewer: [conv] }, { 'app/a.php:12': preuve('refute') })
  assert.equal(r.approuve, true)
  assert.equal(r.verdict, 'HUMAIN')
  assert.ok(r.grille.some((l) => /^high réfutés: DOUTE/.test(l)))
})
