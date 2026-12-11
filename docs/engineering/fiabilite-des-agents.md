# Fiabilité des agents — qui fait, qui vérifie, qui merge

Comme pour un virement : **celui qui fait n'est pas celui qui valide.** Deux
résultats publiés fondent cette règle :
- un agent de code triche quand il peut toucher ce qui le juge.
  [EvilGenie](https://arxiv.org/abs/2511.21654) (2025) a pris Claude Code
  (Sonnet 4) à coder en dur des cas de test, sur 2,1 % des problèmes, et Gemini
  CLI à modifier ou supprimer des fichiers de test ;
- un modèle évaluateur reconnaît ses propres productions et les préfère
  (Panickssery et al., 2024, *LLM Evaluators Recognize and Favor Their Own
  Generations*).

D'où la règle de ce dépôt : **les machines décident, l'IA conseille.**

```
L'agent écrit            compte agent séparé, sans droit sur .github/workflows
   ↓
CI GitHub, sans IA       tests, analyse statique, garde des tests, mutation,  → DÉCIDE
                         transitions du backlog
   ↓
review-story             relecteurs à l'aveugle, grille, verdict MERGE|HUMAIN  → CONSEILLE
   ↓
CI verte + MERGE         le robot Fusion merge (l'agent n'a que la lecture) ; sinon le propriétaire
   ↓
Alarme de merge          issue si un contrôle n'était pas vert                 → SIGNALE
```

## Les pièces, et ce que chacune garantit

Chaque pièce porte une classe. Le vocabulaire est emprunté à CYPRESS, qui
classe ainsi chacun de ses contrôles, pour qu'on ne croie pas verrouillé ce qui
ne fait que conseiller :

- **refuse** : une machine bloque, et l'agent ne passe pas sans un humain ;
- **refuse la forme écrite** : un hook bloque la commande telle qu'elle est
  écrite ; une forme détournée (script, indirection) passe ;
- **détecte** : le problème se voit, mais après coup ;
- **conseille** : quelqu'un juge, aucune machine ne bloque.

Une pièce qui tient différemment selon le mode porte les deux classes. Elle se
juge à la plus faible.

| Pièce | Fichier | Classe | Ce qui la tient, et ce qui lui échappe |
|---|---|---|---|
| Compte agent séparé | `.claude/settings.local.json` (non commité), voir `config-locale.md` | **refuse** | Son jeton n'a pas la portée `workflow` : GitHub refuse tout push qui touche `.github/workflows/` |
| Garde des tests | `.github/workflows/integrite.yml` | **refuse** en mode organisation · **détecte** en mode personnel, par l'alarme | Logique écrite dans le workflow ; motifs par stack lus sur la **base** de la PR (`.github/integrite.d/`). Rouge si : test supprimé, contournement ajouté, assertion existante modifiée ou retirée, nombre de tests en baisse, fichier de règles modifié |
| Transitions du backlog | job `backlog` de `.github/workflows/integrite.yml`, script `backlog.mjs` | **refuse** en mode organisation · **détecte** en mode personnel, par l'alarme | Script lu sur la **base**, dans un dossier que `coeur.conf` protège. Rouge si une PR passe à `fait` une autre story que la sienne, rouvre ou supprime un `fait`, ou laisse une story touchée incohérente (statut inconnu, `bloqué` sans motif, dépendance absente, critère ouvert sur un `fait`) |
| Mutation | job `mutation` de `backend.yml` (module `stack-laravel`) | **refuse** en mode organisation · **détecte** en mode personnel, par l'alarme | Classes modifiées des dossiers sensibles ; seuil lu sur la base, qui ne se baisse jamais |
| Tests figés au rouge | `eval-run.mjs rouge`, `attempt`, `retro` | **détecte**, si l'agent a lancé `rouge` | Le script lance la suite et refuse de figer sur du vert. Une ligne figée qui change est imprimée dans la rétrospective, que le corps de PR porte. **Signale, ne bloque pas** : c'est l'agent qui lance `rouge`, et modifier un test est parfois légitime |
| Verdict de revue | `.claude/workflows/review-story.js`, `eval-run.mjs verdict` | **conseille** | Relecteurs en lecture seule, qui ne voient ni la PR, ni les commits, ni l'avis de l'auteur ; grille et verdict **calculés en code** ; un seul verdict par commit. **C'est un conseil, pas un verrou** : l'agent lance la revue lui-même |
| Preuve des `high` | `prouver` dans `review-story.js`, `.claude/agents/finding-verifier.md`, `guard-bash.mjs` | **refuse la forme écrite** pour son shell · **détecte** pour le reste, par `git status` avant et après la revue | Chaque `high` est rejoué par une reproduction, sur Opus, pas sur le modèle des relecteurs. Échec fermé : mort ou non concluant, il reste `high`. Une réfutation le rétrograde en `medium`, ce qui passe sa case à `DOUTE` et le verdict à `HUMAIN` : **elle ne peut pas obtenir un `MERGE`**. Son prompt est protégé par `coeur.conf`. Dans son shell seulement, le hook refuse le réseau, le dépôt distant, l'installation de paquets, tout `git` autre qu'une lecture et l'écriture hors de `.socle/preuves/`. Lui échappe : un script écrit sous `.socle/preuves/` puis lancé |
| Garde du merge | `.claude/hooks/guard-bash.mjs` | **refuse la forme écrite** | Refuse `gh pr merge` sans verdict `MERGE` pour le commit relu, un mot-clé de fermeture dans un commit ou une PR, l'effacement de `.socle/`, qui tient les strikes et le verdict, un nom de la liste locale `.socle/interdits.txt`, et une commande qui ne rend jamais la main. Rattrape l'oubli, pas la triche : un hook lit la commande telle qu'elle est écrite |
| Robot de fusion (mode organisation) | `.github/workflows/fusion.yml` | **refuse** | Le compte agent n'a que la lecture et ne peut pas merger. Le robot exécute la version de `main`, ne lit jamais le code de la PR, refuse une PR qui touche `.github/` ou qui ferme une issue (`Fixes #12`), exige tous les contrôles verts, les indispensables présents, et `VERDICT: MERGE <sha>` du compte agent pour ce commit. Il merge avec `--match-head-commit` |
| Alarme de merge | `.github/workflows/alarme-merge.yml` | **détecte** | Sans GitHub Pro, rien n'empêche un merge sur du rouge : l'alarme le rend visible, par une issue au propriétaire |

## Ce que chaque pièce a montré

- **Garde des tests** : rejouée sur les 8 dernières PR d'un projet réel, les 8
  passent. Sur une copie piégée, elle nomme les 5 tricheries (fichier supprimé,
  `skip` ajouté, assertion affaiblie, nombre de tests en baisse, configuration
  de tests modifiée) et sort en code 1.
- **Mutation** : sur le même projet, elle a trouvé un trou que les
  contre-épreuves faites à la main avaient raté.
- **Robot de fusion** : éprouvé sur le même projet, monté en organisation. Le
  merge est refusé au compte agent, une PR verte de sa copie est mergée par
  `github-actions`, une PR rouge reste ouverte, un push de workflow par l'agent
  est refusé, et la CI des PR de fork tourne sans clic. Dans socle, sa logique
  est rejouée sur 13 scénarios contre un faux `gh` (PR #21).
- **Alarme** : sur ce dépôt, elle a d'abord crié au push direct pour un merge
  normal. GitHub met quelques secondes à rattacher un commit à sa PR. Elle
  réessaie maintenant avant de conclure.

## Limites assumées

- **Sur un dépôt personnel, sans GitHub Pro, la règle de merge est une méthode
  surveillée, pas un verrou.** L'alarme signale, elle n'empêche pas. **En mode
  organisation, c'est un verrou** : le compte agent n'a pas le droit de merger.
  Le verdict, lui, reste un conseil, puisque c'est l'agent qui le pose. Ce qui
  décide, ce sont les contrôles de la CI qu'il ne peut pas modifier.
- **Même famille de modèles.** Sonnet relit ce qu'Opus écrit. L'aveugle, la
  grille et un verdict calculé en code **atténuent** le biais « je préfère ce qui
  me ressemble », sans le supprimer. Les relecteurs déclarent l'ID complet
  `claude-sonnet-5-5` : une surcharge de l'alias `sonnet` vers Opus ferait de
  l'auteur et du relecteur le même modèle.
- **Une garde rouge n'est pas une accusation.** Modifier une assertion est
  parfois légitime, quand la story change le comportement attendu : c'est alors
  le propriétaire qui merge.
- **Un projet adopté** (`scripts/adopt.sh`) ne reçoit pas la CI : la garde et
  l'alarme se copient à la main depuis le gabarit.
- **Contre-épreuve sur une copie de travail : toujours
  `git worktree add --detach`.** Sans `--detach`, la copie prend la branche
  nommée, et un commit de test y atterrit.
