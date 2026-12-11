---
name: creer-verification
description: Génère le skill projet `verifier-app` — lancer l'app, vérifier qu'elle est utilisable, la piloter comme un utilisateur, capturer la preuve, nettoyer — et le prouve une fois de bout en bout avant de le livrer. À lancer dès que l'app démarre en local, puis quand elle a changé de forme. Ne touche pas au code produit.
disable-model-invocation: true
---

# Créer le skill de vérification de l'app

Les tests prouvent des branches de code. Ils ne prouvent pas qu'un utilisateur
obtient ce que la story promet. Ce skill écrit `.claude/skills/verifier-app/` :
la façon **scriptée** de lancer l'app, de la piloter et d'en rapporter une
preuve, pour que « vérifie-le dans l'app » devienne une étape qu'un agent
exécute sans conversation de mise en place. `/deliver-story` §4 s'en sert dès
qu'il existe.

Tu écris pour un agent qui le lira **à froid, en pleine story**, sans avoir
jamais vu l'app. Idée et structure reprises de `create-verification-skill`
(pstack, Lauren Tan, licence MIT), réécrites pour cette méthode.

## 1. Interroger le dépôt, pas l'utilisateur

Réponds depuis le code. Ne demande que ce que tu ne peux pas observer.

| Question | Où regarder d'abord |
|---|---|
| **Surface** : qu'est-ce qu'un utilisateur touche ? Web, API, CLI, mobile | `docs/product/vision.md`, les routes, les commandes |
| **Lancer** : comment l'app démarre-t-elle en local ? Ports, variables, données de départ, authentification | `docs/engineering/stack.md` §5, `docker-compose.yml`, `package.json`, `Makefile` |
| **Piloter** : qu'est-ce qui la commande déjà ? | les specs `e2e/` du module `frontend-web`, les tests HTTP, le MCP `playwright` s'il est configuré — **un outil hors de la liste blanche de `CLAUDE.md` ne s'installe pas** |
| **Observer** : quelle preuve peut-on capturer ? | captures, corps de réponse, codes de sortie, lignes en base, journaux |
| **Isoler** : deux instances peuvent-elles tourner côte à côte ? | ports, dossiers de données, profils |

Si l'environnement est conteneurisé, **toute** commande du skill passe par le
conteneur, comme partout ailleurs dans ce projet.

Si l'app ne démarre pas telle quelle, ne génère rien : signale précisément ce
qui bloque. Un skill écrit contre une base cassée enseigne de fausses étapes.

## 2. Écrire le skill

`.claude/skills/verifier-app/SKILL.md`, avec un en-tête YAML — sans lui, le skill
n'est pas chargé :

```yaml
---
name: verifier-app
description: Lance <l'app>, la pilote par <la surface> comme un utilisateur et rapporte une preuve. Utilisé par /deliver-story §4 et pour reproduire un défaut.
---
```

Puis ces sections, chacune tirée de ce que l'étape 1 a trouvé — aucun exemple
générique, aucun trou à remplir :

- **Lancer** — la commande exacte, et le signe que l'app est **utilisable** :
  une ligne de journal, une page qui répond avec des données. Un service qui
  répond pendant que ses migrations tournent encore n'est pas prêt. L'app part
  d'un état vide et y applique migrations et données de départ.
- **Diagnostic** — une vérification en lecture seule qui dit si l'instance vaut
  la peine d'être pilotée : processus présent, bonne version, port tenu par
  nous, authentification valide. À lancer d'abord dès que quelque chose cloche.
- **Piloter** — la recette avec les vrais sélecteurs et les vraies commandes de
  ce dépôt. Des prises stables — libellés ARIA, attributs `data-*`, chemins de
  route — plutôt que des coordonnées ou un ordre de tabulation.
- **Preuve** — quoi capturer, et où : sous `.socle/preuves/app/`, ignoré par git.
  Le vrai chemin utilisateur, jamais un point d'entrée réservé aux tests.
  L'action **et** l'état qui en résulte, pas seulement l'écran final. Les effets
  de bord à côté de ce qui se voit : la ligne écrite, le message envoyé. Un
  mock seulement là où la production isole déjà le système externe.
- **Nettoyer** — arrêter ce que le skill a lancé, **jamais par nom de
  processus** : on arrête ce qu'on a démarré. Le nettoyage efface les instances,
  jamais les preuves.

## 3. La carte des fonctionnalités

`.claude/skills/verifier-app/fonctionnalites/README.md` (l'index), puis un
fichier par fonctionnalité visible par l'utilisateur — les trois à cinq
premières suffisent pour commencer, prises dans les routes, les menus, les
stories `fait`. Chaque fichier a quatre sections :

- `## Ce qu'elle fait` — du point de vue de l'utilisateur.
- `## Comment y arriver` — le chemin qu'il suit.
- `## La piloter` — les étapes avec la recette de **Piloter**.
- `## Pièges` — ce qui a déjà fait échouer une vérification.

Si les données de départ ne permettent pas un parcours, le parcours **échoue**
et la raison va dans ses `Pièges`. On n'affaiblit jamais un parcours pour le
faire passer.

## 4. Le prouver avant de le livrer

Exécute le skill généré **tel qu'il est écrit**, une fois, de bout en bout :
lancer, diagnostic, piloter **une** fonctionnalité de la carte, capturer la
preuve, nettoyer. Puis vérifie que la preuve existe toujours à l'endroit nommé
— un nettoyage qui mange la preuve fait échouer cette étape.

Corrige ce qui échoue, et lance le nettoyage après chaque tentative ratée, pour
ne laisser ni processus ni port derrière toi. **Un skill jamais exécuté est un
brouillon, pas un livrable.**

## 5. Le livrer

Le skill est de l'outillage du projet : il se commite, pour que chaque personne
et chaque agent pilote l'app de la même façon. Branche, puis
`chore: skill verifier-app`, puis PR, comme le reste
(`.claude/rules/git-operations.md`). Ajoute sa ligne au tableau d'outillage de
`CLAUDE.md` si elle n'y est pas.

Quand l'app change de forme — une route renommée, un écran supprimé — la carte
ment. Relance ce skill : il met à jour la carte au lieu de repartir de zéro, et
prouve de nouveau.

## Rapport de fin

- La surface choisie et pourquoi, et les surfaces laissées de côté.
- La sortie réelle de la passe de bout en bout, et le chemin de la preuve.
- Ce qui n'a pas pu être prouvé, dit franchement.

**Ne jamais rapporter une passe que tu n'as pas lancée.**
