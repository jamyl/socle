# Bien utiliser la méthode

Ce fichier répond à une seule question : **dans telle situation, qu'est-ce que je
tape, et qu'est-ce que j'obtiens ?** Les règles elles-mêmes vivent ailleurs — ce
guide pointe vers elles, il ne les répète pas.

## La chaîne

```text
un requis, un bug  ──>  /cadrer-story  ──>  story « à faire » dans docs/backlog/
                                                  │
                    /deliver-story  <─────────────┘
                          │  branche, plan, TDD, test vu rouge puis vert
                          │  preuve dans l'app (si verifier-app existe)
                          │  revue à quatre nœuds, chaque high exécuté
                          │  /security-review si domaine critique
                          v
       PR avec ses preuves ──> CI verte ──> verdict MERGE : merge squash
                                       └──> verdict HUMAIN : la PR t'attend
                          │
                          v
     JOURNAL.md (ce qui a été livré) · DECISIONS.md (ce qui a été tranché seul)
     LEARNINGS.md (ce qu'on ne refait plus, et ce qui le tient)
```

## Je veux…

| Situation | Je tape | Ce que j'obtiens |
|---|---|---|
| Démarrer un projet depuis le template | `/bootstrap-project` | Vision, stack, règles du domaine, epic E01 |
| Mettre la méthode sur un projet existant | `scripts/adopt.sh`, puis `/adopter-socle` | La méthode, sans rien écraser, et un E01 tiré de ce qui reste à faire |
| Transformer une idée en travail | `/cadrer-story "<le requis>"` | 2 à 5 stories testables, les questions tranchées dans `DECISIONS.md` |
| Faire corriger un bug | `/cadrer-story "défaut : <observé>, <attendu>, <étapes>"` | Une story `défaut` que `/deliver-story` reproduit avant de corriger |
| Livrer la prochaine story | `/deliver-story` (ou `/deliver-story E02`) | Une PR mergée, avec ses preuves dans le corps |
| Livrer tout un epic sans moi | `/loop 10m /deliver-story E01` | Une story par tour, arrêt seul sur `BACKLOG ÉPUISÉ` |
| Prouver les stories dans l'app qui tourne | `/creer-verification`, une fois l'app lancée | Le skill `verifier-app`, prouvé de bout en bout |
| Choisir une architecture difficile | `/dejavu` (module `dejavu` ou installation globale) | Un chemin recommandé, cité, consigné dans `prior-art.md` |
| Trancher une question métier | demander à l'agent `domain-expert` | Des invariants testables, pas une opinion |
| Relire un diff que je n'ai pas écrit | le workflow `review-story` avec `{diffPath, branch, story, epic}`, **sans** `prouver` | La revue à quatre nœuds, en lecture seule de bout en bout |

## Bien formuler un requis

`/cadrer-story` part de ta phrase. Elle a besoin de quatre choses, chacune en une
ligne :

- **Le but** — ce qui manque ou ce qui est faux, pas la solution.
- **Ce qui serait faux** — une valeur, un refus, un écran. « Que ça marche
  mieux » ne se teste pas.
- **Ce que tu sais déjà** — un exemple chiffré, une capture, la date où c'est
  apparu.
- **Les contraintes réelles** — « sans changer l'API publique », « pas de
  nouvelle dépendance ».

Laisse de côté **le comment** et **ta théorie de la cause** : la story décrit un
comportement observable, et le choix technique vit dans `stack.md`.

Pour un bug, ajoute **les étapes pour reproduire**. Sans elles, la story naît
`bloqué` : un défaut qu'on ne sait pas reproduire ne se corrige pas, il se
maquille.

## Pendant la livraison : ce qui se passe sans toi

| Moment | Ce que la méthode fait | Où c'est écrit |
|---|---|---|
| Avant le plan | Lit `LEARNINGS.md` et cite les leçons qui touchent la story | `deliver-story` §1 |
| Story `défaut` | Test qui rejoue le constat, **vu rouge** avant toute ligne de correctif | `deliver-story` §3 |
| Test écrit | `eval-run.mjs rouge` le fige une fois vu rouge : l'affaiblir pour verdir se voit dans la PR | `deliver-story` §3 |
| Un rouge résiste | Pré-vol, deux hypothèses réfutables, deux essais au plus par hypothèse, puis rollback | `exploration-policy.md` |
| Tests verts | Contre-épreuve : le garde retiré, le test doit rougir | `deliver-story` §4 |
| App lançable | Chaque critère rejoué par `verifier-app`, preuve gardée | `deliver-story` §4 |
| Revue | Quatre nœuds en lecture seule, dont `spec` (chaque critère tenu par un test) ; chaque `high` exécuté par `finding-verifier` ; verdict `MERGE` ou `HUMAIN` calculé en code | `review-story.js` |
| Domaine critique | `/security-review`, obligatoire | `CLAUDE.md` |
| Clôture | `eval-run.mjs retro` : essais, impasses, lignes à coller, leçons à encoder | `deliver-story` §5 |
| CI de la PR | Garde des tests, transitions du backlog, et sans `MERGE` pas de merge par l'agent | `fiabilite-des-agents.md` |

Deux hooks tiennent les interdits sans compter sur la bonne volonté de l'agent :
`guard-bash.mjs` refuse notamment un push vers `main`, un push forcé,
`--no-verify`, un merge sans verdict `MERGE` et une commande qui ne rend jamais
la main ; `stop-gate.mjs`, si tu exportes `SOCLE_STOP_GATE=1`, empêche l'agent
de s'arrêter sur un rouge ou un diff non commité. Détail dans
`config-locale.md`, et ce que chaque pièce garantit vraiment dans
`fiabilite-des-agents.md`.

## Lire ce que la revue a trouvé

Le dernier tour de `review-story` rend `approuve`, une liste de findings, et un
**verdict** sur une grille : une case par invariant du domaine, plus `tests`,
`secrets`, et `high réfutés` s'il y en a. `MERGE` seulement si toutes les cases sont `OK` ; sinon `HUMAIN`, et la
PR t'attend avec la grille en commentaire. Avec `prouver: true` — ce que
`/deliver-story` passe toujours sur son propre diff —, chaque `high` porte une
`preuve` :

| Verdict | Lis-le comme |
|---|---|
| `prouve` | Le défaut existe : la commande le montre. Sa reproduction est devenue un test |
| `refute` | Une commande a exercé la ligne citée et montré le bon comportement. Rétrogradé en `medium`, cité dans la PR, verdict `HUMAIN` : **c'est celui à relire**, car un vérificateur peut se tromper de chemin |
| `non_concluant` | Rien n'a pu le trancher : il reste bloquant |

Un relecteur qui ne rend rien n'est pas un relecteur qui n'a rien trouvé : le
workflow le compte comme muet et refuse le tour.

## Après la story : ce que tu relis, et quand

- **La PR** : critères et leurs tests, essais, revue, `/security-review`, et
  selon la story `Reproduction`, `Preuve dans l'app`, `Boucle visuelle`. Une
  section vide ou résumée au lieu d'être collée est un signal.
- **« Comment tu peux le vérifier toi-même »** à la fin du rapport : une commande
  à lancer toi-même, ce que tu dois voir, et comment la faire rougir.
- **`DECISIONS.md`, en fin de cycle** : chaque ligne est une question tranchée
  sans toi, avec l'alternative écartée et le coût du revirement. Date la colonne
  `Validée` de celles que tu gardes : une ligne vide reste à relire.
- **`LEARNINGS.md`** : regarde la colonne `tenu par`. Une leçon qui revient avec
  `tenu par : rien` est une consigne qui a déjà échoué ; `retro` la signale à
  chaque clôture jusqu'à ce qu'un garde la porte.

## Pièges

- **Dicter les étapes au lieu du but.** « Utilise X, puis Y, puis Z » saute ou
  réordonne ce que le skill aurait fait. Nomme un outil seulement pour imposer un
  choix précis.
- **Une durée n'est pas une condition d'arrêt.** « Travaille deux heures » ne se
  vérifie pas ; « jusqu'à ce que E01 soit livré » si.
- **Ajouter une ligne à `LEARNINGS.md` quand l'erreur revient.** C'est la
  deuxième fois que le texte échoue : écris le garde.
- **`prouver` sur un diff écrit par un tiers.** Le vérificateur a un shell ;
  sans `prouver`, la revue reste en lecture seule.
- **Croire un rapport vert sans preuve.** Une affirmation sans commande ni
  sortie n'est pas une vérification — c'est vrai pour l'agent comme pour toi.

## D'où viennent les ajouts récents

La preuve exécutée des findings, les leçons tenues par un garde, la story
`défaut` et `/creer-verification` reprennent des idées de **pstack** (Lauren Tan,
plugin Cursor, licence MIT) : `/interrogate`, `/correct`, le playbook *bug fix*
et `create-verification-skill`. Elles ont été réécrites pour cette méthode, sans
le plugin lui-même : il n'est pas dans la liste blanche de `CLAUDE.md`, il est
pensé d'abord pour Cursor, et certains de ses choix contredisent ceux d'ici —
pas de plan par défaut, par exemple, quand cette méthode en exige un à chaque
story.
