# NkEdge

NkEdge collecte des prix et des données économiques, les analyse, teste des règles de trading et publie des signaux. Son graphique remplace TradingView au quotidien. Tout se règle à l'écran.

## Démarrer sur son ordinateur

Il faut Docker, avec 4 Go de mémoire libre.

```sh
docker compose -f compose.dev.yml up --build --watch
```

L'application répond sur <http://localhost:8090>. En développement, on entre sans compte : le mot « Dev » s'affiche en haut.

Pour enregistrer les clés d'un fournisseur de prix, il faut d'abord une clé de coffre dans le fichier `.env`, à la racine :

```sh
node api/scripts/gen-vault-key.mjs >> .env
```

Gardez cette clé : sans elle, les secrets enregistrés ne peuvent plus être lus.

## Ce qui tourne

| Service | Rôle |
| --- | --- |
| `web` | Le site |
| `api` | Les comptes, les données et les réglages |
| `collector` | La collecte des prix |
| `signals` | Les signaux, les alertes et les notifications |
| `fundamentals` | Les données économiques |
| `backup` | Les sauvegardes, à lancer avec `--profile backup` en développement |
| `postgres`, `redis` | Le stockage |

L'état de chaque service se lit dans l'application : **Admin, Monitor, Server**.

## Où trouver le code

| Dossier | Contenu |
| --- | --- |
| `web` | Le site (React) |
| `api` | Le serveur et ses tâches de fond (NestJS, Prisma) |
| `packages/script` | NkScript, le langage des indicateurs et des stratégies |
| `packages/icons` | Les icônes du graphique |
| `packages/python` | L'accès à NkScript depuis Python |
| `infra` | Le proxy de développement et les sauvegardes |
| `e2e` | Les vérifications dans un vrai navigateur |

## Vérifier son travail

Dans `web`, `api` et `packages/script` :

```sh
npm run typecheck
npm run lint
npm run format:check
npm run knip
npm test
```

`web` et `api` ont aussi `npm run boundaries`, qui contrôle les dépendances entre modules.

Dans un navigateur, l'application étant démarrée :

```sh
cd e2e
npm ci
npx playwright install chromium
npm test
```

Ces vérifications ouvrent chaque page en sombre, en clair et en taille téléphone. Elles ne modifient rien. Pour utiliser le Chrome déjà installé : `E2E_BROWSER=chrome npm test`.

## Documentation

- [Exploitation](docs/exploitation.md) : mise en ligne, sauvegarde, restauration, pannes
- [Guide d'interface](docs/ux-guide.md)
- [Équivalences avec Pine Script](docs/pine-parity.md)
- [Journal de travail](docs/journal-de-travail.md)
