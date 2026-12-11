export const meta = {
  name: 'review-story',
  description: 'Revue pré-commit en fan-out lecture seule sur le diff d\'une story (qualité, vulns, invariants métier)',
  whenToUse: 'Étape revue de /deliver-story, après tests verts et avant /security-review. args = {diffPath, branch, story, epic, ui?, prouver?}',
  phases: [
    { title: 'Revue', detail: 'reviewer + spec + security-scanner + domain-expert (+ ui-reviewer si ui) en parallèle sur le même diff' },
    { title: 'Preuve', detail: 'si prouver : finding-verifier exécute chaque high, un par un, pour le prouver ou le réfuter', model: 'claude-opus-5-5' },
  ],
}

const PREUVE = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['prouve', 'refute', 'non_concluant'] },
    commande: { type: 'string', description: 'la commande exacte exécutée, vide si rien n\'a pu tourner' },
    sortie: { type: 'string', description: 'ce qu\'elle a imprimé, extrait utile tel quel' },
    attendu: { type: 'string', description: 'ce que la règle violée exigeait qu\'elle imprime' },
  },
  required: ['verdict', 'commande', 'sortie', 'attendu'],
}

const FINDINGS = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string', description: 'chemin relatif au repo' },
          line: { type: 'integer', description: '0 si non localisable' },
          invariant: { type: 'string', description: 'la règle violée, en une clause' },
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          detail: { type: 'string', description: 'ce qui casse, concrètement' },
        },
        required: ['file', 'line', 'invariant', 'severity', 'detail'],
      },
    },
  },
  required: ['findings'],
}

const diffPath = args?.diffPath
const branch = args?.branch ?? '(branche non précisée)'
if (!diffPath) throw new Error('args.diffPath est requis — écrire le diff avec: git diff main...HEAD > <path>')
const story = args?.story
const epic = args?.epic
if (!story || !epic) throw new Error('args.story et args.epic sont requis — l\'identifiant US-XXX et le fichier d\'epic qui porte ses critères')

const contrat = `Lis UNIQUEMENT le fichier de diff ${diffPath} (branche ${branch}). N'ouvre aucun autre fichier du repo sauf pour lever une ambiguïté sur une ligne du diff. Ne modifie rien. Rapporte seulement ce que le diff démontre : pas d'hypothèse sur du code non montré. Dans le champ invariant, recopie la règle de ta liste mot pour mot. Si le diff ne viole rien de ta liste, renvoie une liste vide — un rapport vide est une réponse valide.`

const NOEUDS = [
  {
    label: 'reviewer',
    agentType: 'reviewer',
    lire: 'docs/product/glossaire.md',
    regles: [
      'logique métier hors des contrôleurs (validation -> action/service -> présentation)',
      'états modélisés par des types énumérés + transitions explicites, pas de chaînes libres',
      'pas de logique métier dans la couche de présentation ni dans un écran d\'administration',
      'style et conventions du code existant',
      'classes, tables, routes et tests nommés avec les mots de docs/product/glossaire.md',
    ],
  },
  // L'axe « spec » : le code fait-il ce que la story demande ? Séparé de
  // `reviewer`, qui juge le code ; ici on juge l'écart à la demande. Sans ce
  // nœud, l'agent qui livre coche lui-même ses critères. Même agent, autre
  // consigne. Idée reprise de mattpocock/skills (code-review, axe Spec).
  {
    label: 'spec',
    agentType: 'reviewer',
    lire: epic,
    regles: [
      `chaque critère d'acceptation de ${story} est tenu par un test du diff — sinon high, avec le titre du critère dans invariant`,
      `un test censé tenir un critère qui ne vérifie pas son « Alors » — high`,
      `un comportement du diff que ${story} ne demande pas — medium`,
    ],
  },
  {
    label: 'security-scanner',
    agentType: 'security-scanner',
    regles: [
      'aucun secret ni donnée sensible en clair (base, logs, réponse d\'API non authentifiée)',
      'autorisation présente sur chaque ressource exposée (BOLA/BFLA, IDOR)',
      'validation des entrées, injection SQL, XSS',
      'enveloppe d\'erreur homogène, sans fuite d\'information interne',
    ],
  },
  {
    label: 'domain-expert',
    agentType: 'domain-expert',
    // ⚠️ Rempli au bootstrap depuis les « règles qui coûtent le plus cher à
    // violer » de CLAUDE.md. Une clause par ligne, VÉRIFIABLE sur un diff :
    // « aucun code hors de X n'écrit dans Y » se vérifie, « le code doit être
    // propre » ne se vérifie pas. C'est ce nœud qui attrape ce que ni les
    // conventions ni les vulns ne voient.
    // UNE CHAÎNE PAR RÈGLE, comme les deux nœuds ci-dessus — pas toutes les
    // règles dans une seule chaîne : le nœud reçoit une puce par élément.
    regles: [
      '{{INVARIANTS}}',
    ],
  },
]

// Module frontend-web : un 5e nœud quand le diff touche l'interface, signalé
// par `args.ui`. Sans le module, l'agent `ui-reviewer` n'existe pas : le nœud
// meurt, il est compté muet, et le tour est refusé. Échec fermé, voulu — une
// revue d'interface demandée et absente ne se transforme pas en approbation.
if (args?.ui) {
  NOEUDS.push({
    label: 'ui-reviewer',
    agentType: 'ui-reviewer',
    lire: '.claude/rules/web-interface-guidelines.md',
    regles: [
      'chaque règle de .claude/rules/web-interface-guidelines.md, citée telle qu\'écrite dans le champ invariant',
    ],
  })
}

phase('Revue')

const rapports = await parallel(NOEUDS.map((n) => () =>
  agent(
    `${contrat}${n.lire ? `\n\nSeule lecture permise hors du diff : ${n.lire}.` : ''}\n\nTu vérifies exactement ces règles, et rien d'autre :\n${n.regles.map((r) => `- ${r}`).join('\n')}`,
    { label: n.label, agentType: n.agentType, phase: 'Revue', schema: FINDINGS },
  // ⚠️ `agent()` RÉSOUT à `null` quand le nœud meurt — il ne lève pas. Un
  // `r?.findings ?? []` transformait ce `null` en rapport vide : le nœud mort
  // était compté comme « a répondu, rien à signaler », exactement le contresens
  // que la détection de nœuds muets plus bas est censée empêcher. Le rapport
  // reste `null` jusqu'au filtre, et `muets` le voit.
  ).then((r) => (r ? { noeud: n.label, findings: r.findings ?? [] } : null))
))

const rang = { high: 0, medium: 1, low: 2 }
const vus = new Set()
const findings = []
for (const r of rapports.filter(Boolean)) {
  for (const f of r.findings) {
    const cle = `${f.file}:${f.line}:${f.invariant}`
    if (vus.has(cle)) continue
    vus.add(cle)
    findings.push({ ...f, noeud: r.noeud })
  }
}
findings.sort((a, b) => rang[a.severity] - rang[b.severity])

const muets = NOEUDS.map((n) => n.label).filter((l) => !rapports.some((r) => r?.noeud === l))
if (muets.length) log(`⚠️ nœud(s) sans rapport, couverture incomplète : ${muets.join(', ')}`)

log(`${findings.length} finding(s) après dédup — ${rapports.filter(Boolean).length}/${NOEUDS.length} nœuds ont répondu`)

// Preuve par exécution, idée reprise de /interrogate (pstack) : un `high` lu
// dans un diff est une affirmation tant que rien ne l'a fait tourner.
// Opt-in : sans `prouver`, la revue reste en lecture seule de bout en bout —
// c'est le mode à garder sur un diff écrit par un tiers, car le vérificateur a
// un shell. Un à la fois : ils partagent `.socle/preuves/` et la suite de tests.
// Échec fermé : un vérificateur mort ou non concluant laisse le `high` bloquant.
// Seule une réfutation EXÉCUTÉE le rétrograde, en `medium` et non en silence :
// il reste à corriger au tour 1, se lit dans la PR avec sa commande, et sa
// case de la grille passe à DOUTE — donc HUMAIN : réfuté n'est pas innocenté.
if (args?.prouver) {
  phase('Preuve')
  for (const f of findings.filter((x) => x.severity === 'high')) {
    const v = await agent(
      `Finding à prouver ou à réfuter, sur la branche ${branch} (diff : ${diffPath}) :\n` +
      `- fichier : ${f.file}:${f.line}\n- règle violée : ${f.invariant}\n- détail : ${f.detail}`,
      { label: `preuve:${f.file}:${f.line}`, agentType: 'finding-verifier', phase: 'Preuve', schema: PREUVE },
    )
    f.preuve = v ?? { verdict: 'non_concluant', commande: '', sortie: 'vérificateur sans rapport', attendu: '' }
    if (f.preuve.verdict === 'refute') {
      f.severity = 'medium'
      f.reclasse = 'high → medium : réfuté par exécution, voir preuve'
    }
  }
  const compte = (s) => findings.filter((x) => x.preuve?.verdict === s).length
  log(`preuves : ${compte('prouve')} prouvé(s), ${compte('refute')} réfuté(s), ${compte('non_concluant')} non concluant(s)`)
  findings.sort((a, b) => rang[a.severity] - rang[b.severity])
}

// Le verdict du gate, calculé en code : zéro `high`, aucun nœud muet.
const approuve = muets.length === 0 && !findings.some((f) => f.severity === 'high')
log(approuve ? '✅ tour approuvé' : '⛔ tour refusé : corrige, puis relance la revue sur le nouveau diff')

// Le verdict de merge, calculé en code lui aussi : une case par invariant du
// domaine, plus `tests` (nœud spec) et `secrets` (security-scanner). Un `high`
// donne REFUS, un `medium` DOUTE. MERGE seulement si le tour est approuvé et
// que toutes les cases sont OK : dans le doute, HUMAIN. Le verdict conseille,
// la CI décide (docs/engineering/fiabilite-des-agents.md).
const statut = (fs) => (fs.some((f) => f.severity === 'high') ? 'REFUS' : fs.some((f) => f.severity === 'medium') ? 'DOUTE' : 'OK')
const invariants = NOEUDS.find((n) => n.label === 'domain-expert').regles
const duDomaine = findings.filter((f) => f.noeud === 'domain-expert')
const cases = [
  ...invariants.map((r) => ({ nom: r, noeud: 'domain-expert', fs: duDomaine.filter((f) => f.invariant === r) })),
  // Un finding métier qui ne cite pas une règle mot pour mot ne se perd pas.
  { nom: 'invariants hors grille', noeud: 'domain-expert', fs: duDomaine.filter((f) => !invariants.includes(f.invariant)) },
  { nom: 'tests', noeud: 'spec', fs: findings.filter((f) => f.noeud === 'spec') },
  { nom: 'secrets', noeud: 'security-scanner', fs: findings.filter((f) => f.noeud === 'security-scanner') },
  // Un `high` réfuté, de n'importe quel nœud, garde sa case : réfuté n'est pas
  // innocenté, le merge revient au propriétaire.
  { nom: 'high réfutés', noeud: 'finding-verifier', fs: findings.filter((f) => f.reclasse) },
].filter((c) => !['invariants hors grille', 'high réfutés'].includes(c.nom) || c.fs.length)
  // Un nœud muet n'a rien dit : sa case n'est pas OK, elle est inconnue.
  .map((c) => ({ ...c, statut: muets.includes(c.noeud) ? 'DOUTE' : statut(c.fs) }))
const grille = cases.map((c) => `${c.nom}: ${c.statut} — ${muets.includes(c.noeud) ? `nœud ${c.noeud} muet` : c.fs[0] ? `${c.fs[0].file}:${c.fs[0].line} ${c.fs[0].detail}` : 'rien à signaler'}`)
const verdict = approuve && cases.every((c) => c.statut === 'OK') ? 'MERGE' : 'HUMAIN'
log(`VERDICT: ${verdict}`)
for (const l of grille) log(l)

return { branch, diffPath, approuve, verdict, grille, noeudsMuets: muets, findings }
