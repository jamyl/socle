# {{PROJET}} — ce qu'on ne refait plus

Lu **avant** chaque story par `/deliver-story` et par les agents de stack. Une
leçon écrite ici évite que la story suivante retombe dans la même impasse : la
mémoire d'une session ne survit pas à la suivante, ce fichier si.

Shopify Helix fait la même chose : le retour de l'ingénieur est gardé en mémoire
pour tous les checkpoints suivants, et c'est ce qui fait grandir l'autonomie au
fil du projet.

## Ce qui entre ici

- Une **impasse abandonnée** : `eval-run.mjs retro` propose la ligne.
- Un **écart trouvé à la recette** : ce que tu as vu en utilisant le produit.
- Un **finding de revue qui revient** d'une story à l'autre.

Ce qui n'entre pas : une décision à valider (c'est `DECISIONS.md`), l'historique
des livraisons (c'est `JOURNAL.md`).

## Format

Une ligne par leçon, la plus récente en bas. La leçon est **à l'impératif** et
**vérifiable sur un diff** : « ne pas X », « toujours Y avant Z ».

`- [YYYY-MM-DD] <leçon> — source : <retro US-XXX | recette | revue PR #n> — tenu par : <rien | le garde>`

**Une leçon qui revient ne s'écrit pas deux fois** : ajoute la nouvelle source à
sa ligne, séparée par une virgule.

## Une leçon qui revient devient un garde

Une ligne de ce fichier est une consigne : rien n'échoue quand un agent l'ignore.
Si l'erreur revient alors que la leçon était écrite, la consigne a déjà échoué
une fois, et la réécrire ne la fera pas mieux tenir. Idée reprise de `/correct`
(pstack, Lauren Tan).

Dès qu'une ligne porte **deux sources** et `tenu par : rien`,
`eval-run.mjs retro` la signale à chaque clôture de story. Encode-la alors au
niveau le plus solide qui marche :

| Niveau | Exemple | Pourquoi ce rang |
|---|---|---|
| 1. Architecture | une seule façon de faire, l'ancienne supprimée | l'erreur n'a plus d'endroit où se produire |
| 2. Type | un état énuméré au lieu d'une chaîne libre | le code faux ne compile pas |
| 3. Lint, hook ou CI | une règle dont le message nomme le bon fichier | le code faux est refusé avant la PR |
| 4. Test | un test qui rougit sur l'erreur passée | le code faux est vu, si le test tourne |
| 5. Texte | cette ligne | rien n'échoue — à garder pour les questions de jugement |

Le garde se **voit échouer** sur l'erreur passée avant d'être cru : rejoue-la,
constate le rouge, restaure. Puis remplace `rien` par le garde —
`tenu par : test \`refuse_un_dossier_sans_type\``, `tenu par : hook guard-bash`.

## Péremption

Une leçon vieillit quand son objet disparaît : la commande, le module ou
l'écran dont elle parle n'existe plus. Elle ne s'efface pas, elle se raye, avec
la date et la raison :

`- ~~[2026-03-02] ne pas X~~ — périmée le 2026-06-10 : le module Y est retiré`

L'historique reste lisible, et la leçon rayée ne se lit plus comme une règle.
La relecture se fait à la clôture de chaque epic (`/deliver-story` §5).

## Leçons

