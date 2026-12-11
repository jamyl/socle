---
name: deliver-story
description: Livre la prochaine user story actionnable du backlog (docs/backlog/) en TDD, met à jour son statut et le journal de bord. Une story par exécution — conçu pour tourner en boucle via /loop.
allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs *), Bash(${CLAUDE_SKILL_DIR}/scripts/backlog.mjs *)
---

# Livrer la prochaine story du backlog

Tu livres **exactement une user story** par exécution, de bout en bout. Tout
l'état vit dans les fichiers (statuts du backlog, `JOURNAL.md`, git) — ne
suppose aucun contexte d'une itération précédente hors de ces fichiers.

## 1. Sélection de la story

1. Lis `docs/backlog/JOURNAL.md` (s'il existe) : contexte des itérations passées,
   story annoncée comme suivante, blocages connus. Puis
   `docs/backlog/LEARNINGS.md` : ce qu'on ne refait plus. Une leçon qui touche
   la story choisie **se cite dans le plan**, comme le pré-vol. Puis
   `docs/product/glossaire.md` : classes, tables, routes et tests prennent ses
   mots tels quels.
2. La **source unique d'ordonnancement est le graphe des dépendances** (« Dépend
   de » de chaque story), pas une liste figée. Balaie **tous** les epics dans
   l'ordre indicatif de la roadmap `docs/backlog/README.md` et prends la
   **première story `à faire` dont toutes les dépendances sont `fait`**, et qui
   n'est pas **en revue**. Une story est en revue quand une PR ouverte porte sa
   branche (`us-xxx-*`) : elle attend la CI ou le propriétaire, et la reprendre
   referait le travail. Ce statut ne s'écrit pas, il se lit :

   ```bash
   gh pr list --state open --json headRefName --jq '.[].headRefName'   # -R <org>/<dépôt> en mode organisation
   ```

   Si `gh` ne répond pas, dis-le et ne livre rien : sans cette liste, tu ne
   sais pas ce qui est déjà livré. La roadmap
   n'est qu'un ordre de préférence : une story dont une dépendance vit dans un epic
   plus loin est simplement sautée puis redevient candidate quand sa dépendance est
   livrée — aucune exception codée en dur n'est nécessaire.
3. **Périmètre optionnel** : si des arguments sont passés (ex. `/deliver-story E01
   E02`), restreins le balayage à ces epics. Les dépendances **hors** périmètre
   comptent quand même : une story dont une dépendance n'est pas `fait` est sautée,
   même si cette dépendance vit ailleurs. Sans argument, le périmètre est le
   backlog entier.
4. Si la story exige une action humaine ou externe — création de compte chez un
   tiers, clé d'API, avis juridique, arbitrage business, installation d'un
   outil non automatisable, secret de production — passe son statut à
   `bloqué (motif précis)`, note ce qui est attendu de l'utilisateur, et prends
   la story actionnable suivante.
5. Une question qui surgit **en cours de livraison** et que tu pourrais trancher
   seul ne s'arrête pas : tranche sur la recommandation, applique, et écris la
   ligne dans `docs/backlog/DECISIONS.md` — même règle que `/cadrer-story`. Ce
   qui bloque, c'est ce que tu ne *peux* pas trancher, pas ce que tu préférerais
   faire valider.

## 2. Garde-fous (non négociables)

- Applique `docs/engineering/stack.md` (règles d'architecture) et
  `docs/engineering/testing-strategy.md` (niveau de test requis) à la lettre.
- Suite de tests rouge AVANT de commencer → ne livre rien : répare si c'est
  évident, sinon journalise le problème et termine l'itération là-dessus.
- Jamais de déploiement production, jamais de dépense, jamais de secret réel :
  sandbox, fakes et interfaces mockées uniquement.
- Story estimée XL ou manifestement trop grosse pour une itération : découpe-la
  en sous-stories (US-XXXa, US-XXXb…) dans le fichier d'epic, livre la première.
- **`.claude/rules/exploration-policy.md` s'applique dès qu'un rouge résiste** :
  deux strikes puis rollback et autre hypothèse, pré-vol sur les essais passés,
  aucun test contourné. Le garde est tenu par un script, pas par ta bonne
  volonté.
- **Story mal cadrée → `/cadrer-story` d'abord.** Un critère d'acceptation sans
  *Quand* ni *Alors*, ou qui nomme une bibliothèque plutôt qu'un comportement
  observable, n'est pas livrable tel quel : repasse la story par
  `/cadrer-story`, puis livre. Ne s'applique **pas** aux critères déjà `fait` —
  ils ne se réécrivent pas.

## 3. Implémentation

- **Ouvre une branche AVANT d'écrire quoi que ce soit** :
  `git checkout -b us-XXX-<slug-court>` depuis un `main` à jour. Jamais de
  travail directement sur `main`.
- Plan bref (3-5 lignes) en début d'itération : **l'approche retenue et
  l'alternative la plus proche**, en une ligne chacune. Puis TDD : pour chaque
  critère d'acceptation, test qui échoue → code → vert. Le test écrit, et
  avant le code :

  ```bash
  ${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs rouge US-XXX
  ```

  Il lance la suite, refuse si elle est verte, et fige les fichiers de test
  modifiés depuis `main`. Ajouter un cas reste permis. Une ligne figée qui
  change ou disparaît est signalée par `attempt`, et par `retro`, donc dans le
  corps de la PR. La garde de la CI ne voit que les tests déjà sur `main` :
  celui-ci, écrit dans la story, n'a que ce filet.
- **Conseiller configuré** (`/advisor`, voir `docs/engineering/models.md`) :
  consulte-le à trois moments, pas plus. D'abord quand le plan est figé, ensuite au
  deuxième strike d'une hypothèse, enfin avant d'ouvrir la PR. Sans conseiller,
  ignore cette ligne.
- **Un scénario = un test portant son titre.** Quand le critère porte un titre en
  gras suivi d'un *Étant donné / Quand / Alors* (gabarit de `/cadrer-story`), le
  test reprend ce titre mot pour mot : le lien entre le critère et sa preuve se
  lit alors sans interprétation.
- Coche `[x]` chaque critère couvert dans le fichier d'epic, au fur et à mesure.

### Story de type `défaut` : reproduire d'abord

Une story `**Type** : défaut` (gabarit de `/cadrer-story`) ne se livre pas comme
une fonctionnalité. Idée reprise du playbook *bug fix* de pstack.

1. **Reproduis le constat avant d'écrire une ligne de correctif** : un test qui
   rejoue les étapes du `Constat` et rougit sur le symptôme décrit. Sur le code
   **non modifié**, `eval-run.mjs rouge US-XXX` le voit rougir et le fige ; garde
   sa sortie rouge — elle va dans la PR. Un
   défaut qui ne se reproduit pas ne se corrige pas : resserre les conditions ou
   instrumente jusqu'à ce qu'il apparaisse, sinon passe la story `bloqué` avec ce
   qui manque pour le reproduire.
2. **Cherche le premier endroit où le système a dévié**, pas l'endroit où le
   symptôme se voit. Un garde posé sur le symptôme n'est un correctif que si
   l'état qu'il intercepte est légitime.
3. **Le plus petit correctif que la preuve justifie.** Ce qu'une hypothèse
   réfutée a motivé se retire avec elle — c'est le rollback de
   `.claude/rules/exploration-policy.md`, et il vaut ici aussi.
4. **Commite le test rouge avant le correctif**, en deux commits : la PR montre
   alors le défaut, puis sa disparition.

### Quand un test reste rouge

Un rouge qui devient vert à la première implémentation, c'est le cas nominal :
rien de plus à faire. Cette sous-section ne concerne que le rouge **qui
résiste** — celui où une boucle laissée à elle-même patche le même bloc jusqu'à
épuisement du budget. La règle complète est dans
`.claude/rules/exploration-policy.md`.

**1. Pré-vol, avant d'écrire une seule ligne de correction.**

```bash
${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs preflight US-XXX
```

Il imprime les hypothèses déjà mortes, pourquoi, et les signatures d'échec déjà
vues. **Cite cette sortie dans ton plan de correction.** Sans cache, la mémoire
d'une itération ne survit pas à la suivante et tu réessaieras ce qui a déjà
échoué.

**2. Réduis le rouge à une commande, avant toute hypothèse.** La plus petite
commande qui échoue sur **ce symptôme exact** — pas sur une erreur voisine —, en
quelques secondes, avec le même verdict à chaque exécution. Un test d'intégration
qui casse loin de la cause se double d'un test plus étroit. Puis retire un
élément à la fois (entrée, appel, configuration) tant que la commande reste
rouge : ce qui reste est la cause à expliquer. Lance-la une fois et garde sa
sortie : c'est elle que chaque hypothèse devra faire passer au vert. Sans cette
commande, une hypothèse se réfute contre le mauvais bug.

Un log de débogage porte un préfixe unique (`[DEBUG-a4f2]`) : un seul `grep` les
retire tous avant le commit.

**3. Nomme deux ou trois hypothèses**, et pour chacune **ce qui la réfuterait** :

```
H1 : la valeur lue vient du cache, périmée depuis l'écriture précédente
     → réfutée si l'erreur survient aussi avec le cache vidé
H2 : la transaction n'est pas encore commitée quand le job la lit
     → réfutée si l'erreur survient aussi en exécution synchrone
```

Une hypothèse sans réfutation possible n'est pas une hypothèse, c'est une
intuition : elle ne se testera jamais.

**4. Implémente H1 seule**, puis mesure :

```bash
${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs attempt US-XXX --hypothesis "H1 : …"
```

Le script exécute les commandes de `stack.md` §5, note les trois dimensions
(secrets, tests, analyse statique), consigne l'essai dans `.socle/runs/` et
imprime **une décision** :

| Décision | Ce que tu fais |
|---|---|
| `continuer` | Le score a progressé. Un ajustement, puis `attempt` à nouveau |
| `pivoter` | `git restore .`, puis `attempt --hypothesis "H1 : …" --abandon "pourquoi H1 était fausse"`, puis H2 |
| `terminé` | Tout est vert. Reprends le cycle en §4 |

**Jamais un troisième essai sur la même hypothèse.** Le script sort en code 3
sans rien exécuter : le rollback et l'abandon écrit sont la seule sortie. Ce
n'est pas une punition, c'est ce qui t'évite quinze essais sur une fausse piste.

⚠️ Si le script signale « arbre de travail IDENTIQUE à l'essai n », tu as
relancé sans rien changer. Ce n'est pas un essai, c'est une boucle.

## 4. Vérification

- Exécute réellement les commandes de test, de formatage et d'analyse statique
  déclarées dans `docs/engineering/stack.md`, et rapporte leur **sortie réelle**.
  Jamais « devrait passer ».
- **Un essai final consigné vaut cette exécution** :
  `${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs attempt US-XXX --hypothesis "…"`
  lance ces mêmes commandes, imprime leur sortie et la garde. Cite-la telle
  quelle — ne relance pas la suite à la main pour produire une seconde sortie,
  ce serait deux mesures dont une seule est tracée.
- **Une dimension « non mesuré » n'est pas verte.** Si le script dit que la
  commande de test est encore à compléter dans `stack.md` §5, la story n'est pas
  livrable : la remplir est du travail, pas une formalité.
- Story touchant un **domaine critique déclaré dans `CLAUDE.md`** (celui qui
  porte les règles les plus chères à violer) ou une migration de données : lance
  aussi `/security-review` et corrige les findings avant de clôturer.
- Tests verts = condition absolue du passage à `fait`.
- **Story avec `Référence visuelle`** (module `frontend-web`) : la boucle
  visuelle, après les tests verts. Capture Playwright de l'écran livré, dans
  l'état décrit par la story ; lecture de la capture **et** de la référence ;
  liste de chaque écart avec sa position et sa sévérité ; correction ;
  nouvelle capture. On s'arrête quand plus aucun écart corrigeable en code ne
  reste — pas quand « ça ressemble ». Si les deux images ne montrent pas le même
  état (données, onglet, taille d'écran), la comparaison ne vaut rien : refais la
  capture avant de juger. Les gates `npm run gates` ne remplacent pas cette
  étape : elles voient un pixel qui bouge, pas un écran qui ne ressemble pas à
  la maquette.
- **Preuve dans l'app qui tourne**, si `.claude/skills/verifier-app/SKILL.md`
  existe : lance l'app par ce skill, rejoue chaque critère observable de la
  story comme un utilisateur, et garde la preuve (capture, sortie, ligne en
  base) à l'endroit qu'il nomme. S'il n'existe pas et que l'app se lance déjà,
  dis-le dans le rapport : `/creer-verification` le génère en une passe.

### Revue en fan-out (avant `/security-review`)

Une fois les tests verts, exporte le diff et lance la revue parallèle :

```bash
git diff main...HEAD > /tmp/us-XXX.diff
```

puis le workflow `review-story` avec
`{diffPath: "/tmp/us-XXX.diff", branch: "<branche>", story: "US-XXX", epic: "docs/backlog/<fichier d'epic>", prouver: true}`.
Quatre nœuds **en lecture seule** lisent le même diff sans se lire entre eux —
`reviewer` (conventions), `spec` (chaque critère de la story tenu par un test,
rien de non demandé), `security-scanner` (vulns), `domain-expert` (invariants
métier) — et leurs findings sont dédupliqués en code. `spec` est ce qui empêche
de cocher soi-même ses propres critères.

**`prouver: true` fait exécuter chaque `high`.** L'agent `finding-verifier`,
sur un autre modèle que les relecteurs, écrit une reproduction sous
`.socle/preuves/` et la lance. Un finding lu dans un diff reste une affirmation
tant que rien ne l'a fait tourner :

| Verdict | Effet sur le gate |
|---|---|
| `prouve` | reste `high` ; **sa reproduction devient le test de non-régression** du correctif |
| `refute` | rétrogradé en `medium`, avec la commande qui le réfute — à lire, et à citer dans la PR. Sa case de la grille passe à `DOUTE` : le verdict sera `HUMAIN` |
| `non_concluant`, ou vérificateur muet | reste `high` : échec fermé |

Le vérificateur a un shell. **Sur un diff que ni toi ni un agent du projet
n'avez écrit, n'ajoute pas `prouver`** : la revue reste alors en lecture seule
de bout en bout. `guard-bash.mjs` borne ce shell sous ses formes écrites ; un
script lancé lui échappe. La revue ne doit donc rien changer à l'arbre, et tu le
vérifies :

```bash
git status --porcelain > /tmp/us-XXX.avant      # avant la revue
git status --porcelain | diff /tmp/us-XXX.avant -   # après : aucune ligne
```

Une ligne de différence : arrête, restaure (`git restore` sur ces fichiers), et
traite le `high` comme `non_concluant`.

**Diff d'interface, module `frontend-web` présent** (`e2e/routes.json` existe, et
le diff touche du HTML, du CSS, un composant ou un template) : ajoute
`ui: true`. Un cinquième nœud, `ui-reviewer`, relit le diff contre
`.claude/rules/web-interface-guidelines.md`. Sans le module, ne passe pas
`ui: true` : le nœud serait muet et le tour refusé.

C'est un **gate à deux tours**, comme la gate de revue de Shopify Helix : un
finding se corrige, puis on relit le correctif.

1. **Tour 1.** Corrige chaque finding `high` et `medium` — un commit séparé par
   correctif (`.claude/rules/git-operations.md`) —, puis relance la suite de
   tests avec `eval-run.mjs attempt`. Un `high` prouvé se corrige en TDD à
   partir de sa reproduction : elle entre dans la suite comme test, rougit,
   puis verdit avec le correctif.
2. **Tour 2.** Ré-exporte le diff et relance `review-story` dessus. Un correctif
   de revue est du code écrit vite : c'est celui qu'il faut relire.
3. **La PR s'ouvre** sur un tour qui rend `approuve: true` — **zéro `high`** et
   **aucun nœud muet**, calculé en code par le workflow.
   Les `low` restants vont dans le corps de la PR, en suivi.
   **Consigne le verdict de ce dernier tour** sur le commit qu'il a relu :

   ```bash
   ${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs verdict US-XXX --verdict <MERGE|HUMAIN>
   ```

   Le workflow rend `verdict` et `grille` : une case par invariant du domaine,
   plus `tests` et `secrets`, et `high réfutés` s'il y en a. Il ne rend MERGE que si toutes les cases sont OK.
   **Une seule revue par commit** : le script refuse un second verdict sur le
   même HEAD, et relancer pour obtenir l'autre réponse est le contournement
   qu'il bloque.
4. **Encore un `high` après le tour 2 : arrêt.** Rapport à l'humain, pas de
   troisième tour. Un défaut qui survit à deux corrections est un problème de
   conception, pas de correctif — même logique que les deux strikes.

Le gate ne remplace ni les tests, ni `/security-review`, qui restent
souverains. Si un nœud ne rend pas de rapport, le workflow le signale : la
couverture est incomplète, ne le lis pas comme « rien à signaler ».

Quand un run déraille, attribue l'échec à **un** nœud (son prompt, ses outils,
son contrat d'entrée) et ne corrige que celui-là.

**Fais échouer tes propres tests avant de les présenter comme une preuve.**
Retire le garde, le verrou ou le correctif qu'ils prétendent couvrir, relance,
**constate le rouge**, restaure. Une vérification qui reste verte ne prouve rien
— et vaut moins que rien, car on cessera de la regarder.

Les huit motifs ci-dessous ont tous été rencontrés en vrai, en deux jours, sur un
projet livré selon cette méthode. Ils ne dépendent pas du langage :

1. **Tautologie** — comparer la sortie d'un générateur à son entrée.
2. **`throws` à deux appels** — le premier lève, le second n'est jamais
   atteint. Isole **un seul** appel par assertion d'exception.
3. **Échec trop tôt** — l'exception survient avant la ligne censée être testée.
4. **Mise en scène absente** — le test ne crée jamais la condition qu'il décrit
   (aucune ligne dans l'état attendu, processus qui ne courent pas vraiment en
   parallèle).
5. **Mauvais environnement** — vérifier sur une base fraîche un défaut qui
   n'existe que sur une base **qui vit**. Ce contrôle-là appartient à une
   commande d'intégrité, pas à la suite de tests.
6. **Course calée sur des temporisations** — un test de concurrence dont
   l'ordre dépend de `sleep` passe là où on l'a écrit et ment sur une machine
   plus lente (un runner CI à deux cœurs sérialise ce qui collisionnait en
   local). Ce qui doit être ordonné l'est par un **signal**, pas par une durée.
7. **Preuve de durée pour un verrou** — mesurer qu'une opération a attendu ne
   dit pas *quel* verrou l'a fait attendre. Prouver l'**ordre**, pas la durée.
8. **Le garde retiré est doublé ailleurs** — la contre-épreuve reste verte non
   parce que le test est bon, mais parce qu'une autre couche produit le même
   résultat. Vécu : renommer un trigger de chaînage pour le faire passer AVANT
   l'horodatage ne cassait rien, la colonne portant `DEFAULT now()` et `now()`
   valant l'instant de la transaction. Quand une contre-épreuve reste verte,
   chercher **qui d'autre** fournit la valeur avant de conclure quoi que ce soit
   sur le test.

Et un piège d'**environnement**, pas de test — l'exemple est PostgreSQL, la
classe de défaut est universelle : insérer en masse dans une transaction
ouverte (ce que fait un rollback-par-test), c'est insérer des lignes que le
collecteur de statistiques ne voit pas. Un `ANALYZE` d'autovacuum qui passe
pendant ce temps voit les pages sans voir les lignes et enregistre
`reltuples = 0` sur une table de plusieurs Mo — le planificateur la croit vide
et choisit un plan catastrophique. Diagnostic : `reltuples` nul avec `relpages`
élevé dans `pg_class`. Correctif : `ANALYZE` explicite après le chargement.
**Le réflexe à garder** : quand une mesure de performance est absurde, soupçonner
les statistiques du moteur avant de soupçonner le code.

Avant d'écrire « c'est couvert », réponds à : *« que devrait voir ce test pour
devenir rouge ? »* Si la réponse n'est pas immédiate et concrète, il ne couvre
rien.

## 5. Clôture — par pull request

- Statut de la story → `fait` dans le fichier d'epic ; tout écart entre le livré
  et le prévu est noté sous la story. Puis
  `${CLAUDE_SKILL_DIR}/scripts/backlog.mjs check` : aucun critère ouvert, aucune
  dépendance qui ne soit pas `fait`. La CI rejoue ce contrôle sur la PR, et
  vérifie en plus que seule ta story passe à `fait`.
- **Rétrospective**, avant d'écrire la ligne de journal :

  ```bash
  ${CLAUDE_SKILL_DIR}/scripts/eval-run.mjs retro US-XXX
  ```

  Elle donne le nombre d'essais, le ratio essais/réussite, les hypothèses
  abandonnées avec la raison **que tu avais écrite**, et les impasses
  rencontrées deux fois ou plus. Elle imprime aussi les deux lignes à coller,
  déjà remplies de ce qu'elle sait.

  Un ratio élevé n'est pas une faute — c'est le signal qu'une leçon mérite
  d'être écrite pendant qu'on s'en souvient. **S'il y a eu une impasse**,
  complète la ligne `DECISIONS.md` proposée : le coût du revirement ne se déduit
  d'aucun fichier, et une décision sans ce coût n'est pas relisible. Complète
  aussi la ligne `LEARNINGS.md` qu'elle propose : c'est elle que la story
  suivante lira. Si la leçon y est déjà, ajoute la source à sa ligne.

  **Si la rétro signale une leçon revenue que rien ne tient**, encode-la en
  garde — architecture, type, lint, hook ou test, selon `LEARNINGS.md` — dans
  cette story si le garde touche son code, sinon cadre-la avec `/cadrer-story`.
  Un finding de revue qui revient d'une story à l'autre suit la même règle.
- Ajoute une ligne à `docs/backlog/JOURNAL.md` (crée le fichier au besoin) :
  `- [YYYY-MM-DD HH:MM] US-XXX <titre> — fait|bloqué(motif) — tests : <commande> → <résultat> — essais : <N> — suivante : US-YYY`
  (date réelle via la commande `date`, nombre d'essais donné par `retro`).
- **`.socle/` ne se commite jamais** — il est dans le `.gitignore`. C'est le
  chemin d'une story, pas son résultat : le résultat vit dans la PR et dans le
  journal.
- Commit atomique `US-XXX: <titre court>` sur la branche. Les correctifs issus
  de `/security-review` sont des commits séparés sur la même branche — le fil de
  la revue doit rester lisible dans la PR.

Puis, dans cet ordre. **Mode organisation** (le compte agent n'a que la lecture,
`docs/engineering/config-locale.md`) : tu ne merges pas, le robot `fusion.yml` le
fait.

```bash
git push -u agent us-XXX-<slug>                       # ta copie, pas le dépôt
gh pr create -R <org>/<dépôt> --head <compte-agent>:us-XXX-<slug> \
  --title "US-XXX — <titre>" --body "<corps, voir ci-dessous>"
gh pr checks --watch --fail-fast -R <org>/<dépôt>     # la CI tourne AVANT que main soit touché
gh pr comment -R <org>/<dépôt> --body "<VERDICT et grille, collés tels quels>"
gh pr comment -R <org>/<dépôt> --body "VERDICT: MERGE $(git rev-parse HEAD)"   # seulement sur MERGE
```

Le second commentaire tient en **une seule ligne**, avec le sha complet du
dernier commit. Le robot ne merge que sur cette ligne exacte : un commit poussé
après elle l'annule.

⚠️ **Ne rebase pas la branche de ta copie** sur un `main` qui contient un nouveau
commit de workflow : le push vers ta copie serait refusé, puisque ton jeton n'a
pas la portée `workflow`. Ça ne sert à rien de toute façon : le robot qui tourne
est celui de `main`.

**Mode dépôt personnel** (le compte agent a l'écriture) : `git push -u origin`,
`gh pr create`, `gh pr checks --watch --fail-fast`, `gh pr comment` avec le
verdict et la grille, puis `gh pr merge --squash --delete-branch`, seulement si
le tableau ci-dessous le permet.

**Qui merge.** Les machines décident, la revue conseille
(`docs/engineering/fiabilite-des-agents.md`) :

| CI (Intégrité comprise) | Verdict consigné | Ce que tu fais |
|---|---|---|
| verte | `MERGE` sur ce HEAD | mode organisation : la ligne `VERDICT: MERGE <sha>`, et le robot merge · mode personnel : tu merges |
| verte | `HUMAIN` | tu t'arrêtes ; la PR attend le propriétaire, avec la grille en commentaire |
| rouge | n'importe lequel | tu t'arrêtes. Une garde « Humain requis » n'est pas un rouge à corriger : c'est une décision du propriétaire |

`guard-bash.mjs` refuse `gh pr merge` sans verdict `MERGE`, ou quand un commit
arrivé après la revue touche autre chose que `docs/backlog/`.

Le corps de la PR **porte ses preuves**, collées et jamais résumées. Shopify
Helix livre chaque checkpoint avec ses preuves : tests verts, verdicts des
relecteurs. Ici, sans elles, le relecteur humain doit croire l'agent sur
parole, car `.socle/` ne quitte pas le poste :

```markdown
## Critères d'acceptation
- [x] <titre du scénario> — tenu par `<nom du test>`

## Essais
<sortie de `eval-run.mjs retro US-XXX`, telle quelle>

## Revue
<dernier tour de `review-story` : `approuve: true`, les `low` restants,
ce que les tours précédents ont fait corriger, et chaque `high` réfuté avec
la commande et la sortie qui le réfutent>

## /security-review
<findings et ce qu'ils ont changé — ou « domaine critique non touché »>

## Reproduction
<story `défaut` seulement : le test qui reproduit le constat et sa sortie
ROUGE sur le code non modifié, puis sa sortie verte — sinon supprimer la section>

## Preuve dans l'app
<si `verifier-app` existe : ce qui a été rejoué et où est la preuve —
sinon supprimer la section>

## Boucle visuelle
<story avec `Référence visuelle` seulement : chemin de la capture finale,
écarts trouvés et corrigés, écarts assumés — sinon supprimer la section>

## Écarts avec le prévu
```

Le hook `guard-bash.mjs` refuse un `gh pr create` sur une branche de story dont
le corps ne contient ni `rétrospective` ni `approuve`.

**Ne merge JAMAIS sur une CI rouge.** Sur un repo privé en offre gratuite les
rulesets GitHub sont indisponibles (`403 : Upgrade to GitHub Pro`), donc **rien
ne t'en empêche techniquement**. C'est une règle de méthode, pas une barrière —
elle ne tient que si tu la tiens.

- **Tag** à la clôture d'un epic, pas à chaque story : `git tag -a e0X-complete`.
  Avant le tag, relis `LEARNINGS.md` : raye chaque leçon dont l'objet n'existe
  plus (format dans le fichier). Liste aussi, dans le rapport, les décisions de
  `DECISIONS.md` dont la colonne `Validée` est vide : c'est ce qui attend le
  propriétaire.
- Aucune branche ne survit à sa PR (`--delete-branch`). Si une branche traîne,
  c'est qu'une story n'a pas été clôturée : signale-le.

## 6. Rapport de fin d'itération

Termine ton message par : la story livrée, **l'URL de la PR mergée**, la commande
de test et son résultat réel, les stories passées `bloqué` avec ce qui est
attendu de l'utilisateur, et la prochaine story prévue.

### Puis, toujours : « comment tu peux le vérifier toi-même »

Tes rapports prouvent que *tu* as vérifié. Ils ne donnent à l'utilisateur aucun
moyen de le constater. Il doit pouvoir contrôler **sans te croire sur parole** —
et cette exigence monte avec l'enjeu : sur un produit qui manipule de l'argent,
des données personnelles ou une décision réglementée, elle n'est pas négociable.

Termine donc par une courte section, en langage simple et sans jargon :

- **Une commande copiable-collable**, jamais un principe. Si l'environnement est
  conteneurisé, elle est préfixée par le passage dans le conteneur — aucune
  commande ne doit supposer un service installé sur le poste.
- **Ce qu'il doit voir** : le nombre, la ligne, la couleur attendue.
- **Ce qui signalerait un problème.**
- **Le test qui échoue quand il existe** : « change telle valeur, relance, tu
  dois voir rouge » vaut mieux que « relance, tu dois voir vert » — c'est la
  seule façon de distinguer un filet d'un décor.
- **Dès qu'une interface existe** : l'URL exacte, quoi cliquer, ce qui doit
  s'afficher. Les tests verts ne suffisent pas.
- **Si ce n'est pas vérifiable à la main** — trigger de base, verrou concurrent,
  code sans écran — **le dire franchement** et proposer le plus proche
  observable : un compteur de tests, une requête en lecture, une ligne de
  journal. Ne jamais inventer une manipulation qui n'existe pas.

## 7. Condition d'arrêt de la boucle

S'il ne reste **aucune** story actionnable **dans le périmètre demandé** (tout est
`fait`, `bloqué` ou en revue), n'implémente rien et termine par exactement cette
ligne : `BACKLOG ÉPUISÉ — ARRÊTER LA BOUCLE` suivie de la liste des blocages en
attente, et des PR qui attendent le propriétaire.
