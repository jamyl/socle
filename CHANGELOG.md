# Journal des versions

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).
Versionnage : [SemVer](https://semver.org/lang/fr/).

Ce fichier documente **le template**, pas le projet qu'il engendre : l'amorçage
le supprime, comme `GETTING-STARTED.md` et la CI du template.

## [Non publié]

### Ajouté
- **Le shell de `finding-verifier` borné par un hook**, plus seulement par son
  prompt. Les hooks des réglages tournent aussi dans les sous-agents, avec
  `agent_type` (doc Claude Code, « Hook locations ») : `guard-bash.mjs` refuse
  dans ce shell le réseau, le dépôt distant, l'installation de paquets, tout
  `git` autre qu'une lecture et l'écriture hors de `.socle/preuves/`. Classe :
  **refuse la forme écrite**, car un script lancé lui échappe. `/deliver-story`
  compare `git status --porcelain` avant et après la revue. Le texte qui suit un
  marqueur de heredoc sur la même ligne (`cat <<EOF > fichier`) est désormais lu
  par le hook.
- **Quatre idées de pstack** (Lauren Tan, plugin Cursor, MIT), réécrites pour
  la méthode — le plugin n'est pas installé.
  - **Chaque `high` de la revue est exécuté** avant de bloquer (`/interrogate`) :
    `review-story` gagne `prouver`, que `/deliver-story` passe sur son propre
    diff, et l'agent `finding-verifier` (`claude-opus-5-5`, un shell, aucun outil web)
    prouve ou réfute par une reproduction. Échec fermé : mort ou non concluant,
    le `high` bloque ; seule une réfutation exécutée le rétrograde en `medium`,
    citée dans la PR, et la grille gagne une case `high réfutés` : le verdict
    de merge devient `HUMAIN`, quel que soit le nœud. Le prompt du vérificateur
    rejoint ceux des relecteurs dans `coeur.conf`. Le gate du tour et la grille
    sont couverts par `review-story.test.mjs`.
  - **Une leçon qui revient devient un garde** (`/correct`) : `LEARNINGS.md`
    gagne `tenu par :`, et `eval-run.mjs retro` signale à chaque clôture une
    leçon à deux sources que rien ne tient.
  - **La story `défaut`** (playbook *bug fix*) : `/cadrer-story` écrit le constat
    et les étapes, `/deliver-story` le reproduit et le voit rouge avant toute
    ligne de correctif.
  - **`/creer-verification`** (`create-verification-skill`) génère
    `verifier-app` — lancer, diagnostiquer, piloter, prouver, nettoyer — et le
    prouve une fois ; `/deliver-story` §4 s'en sert dès qu'il existe.
- **`docs/engineering/methode.md`** : quoi taper dans quelle situation, ce qui se
  passe sans toi, comment lire la revue et la PR.
- **Une classe pour chaque pièce** de `fiabilite-des-agents.md` : **refuse**,
  **refuse la forme écrite**, **détecte** ou **conseille**, avec le vocabulaire
  de CYPRESS. Une pièce qui tient différemment en mode organisation et en mode
  personnel porte les deux classes, et se juge à la plus faible. La colonne
  « pourquoi l'agent ne peut pas la contourner » devient « ce qui la tient, et
  ce qui lui échappe » : elle promettait un verrou là où il n'y a qu'un
  conseil.
- **`eval-run.mjs rouge` : le test vu échouer, figé jusqu'au merge.** Idée
  empruntée à CYPRESS. La garde de la CI protège les tests déjà sur `main`,
  mais un test écrit dans la PR puis affaibli pour passer au vert lui
  échappait. `rouge` lance la suite, refuse si elle est verte, et garde le
  contenu des fichiers de test modifiés. Ajouter un cas reste permis. Une
  ligne figée qui change ou disparaît est signalée par `attempt` et par
  `retro`, donc dans le corps de la PR. Elle est signalée, pas bloquée.
- **Deux refus de plus dans `guard-bash.mjs`, empruntés à CYPRESS.**
  - **Une liste locale de noms interdits**, `.socle/interdits.txt`, que git
    ignore. Un commit (message et lignes ajoutées, celles de `-a` comprises),
    une PR ou un commentaire de PR qui en contient un est refusé, en mot entier
    et sans tenir compte de la casse. Sans la liste, le contrôle ne fait rien.
  - **Les commandes qui ne rendent jamais la main** : `gh run watch` sans
    numéro, `docker compose up` sans `-d`, `logs -f`, `tail -f`. Elles passent
    avec `timeout`, un `&` final ou un lancement en arrière-plan. Le piège de
    `gh run watch` était documenté, il est maintenant tenu.
- **La validation humaine dans la mémoire du projet.** `DECISIONS.md` gagne une
  colonne `Validée` : l'agent la laisse vide, le propriétaire y écrit sa date.
  `eval-run.mjs retro` et `/cadrer-story` la laissent vide. `LEARNINGS.md` :
  une leçon dont l'objet a disparu se raye, avec la date et la raison, au lieu
  de s'effacer. À la clôture d'un epic, `/deliver-story` fait cette relecture et
  liste les décisions encore à valider.
- **La machine à états du backlog, vérifiée en CI**
  (`.claude/skills/deliver-story/scripts/backlog.mjs`, job « Backlog
  (transitions de statut) » d'`integrite.yml`). Seule la PR d'une story la
  passe à `fait`, et un `fait` ne revient pas en arrière. Une story touchée doit
  avoir un statut connu, un motif si elle est `bloqué`, des dépendances qui
  existent, et aucun critère ouvert si elle est `fait`. Le script est lu sur la
  base. `/cadrer-story` l'utilise à la place de deux `grep`. `/deliver-story`
  saute une story **en revue** : une PR ouverte porte sa branche. Avant, la
  boucle reprenait une story dont la PR attendait le propriétaire.
- **Deux refus de plus dans `guard-bash.mjs`.** Un mot-clé de fermeture
  (`Fixes #12`) dans un commit ou une PR : au merge, GitHub fermerait l'issue,
  et l'alarme de merge en est une. Le robot `fusion.yml` laisse aussi une telle
  PR au propriétaire. Et un `rm`, un `mv` ou un `git clean -x` sur l'état local
  que git ne suit pas (`.socle/`, `.git`, `.env`,
  `.claude/settings.local.json`) : effacer `verdict.json` permettait une
  seconde revue sur le même commit, vérifié avant le correctif.
- **Robot de fusion, le verrou de merge gratuit** (`.github/workflows/fusion.yml`,
  `config-locale.md`). Dans une organisation GitHub gratuite, le compte agent
  n'a que la lecture : il propose depuis sa copie, et le robot merge. Il
  vérifie que la PR vient de la copie de l'agent, qu'elle ne touche pas
  `.github/`, que tous les contrôles sont verts, que les indispensables sont
  présents, et que l'agent a commenté `VERDICT: MERGE <sha>` pour ce commit.
  Il merge avec `--match-head-commit`. Il reste inactif sans la variable
  `AGENT_LOGIN`. Éprouvé sur un projet réel, avec les cinq essais du montage.
  `/deliver-story` décrit les deux modes, avec le piège du
  rebase sur un commit de workflow. La garde protège aussi le prompt des
  relecteurs, `.claude/agents/*`.
- **`docs/engineering/fiabilite-des-agents.md`** : le schéma auteur → CI →
  revue → merge → alarme, une ligne par pièce avec ce qui empêche l'agent de la
  contourner, et les limites assumées. Module `stack-laravel` :
  `.claude/rules/rls-livewire.md` réunit quatre pièges de la RLS PostgreSQL
  avec Livewire, tous vécus sur un projet réel. Ce sont des règles écrites,
  sans code : le module ne livre pas de RLS.
- **Compte GitHub séparé pour l'agent** (`config-locale.md`,
  `.claude/settings.local.json.example`) : un dossier `gh` à part, les helpers
  d'identifiants de `github.com` remplacés par `gh auth git-credential`, et
  l'auteur des commits au nom du bot. Le jeton n'a pas la portée `workflow`,
  donc l'agent ne peut pas modifier les règles de la CI.
- **Mutation par PR** (module `stack-laravel`, job `mutation` de `backend.yml`) :
  `pest --mutate` sur les classes modifiées des dossiers du domaine critique.
  Les dossiers et le seuil sont lus sur la base de la PR. Le seuil part de la
  première mesure et ne se baisse jamais. Rien n'est muté quand aucun dossier
  sensible n'est touché. Remplace l'Infection nocturne de N6, que rien
  n'exécutait.
- **Verdict de merge** : `review-story` rend `MERGE` ou `HUMAIN`, calculé en
  code sur une grille (une case par invariant du domaine, plus `tests` et
  `secrets`). `eval-run.mjs verdict` attache ce verdict au commit relu, et
  refuse un second verdict sur le même commit. `guard-bash.mjs` refuse
  `gh pr merge` sans `MERGE`, ou quand un commit arrivé après la revue touche
  autre chose que `docs/backlog/`. Les relecteurs déclarent l'ID complet
  `claude-sonnet-5-5`. Avec l'alias, une surcharge
  `ANTHROPIC_DEFAULT_SONNET_MODEL` les faisait tourner sur le modèle de
  l'auteur, et c'était le cas sur le poste qui a conçu le dispositif. On n'a
  pas ajouté de cinquième agent : `spec` et `domain-expert` tenaient déjà le
  rôle du contrôleur.
- **Alarme de merge** (`.github/workflows/alarme-merge.yml`) : à chaque arrivée
  sur `main`, elle relit les contrôles de la PR mergée. Elle ouvre une issue
  assignée au propriétaire si l'un d'eux n'était pas vert, ou si le commit n'a
  pas de PR. Sans GitHub Pro, rien n'empêche un merge sur du rouge : ce
  workflow le rend visible. La version d'origine ne détectait jamais un push
  direct, parce que `.[0]` sur un tableau vide rend `null null`, une chaîne non
  vide. Le test porte maintenant sur la longueur du tableau. Elle réessaie
  aussi pendant une minute avant de parler de push direct : lancée 3 s après
  un merge, elle a ouvert une fausse alarme, parce que GitHub n'avait pas
  encore rattaché le commit à sa PR.
- **Garde des tests** (`.github/workflows/integrite.yml`), un job sans IA. Sans
  humain, une PR ne peut ni supprimer un test, ni ajouter un `skip`/`only`,
  ni retirer une assertion existante, ni faire baisser le nombre de tests, ni
  toucher un fichier qui fixe les règles. La logique est écrite dans le YAML. Les
  motifs de chaque stack (`.github/integrite.d/*.conf`) sont lus sur la base de
  la PR, si bien qu'une PR ne peut pas assouplir la règle qu'elle subit. Rejouée
  sur les 8 dernières PR d'un projet réel : les 8 passent. Une copie piégée fait
  ressortir les 5 motifs. Sur le dépôt gabarit lui-même, la garde ne s'applique
  pas.
- **Le conseiller (advisor) documenté** (`docs/engineering/models.md`) : Sonnet en
  session, Opus en conseiller, et dans `/deliver-story` trois moments où le
  consulter (plan figé, deuxième strike, avant la PR). Le texte dit aussi ses
  prérequis, qui le coupent sans le signaler, et le piège d'une surcharge
  d'alias qui fait tourner tous les `model: sonnet` sur Opus. Écarté, faute de
  source ou parce que c'est faux : un drapeau `--subagents` (il n'existe pas),
  un routeur tiers (Jev), et Haiku sur les relecteurs, qui tiennent un gate.
- **Nœud `spec` dans `review-story`** : l'agent `reviewer`, une seconde fois,
  relit le diff contre les critères de la story — un critère sans test ou un test
  qui ne vérifie pas son « Alors » est `high`, un comportement non demandé
  `medium`. Jusqu'ici, l'agent qui livrait cochait lui-même ses critères.
  `story` et `epic` deviennent des arguments requis. Idée reprise de
  `mattpocock/skills` (axe Spec de `code-review`) ; superpowers sépare les deux
  axes de la même façon.
- **`docs/product/glossaire.md`** : un mot par notion métier, alimenté par
  `/cadrer-story`, lu avant chaque story et par `domain-expert` ; `reviewer`
  vérifie que le code prend ses mots. Les définitions de `/cadrer-story`
  restaient dans sa réponse et se perdaient à la story suivante.
- **Un rouge qui résiste se réduit d'abord à une commande** (`/deliver-story`
  §3) : la plus petite qui échoue sur le symptôme exact, avant toute hypothèse,
  et les logs de débogage marqués pour être retirés d'un `grep`. Idée reprise de
  `diagnosing-bugs` de `mattpocock/skills`.
- **Skills de direction de design** (module `frontend-web`), vendorisés et figés
  avec leur licence : `frontend-design` d'Anthropic (automatique), et
  `/design-taste-frontend` et `/redesign-existing-projects` de taste-skill
  (manuels — le premier pèse ~22 000 tokens). Un en-tête commun fait primer
  `DESIGN.md`, les tokens et la stack verrouillée, et interdit paquet ou
  ressource externe sans story : taste-skill poussait à installer des design
  systems et à charger des images depuis des services tiers. Présentés comme
  des conseils — aucun n'a de mesure publiée de son effet. `frontend.md` §6 dit
  comment partir d'une référence, sans copier l'identité d'une marque.
- **Revue d'interface** (module `frontend-web`) : `review-story` gagne un
  quatrième nœud, `ui-reviewer`, sur les diffs qui touchent le front
  (`ui: true`). Ses règles sont les Web Interface Guidelines de Vercel, **figées**
  au commit `e3d624b` avec leur licence : le skill amont les téléchargeait à
  chaque exécution, donc rien hors ligne et une consigne distante que personne
  ne relit. Sans le module, le nœud est muet et le tour refusé.
- **Module `frontend-web`** : des gates UI indépendantes du framework, rangées
  par ce qui est prouvé. Accessibilité par axe-core (zéro violation `serious`),
  captures de référence au pixel près (N7 enfin outillé), budgets Core Web Vitals
  par Lighthouse CI, et tokens de design au format DTCG 2025.10 que stylelint
  fait respecter. `e2e/routes.json` est la source unique des pages contrôlées ;
  la CI saute les gates tant qu'aucune app n'est branchée, et refuse qu'une PR
  les saute en débranchant l'app. `DESIGN.md` porte l'intention, `/deliver-story`
  gagne une boucle visuelle sur les stories qui ont une `Référence visuelle`.
  Mise en place : à 1 % de tolérance, la capture laissait passer un bouton vidé
  de son texte — la tolérance est à zéro.
- **Hooks qui tiennent les interdits** (`.claude/hooks/`) : `guard-bash.mjs`
  refuse un push vers `main` sous toutes ses formes, un push forcé,
  `--no-verify`, et `gh pr merge` sur une story dont le dernier essai n'est pas
  vert ; `stop-gate.mjs`, opt-in, empêche l'agent de s'arrêter sur un rouge non
  consigné. Idée reprise de Shopify Helix : une revue est une gate, pas un
  conseil. Le bloc `deny` que la documentation décrivait est enfin commité, et le
  plugin `dart-flutter`, hors liste blanche, retiré de `settings.json`.
- **`docs/backlog/LEARNINGS.md`** : ce qu'on ne refait plus, lu avant chaque
  story par `/deliver-story` et les agents de stack. `eval-run.mjs retro`
  propose la ligne quand une piste a été abandonnée. Idée reprise de Shopify
  Helix : le retour humain devient une mémoire pour la suite.
- **Chaque PR de story porte ses preuves** : sortie de `eval-run.mjs retro`,
  verdict de revue, scénario → test. `guard-bash.mjs` refuse un `gh pr create`
  sans eux. Le hook ignore aussi le corps des heredocs, qui citaient les
  commandes mêmes qu'il refuse.
- **La revue devient un gate à deux tours** : chaque `high`/`medium` se
  corrige, puis `review-story` relit le correctif et rend `approuve` (zéro
  `high`, aucun nœud muet), calculé en code. Un `high` qui survit au deuxième
  tour arrête le cycle au lieu d'ouvrir la PR. Idée reprise de Shopify Helix.
- **Boucle d'exploration bornée** (`.claude/rules/exploration-policy.md`) : deux
  essais au plus par hypothèse, pré-vol obligatoire sur les essais passés, et
  interdiction de contourner un test. Le garde est tenu par
  `.claude/skills/deliver-story/scripts/eval-run.mjs`, qui refuse en code 3 un
  troisième essai sur une hypothèse morte — avant d'exécuter quoi que ce soit.
- **Scorer d'essais** : `eval-run.mjs attempt` exécute les commandes de
  `stack.md` §5, note trois dimensions (secrets, tests, analyse statique),
  détecte les boucles par empreinte de l'arbre de travail et signature d'échec,
  et consigne chaque essai dans `.socle/runs/<story>/`. `preflight` rend le
  cache lisible, `retro` en tire le ratio essais/réussite et les lignes à coller
  dans `JOURNAL.md` et `DECISIONS.md`. Zéro dépendance, zéro appel de modèle.
- **Banc de tests du scorer** : 20 tests `node --test`, dont la régression des
  deux strikes. Ils ont trouvé deux vrais défauts avant la première utilisation.
- **`scan-secrets.sh` remonté dans le cœur** : tout projet en hérite, avec ou
  sans module de stack, et la dimension « secrets » du scorer existe partout.
- **Chemin d'adoption pour un projet existant** : `scripts/adopt.sh` copie la
  méthode sans jamais écraser (un `CLAUDE.socle.md` se dépose à côté d'un
  `CLAUDE.md` existant, `.gitignore` ne reçoit que ses lignes manquantes,
  `README.md` et `LICENSE` ne sont pas touchés), et le skill `/adopter-socle`
  déduit la stack en lisant le dépôt au lieu de l'interviewer. `--stack <module>`
  reprend les agents et règles d'un module sans son infrastructure.
- **`docs/engineering/config-locale.md`** : ce qui se commite, ce qui reste local,
  et pourquoi une liste `deny` n'est pas un contrôle de sécurité.
- **Découverte d'architecture** à l'amorçage : sept questions fermées qui
  discriminent une stack, un run `/dejavu` proposé et chiffré sur le seul
  mécanisme dur, et `codesearch.py` seul pour vérifier les briques dans deux ou
  trois écosystèmes.
- **Gabarits d'agents de stack** (`.claude/templates/agent-stack-{developer,dba}.md`)
  déplacés vers `.claude/agents/` quand aucun module de stack n'est activé, puis
  spécialisés par l'amorçage. `dba` est supprimé si la stack n'a pas de base
  relationnelle.
- **CI du template** (`.github/workflows/template.yml`) : amorçage à blanc dans
  cinq combinaisons de modules, `shellcheck`, `compileall`, `node --check` sur le
  workflow de revue, contrôle des liens relatifs.
- **`docs/engineering/models.md`** : quel modèle tourne où et ce qu'un cycle coûte.
- **Vidéo de présentation** en tête du README (24 s, sans commentaire audio) :
  un GIF de 713 Ko qui joue en ligne, et le MP4 1080p avec le son en lien. Tout
  le texte à l'écran est réel — extrait du README ou de la sortie de
  `eval-run.mjs`. GitHub retire la balise `<video>` de tout README, chemin
  relatif comme URL absolue : l'image animée est le seul format qui se lise sans
  clic. L'amorçage supprime `docs/assets/` — la vidéo documente le template, pas
  le projet engendré.

### Modifié
- **Laravel devient une option**, plus le chemin attendu : `stack-laravel`
  s'active parce que la découverte y aboutit, et n'est plus une question posée à
  l'interview.
- **Les quatre agents du module Laravel réécrits** : en français, sur la stack que
  le module livre réellement (Laravel 13, Filament, Horizon, PostgreSQL 16), sans
  les onze skills et deux fichiers de règles inexistants, sans les MCP `figma` et
  `ide` configurés nulle part, toutes commandes passant par le conteneur.
- **`model: sonnet` sur tous les agents.** `domain-expert` n'en déclarait aucun et
  héritait du modèle de session ; `security-scanner` était en `opus`. Les lectures
  isolées de `/dejavu` passent en `haiku` — seul écart de la copie vendorisée avec
  l'amont.
- **Un seul vocabulaire** : `H<n>` pour les hypothèses produit de `vision.md` §8,
  `D<n>` pour les décisions de `DECISIONS.md`. `/cadrer-story` ne dit plus
  « hypothèse ».
- **README en français d'abord**, puis en anglais, et deux sections de plus par
  langue : l'adoption dans un projet existant, et la configuration locale.
- **`/deliver-story` gagne sa boucle d'exploration** : §3 décrit ce qu'on fait
  quand un rouge résiste, §4 cite l'essai consigné plutôt qu'une seconde
  exécution à la main, §5 lance la rétrospective avant la ligne de journal — qui
  porte désormais le nombre d'essais.
- **Node devient un prérequis du cœur**, plus seulement du module Laravel : le
  scorer d'essais en a besoin sur chaque story.

### Corrigé
- `/cadrer-story` lance `backlog.mjs check` sans demande de permission : la
  commande est dans ses `allowed-tools`, au chemin que le skill écrit.
- **Le robot de fusion mergeait une longue PR qui touchait `.github/`.** Le
  test lisait la liste des fichiers par un tube vers `grep -q`, qui s'arrête au
  premier résultat. L'écrivain du tube mourait de SIGPIPE, et sous `pipefail`
  le `if` lisait « faux ». Rejoué contre un faux `gh` : avec 3 000 fichiers,
  la PR était mergée. La liste est lue d'abord, et une API en panne arrête le
  job au lieu de laisser merger.
- **`eval-run.mjs` : « arbre de travail IDENTIQUE » à tort.** L'empreinte ne
  prenait que le nom des fichiers non suivis, pas leur contenu. En TDD,
  presque tout est d'abord un fichier nouveau : le modifier entre deux essais
  faisait dire au script que rien n'avait changé. Le contenu est maintenant
  haché, en un appel `git hash-object --stdin-paths`. Trouvé par un test de
  `rouge`.
- Un projet engendré s'ouvrait sur le README de socle, avec un lien vers une
  vidéo que l'amorçage venait de supprimer. `bootstrap.sh` écrit désormais un
  README minimal à deux trous, `{{PROJET}}` et `{{BUT}}`, et la CI le vérifie.
- `adopt.sh` n'était exercé par aucune CI : un job `adopt` l'exécute sur un faux
  projet Node et vérifie que rien n'est écrasé.
- `{{INVARIANTS}}` était un seul élément du tableau `regles` : un amorçage qui y
  collait toutes les règles donnait au nœud `domain-expert` une seule puce
  illisible. Les skills d'amorçage demandent désormais une chaîne par règle, et
  le compte à vérifier.
- Le contrôle final de l'amorçage criait au loup sur sa propre documentation : le
  README, `GETTING-STARTED.md` et le skill citaient un exemple de placeholder en
  toutes lettres, que le motif attrapait comme un oubli.
- `.claude/agents/README.md` décrivait l'inverse de la réalité sur l'accès
  sortant : c'est `domain-expert` qui déclare `WebSearch`, pas `security-scanner`.
- Le tableau d'outillage de `CLAUDE.md` présentait `context7`, `github` et
  `playwright` comme acquis. Les deux premiers viennent du module Laravel, le
  troisième n'est fourni par rien.
- `CONTRIBUTING.md` ne disait pas qu'il appartient au projet engendré : l'encart
  « Contributing » de GitHub y envoyait un visiteur lire un fichier à placeholder.

## [0.1.0] — 2026-09-15

Premier état publiable. Agrège les trois premières pull requests ; la #1 a été
mergée le 2026-09-05, les deux autres le 2026-09-15.

### Ajouté
- `/cadrer-story` et `docs/backlog/DECISIONS.md` — le maillon qui écrit les
  stories, et le journal qui permet au cadrage de tourner sans s'arrêter (#2).
- Module `dejavu` : le skill d'antériorité embarqué et versionné avec le projet,
  scripts Python en bibliothèque standard seule (#2).
- README bilingue anglais puis français, avec ce qu'un run coûte, comment
  vérifier l'amorçage et un glossaire (#3).
- Licence MIT (#1).

### Modifié
- Cœur réduit aux trois agents que la revue invoque réellement ; neuf agents
  importés supprimés (#1).
- `scripts/bootstrap.sh` portable entre BSD et GNU (`sed -i.bak`), avec un trap
  qui nettoie les sauvegardes quelle que soit la sortie (#1).
- Le garde CI `Backend scaffoldé ?` lit son prédicat sur la branche de base : une
  PR ne peut plus sauter les gates en supprimant un fichier (#1).
- `gh pr checks --watch --fail-fast` à la place de `gh run watch`, qui exige un
  identifiant de run et bloque une boucle en le demandant (#1).
- Origine désidentifiée, métrique non vérifiable retirée (#3).

### Corrigé
- Un nœud de revue mort était compté comme un rapport vide : `agent()` résout à
  `null` sans lever, et le `?? []` transformait le silence en « rien à signaler »
  (#1).

[Non publié]: https://github.com/jamyl/socle/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/jamyl/socle/releases/tag/v0.1.0
