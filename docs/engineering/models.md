# Politique de modèles

Ce fichier dit **quel modèle tourne où, et pourquoi**. Il existe parce qu'un
modèle non déclaré hérite de celui de la session — le plus cher — et que
personne ne s'en aperçoit avant la facture.

## La règle

| Où | Modèle | Pourquoi |
|---|---|---|
| Les trois agents de la revue (`reviewer`, `security-scanner`, `domain-expert`), et `ui-reviewer` | `claude-sonnet-5-5`, **l'ID complet** | Ils vérifient une **liste de règles explicites** sur un diff borné. La tâche est du contrôle, pas de la conception. L'ID complet, pas l'alias : celui qui relit ne doit pas tourner sur le modèle de celui qui écrit, et une surcharge `ANTHROPIC_DEFAULT_SONNET_MODEL` changerait l'alias sans prévenir. À mettre à jour quand une nouvelle version de Sonnet sort |
| `finding-verifier`, la preuve de la revue | `claude-opus-5-5`, **l'ID complet** | Appelé **seulement** pour un `high`, un par finding. Il conçoit et lance une reproduction : c'est de la conception, pas du contrôle. Et il ne tourne pas sur le modèle des relecteurs dont il juge le finding — deux modèles différents ne ratent pas les mêmes choses. L'ID complet pour la même raison que les relecteurs : une surcharge `ANTHROPIC_DEFAULT_OPUS_MODEL` changerait l'alias `opus` sans prévenir |
| Les agents de stack (`developer`, `dba`, ceux d'un module) | `sonnet` | Ils travaillent sous les règles de `stack.md` et le cycle TDD de `/deliver-story`, qui rattrapent ce qu'ils laissent passer |
| Lectures isolées de `/dejavu` | `haiku` | 12 à 20 appels par run, chacun extrait quatre champs d'un seul résumé. C'est le plus gros poste d'un run et la tâche la plus simple |
| `/security-review` | le modèle de la session | Le seul endroit où le jugement lourd est justifié. C'est aussi le seul gate que `deliver-story` impose sur le domaine critique |
| La session elle-même | ton choix | `/model` en cours de session, `opusplan` pour réserver le modèle fort au mode plan |

**Un agent sans `model:` hérite du modèle de session.** C'est presque toujours une
erreur : il tourne au prix fort sur chaque story, indéfiniment. Tout agent de ce
dépôt déclare le sien.

## Ce qu'un cycle dépense

| Action | Appels d'agent |
|---|---|
| Une revue en fan-out | 4, un par nœud, sur chaque story |
| Sa preuve (`prouver: true`) | **un appel Opus par `high`**, souvent zéro ; chacun lance la suite de tests au moins une fois |
| Une recherche `/dejavu` | environ 18 à 26 : 1 catégorisation, 12 à 20 lectures isolées en `haiku`, 1 notation, 1 regroupement, jusqu'à 3 textes intégraux, 1 convergence |
| `codesearch.py` seul | **zéro** — c'est un script Python, aucun modèle dans la boucle |
| Verdict de merge (le « contrôleur ») | **zéro** de plus : calculé en code sur le dernier tour de revue |
| `eval-run.mjs` (essai, pré-vol, rétro) | **zéro** — du Node sans dépendance ; il exécute tes commandes de test, il n'en juge rien |
| `/loop` | ce qui précède, autant de fois qu'il reste des stories, sans surveillance |

C'est pour ça que la découverte d'architecture utilise `codesearch.py` sur le
choix d'écosystème et réserve le run complet au mécanisme dur : la question
« quel framework » ne vaut pas vingt lectures d'articles, et aucun article n'y
répond.

## Le poste de dépense qu'on ne voit pas

Le plus gros gaspillage n'est pas un modèle trop cher sur un agent : c'est une
boucle qui n'avance pas. Un rouge qui résiste, un agent qui repatche le même
bloc, et chaque tentative relit le contexte, réécrit le fichier, relance la
suite de tests. Quinze essais sur une fausse piste coûtent plus que la story.

`.claude/rules/exploration-policy.md` plafonne à **deux** essais par hypothèse.
Le compte est tenu par `eval-run.mjs`, qui refuse le troisième — et le refus ne
coûte rien du tout, puisqu'il tombe avant l'exécution des tests. C'est la seule
économie de ce dépôt qui ne dégrade aucune capacité.

## Quand monter un agent en `opus`

Un seul cas défendable : **`domain-expert` sur un domaine critique lourd** —
conformité réglementaire, flux financiers, santé — où une règle ratée coûte plus
qu'un run. Change alors la ligne `model:` de `.claude/agents/domain-expert.md`,
et **écris ici pourquoi**. Un surcoût non justifié dans un fichier finit par être
copié dans les autres.

Ne monte jamais `reviewer` ni `security-scanner` : ce qu'ils rateraient est
précisément ce que `/security-review` est là pour attraper, et lui tourne déjà
au modèle de session.

## Le conseiller (advisor) : Opus aux moments qui comptent

Le [conseiller](https://code.claude.com/docs/en/advisor) est un outil expérimental
de Claude Code. Un modèle plus fort, consulté à quelques moments clés, lit **toute
la conversation** et rend un avis. Le modèle de session continue de travailler.
Anthropic l'a mesuré sur SWE-bench Multilingual
([blog du 2026-04-09](https://claude.com/blog/the-advisor-strategy)) : avec Sonnet 4.6 en
modèle principal et Opus en conseiller, +2,7 points et −11,9 % de coût par tâche.

**La paire pour `/deliver-story` : Sonnet en session, Opus en conseiller.**

```
/advisor opus          # ou "advisorModel": "opus" dans ~/.claude/settings.json
```

Le réglage va **sur ton poste**, pas dans le `.claude/settings.json` du projet.
Il fixe un coût, et ce choix revient à chaque personne.

Ce qu'il faut savoir avant de compter dessus :

- **Claude décide quand l'appeler.** Aucun réglage ne force un appel. Socle
  demande trois consultations dans `/deliver-story` : quand le plan est figé, au
  deuxième strike, et avant d'ouvrir la PR. Ce sont des consignes, pas un gate.
- **Il exige l'API Anthropic**, ainsi que la récupération des feature flags.
  `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` ou `DISABLE_TELEMETRY=1` le
  laissent éteint, sans message d'erreur.
- **Les sous-agents en héritent.** Un relecteur `sonnet` peut lui aussi
  consulter Opus, et c'est autant de lectures complètes de sa conversation. Suis
  la dépense d'une revue avec `/usage`.
- ⚠️ **Une surcharge d'alias change tout le tableau ci-dessus.** Avec
  `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-opus-5-5`, chaque `model: sonnet` du
  socle (les agents de stack) tourne sur Opus, et un conseiller Opus n'apporte
  plus rien. Les relecteurs y échappent : ils déclarent l'ID complet. Vérifie le
  bloc `env` de tes réglages avant de lire une facture.

**Pourquoi les relecteurs ne passent pas en `haiku`.** Ils tiennent un gate : un
`high` qu'ils laissent passer coûte plus que ce qu'ils économisent. Haiku reste là
où la tâche est une extraction, c'est-à-dire les lectures isolées de `/dejavu`.
`CLAUDE_CODE_SUBAGENT_MODEL` ne change rien ici : le `model:` déclaré par un agent
passe avant cette variable.

`finding-verifier` est en Opus **par construction**, et c'est le seul de la
revue. Le descendre en Sonnet le ferait juger les findings avec le modèle qui
les a émis, et lui ferait écrire de moins bonnes reproductions — or une
reproduction ratée rend `non_concluant`, qui laisse le `high` bloquant. Le
surcoût est borné par le nombre de `high`, pas par le nombre de stories.
