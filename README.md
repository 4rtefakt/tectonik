# Tectonik

Un Tectonic par jour, le même pour tout le monde ; le score, c'est le temps. Le
classement ne montre que toi et tes amis (pas de classement général). Pas de
compte, pas de série à tenir : les grilles passées restent jouables.
Français et anglais.

Le Tectonic (aussi appelé Suguru) : la grille est découpée en zones entourées
d'un trait gras. Une zone de n cases contient les chiffres 1 à n (cinq au plus),
et deux cases qui se touchent, même par un coin, n'ont jamais le même chiffre.

Cousin de [Sudoku Race](https://github.com/4rtefakt/sudoku-race), dont il
reprend tout le fonctionnement (grille du jour, chrono, amis, duels, saison
hebdomadaire, transfert de profil par QR code), et de
[Mots Croisés](https://github.com/4rtefakt/motscroises) et
[Fléchette](https://github.com/4rtefakt/cofl-ch-s) : même monorepo, même Worker
qui sert le front et l'API, même système visuel.

- **Site** : https://tectonik.app — le front React + TypeScript + Vite est servi en
  assets statiques par le Worker (même origine que l'API)
- **Données** : D1 (SQLite) : joueurs, amitiés, grilles, départs du chrono, scores
- **Grilles** : générées hors ligne (solution unique, difficulté notée par les
  techniques nécessaires), seed SQL versionné
- **Aides** : indices expliqués (+60 s), page des techniques par niveau avec de
  vrais exemples, tutoriel guidé, entraînement illimité (grilles générées dans
  le navigateur), statistiques avec face-à-face entre amis, image du résultat à
  partager, calendrier des grilles ; installable comme une appli (PWA)
- **Profils** : créés au premier geste du joueur (pas à la simple visite) ;
  ménage quotidien des profils restés vides (tâche planifiée du Worker)

Documentation : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Arborescence

```
packages/shared     règles du Tectonic (zones, voisines, conflits), jours (heure de Paris), codes ami, pseudos, saison, types de l'API
packages/generator  découpage en zones, solveur, notation et génération des grilles, écrit packages/worker/seed/puzzles.sql
packages/worker     Worker HTTP (API + assets), migrations D1, seed, test de bout en bout
packages/web        application React (jour, archives, classement, amis, réglages)
docs/               architecture
```

## Prérequis

Node 22+, npm, `wrangler` authentifié (`CLOUDFLARE_API_TOKEN` ou `wrangler login`).

```sh
npm install
npm test          # vitest (shared, generator, web ; dont la vérification de tout le seed)
npm run typecheck # tsc sur les quatre paquets
```

## Générer des grilles

```sh
npm run gen                                   # du 2026-11-02 au 2027-12-31 (≈ 3 min)
npm run gen -- --to 2028-12-31                # prolonger : mêmes grilles pour les jours déjà faits
npm run gen -- --from 2026-11-02 --to 2027-12-31 --seed tectonik --out chemin.sql
```

Une grille par jour ; la difficulté suit le jour de la semaine et la grille
grandit avec elle, sans jamais dépasser 9 × 9 : elle tient dans le même carré
que celle de Sudoku Race (toute la largeur d'un téléphone, 480 px au plus), avec
des cases au moins aussi grandes que celles du sudoku (≈ 40 px sur un téléphone
de 390 px en 9 × 9, 46 px en 8 × 8, 52 px en 7 × 7), nettement plus que les
36 px de Mots Croisés et Fléchette.

| jours | niveau | taille | techniques nécessaires | indices |
|---|---|---|---|---|
| lundi, mardi | **facile** | 7 × 7 | singletons nus et cachés | ≈ 10 |
| mercredi, jeudi | **moyen** | 8 × 8 | chiffre « pointé » | ≈ 8,5 |
| vendredi, samedi | **difficile** | 9 × 9 | paires et triplets, nus et cachés | ≈ 9 |
| dimanche | **expert** | 9 × 9 | une hypothèse menant à une impasse | ≈ 8 |

Le générateur tire un découpage en zones (surtout de 4 et 5 cases, une zone
d'une case pour 40 cases au plus), une grille complète au hasard pour ce
découpage, puis retire les chiffres un par un tant que la solution reste unique
et que la résolution « à la main » ne dépasse pas le niveau visé ; il garde la
grille si elle l'atteint. Détail des techniques dans
[`packages/shared/src/grader.ts`](packages/shared/src/grader.ts) (partagé : le
front s'en sert pour les indices).

Les exemples de la page « Techniques » et la grille du tutoriel sont trouvés par
la résolution elle-même (une vraie grille, au moment où la technique sert) et
versionnés dans `packages/web/src/lib/examples.ts` ; les tests vérifient qu'ils
sont justes. Pour les refaire :

```sh
npm run --workspace @tectonik/generator examples
```

Chaque jour a sa propre graine (graine globale + date) : relancer sur une période
plus longue redonne les mêmes grilles, et le seed utilise `INSERT OR IGNORE`,
donc il se réapplique sans toucher aux jours déjà en base. Le seed est gardé
hors de `migrations/` pour cette raison (une migration ne s'applique qu'une fois).

## Lancer en local

```sh
npm run db:local                      # migrations + seed dans la base D1 locale
npm run build:web                     # le Worker sert web/dist : il doit exister
# terminal 1 : Worker + D1 local
npm run dev:worker                    # http://localhost:8787
# terminal 2 : front avec proxy /api → 8787
npm run dev:web                       # http://localhost:5173
# test de bout en bout de l'API (deux joueurs, amis, chrono, classement, saison)
node packages/worker/scripts/smoke.mjs http://localhost:8787
# test d'interface (Chromium via playwright-core : profil créé au premier geste, duel, petite zone, indices,
# image du résultat, appui long, « chiffre d'abord », tutoriel, entraînement, statistiques et face-à-face,
# calendrier, techniques, ajout d'ami, transfert de profil)
# tâche planifiée (ménage des profils vides) : lancer le Worker avec --test-scheduled puis
curl "http://127.0.0.1:8787/cdn-cgi/handler/scheduled?cron=23+3+*+*+*"
node packages/web/scripts/ui-test.mjs http://127.0.0.1:5173
```

## Déployer

La base D1 `tectonik` existe déjà (Europe de l'Ouest, schéma `0001` appliqué).
Le Worker est rattaché aux domaines `tectonik.app` et `www.tectonik.app`
(`routes` dans `packages/worker/wrangler.toml`, DNS créé par Cloudflare au
déploiement ; la zone doit être sur le même compte), et reste servi sur
`tectonik.<compte>.workers.dev`. À chaque mise à jour :

```sh
npm run db:migrate    # migrations sur la base D1 distante
npm run db:seed       # grilles (INSERT OR IGNORE, sans risque à relancer)
npm run deploy        # build du front puis Worker (assets + API)
npm run release       # les trois à la suite
```

Le front est construit sans `VITE_API_URL` : il appelle `/api` sur sa propre
origine.

### Depuis Termux (Android)

`workerd` (le moteur de `wrangler dev`) n'existe pas pour Android et son paquet
plante dès qu'on le charge, ce qui empêche `wrangler` de démarrer. Le
déploiement n'en a pas besoin : on installe sans scripts et on neutralise ce
chargement (à refaire après chaque `npm install`).

```sh
pkg update -y && pkg install -y git gh nodejs-lts   # Node 22 ou plus
gh auth login && gh repo clone 4rtefakt/tectonik && cd tectonik
npm install --ignore-scripts
find node_modules -path '*/workerd/lib/main.js' -exec sed -i 's/^var { binPath } = generateBinPath();/var binPath; try { ({ binPath } = generateBinPath()); } catch { binPath = ""; }/' {} +
npx wrangler login
npm run release
```

Le seed est public, solutions comprises : ce n'est pas pire qu'une appli de
résolution, et le classement ne réunit que des amis. Pour la même raison, la
solution est envoyée au client avec la grille, pour que la vérification
automatique signale aussi les chiffres faux.
