# Journal de travail

Ce document est tenu à jour au fil du travail : il liste ce qui a été fait, vérifié, et ce qui reste à améliorer.

## 2026-12-23 — Connexion et contrôle d'accès

### Fait et vérifié
- **Connexion sans mot de passe** : clé d'accès (passkey : empreinte, visage, verrouillage de l'appareil, clé de sécurité, téléphone), comptes OAuth / OpenID Connect ajoutés par l'administration, et clés biométriques d'appareil pour les applications mobiles. Aucun mot de passe nulle part.
- **Création de compte** : sur invitation par défaut (lien à usage limité, avec date d'expiration et accès accordés d'avance) ; inscription ouverte réglable.
- **Accès par relations, sans rôles** : chaque droit vient d'une relation (« propriétaire de la plateforme », « membre du groupe », « gestionnaire des accès »…), avec groupes, accès temporaires et explication de « pourquoi telle personne a ce droit ». Tout est refusé par défaut : l'API refuse de démarrer si une route ne déclare pas qui peut l'appeler.
- **Sécurité des sessions** : sessions navigateur par cookie, jetons d'application à durée courte renouvelés avec détection de vol, confirmation d'identité demandée avant les actions sensibles, protection contre les requêtes venant d'un autre site, limitation des tentatives.
- **Intégrations** : jetons d'API personnels limités aux portées choisies, comptes de service pour les scripts et automatisations, applications mobiles déclarées.
- **Bibliothèque Python** : le client envoie un jeton d’API (paramètre `token` ou variable `NKEDGE_TOKEN`) pour fonctionner contre une instance protégée.
- **Mobile** : connexion par code échangé avec preuve (PKCE), jetons d'accès et de renouvellement, fichiers d'association iOS et Android servis sous `/.well-known/`.
- **Espace Compte** : profil, clés d'accès, comptes liés, appareils, sessions (avec déconnexion à distance), jetons d'API, accès détenus, activité récente, export des données et suppression du compte.
- **Administration › Accès** : utilisateurs, groupes, permissions (accorder, retirer, expliquer, lister qui a accès), comptes de service, invitations, méthodes de connexion, applications mobiles, réglages de sécurité, journal d'audit. Chaque page et chaque action n'apparaît que si la personne a le droit correspondant.
- **Recherche de personnes** : un membre retrouve un collègue par son nom sans voir son adresse e-mail ; la liste des accès ne montre à chacun que ce qu'il peut voir.
- **Mode développement** : en local, tout est accessible sans se connecter (badge « Dev » en haut). Ce mode est refusé au démarrage hors développement.

### Vérifié
- Scénarios de bout en bout contre une base jetable en mode production : invitation, inscription par passkey, connexion, confirmation d'identité, jetons d'application et de renouvellement, jetons d'API, comptes de service, groupes, accès temporaires, refus attendus, connexion OAuth avec un fournisseur de test.
- Dans le vrai navigateur (Edge, authentificateur virtuel) : redirection vers la connexion, inscription par invitation, page Compte, toutes les pages Administration › Accès, fenêtre de confirmation d'identité, déconnexion puis reconnexion par passkey, mode développement sans connexion.

### Mise en service
- Appliquer la migration `20261224000000_auth_foundation` (nouveaux schémas `auth` et `authz`), puis créer la première invitation propriétaire avec `node scripts/auth-invite.mjs --relation owner`.
- Le proxy de production doit transmettre `/.well-known/` à l'API.

## 2026-12-23 — Fin des valeurs fixées dans le code

### Fait et vérifié
- **Catégories de marché fournies par le serveur** : chaque fournisseur déclare à quelle catégorie correspond chacun de ses types (devises, crypto, indices…). Le filtre de la recherche et l'état du marché s'appuient dessus au lieu de deviner à partir de mots-clés.
- **Limites du serveur publiées** (`GET /api/v1/limits`) : nombre maximal de bougies et de symboles par requête ; les réglages ne peuvent pas les dépasser.
- **Nouvel onglet Données** : bougies par chargement, bougies des symboles comparés et des autres unités de temps, symboles par recherche, fréquence de vérification des dernières bougies et de rafraîchissement des comparaisons, nombre d'annulations, de mises en page et de modèles conservés.
- **Onglet Trading** : couleurs des trades gagnants et perdants, part des bougies gardée de côté pour valider une optimisation (en %), taille d'ordre par défaut, nombre maximal de symboles comparés, vitesse de départ et durée d'une bougie en relecture.
- **Onglet Alertes** : fréquence de vérification, hauteur, volume et durée du son, avec un bouton pour l'écouter.
- **Canevas** : police du graphique, couleurs des repères, des niveaux de prix, du dessin sélectionné, du stylo de présentation, du curseur et de son contour, palette des symboles comparés, taille et zone de prise des poignées de dessin.
- **Interface** : taille du texte de l'éditeur de scripts, nombre de résultats par groupe dans la barre de commande. Les dates (mois, jours, AM/PM, fuseau) suivent la langue choisie pour les nombres.

## 2026-12-23 — Graphique plus calme : outils en dock, plus de point qui pulse

### Fait et vérifié
- **Point qui pulse retiré** : plus de point animé au dernier prix sur le graphique, et les voyants d'état (flux, marché) ne clignotent plus. Le réglage correspondant disparaît.
- **Outils de dessin en dock flottant** : par défaut, les outils quittent la colonne de gauche et forment un dock sous le graphique ; leurs menus s'ouvrent vers le haut. Le graphique gagne toute la largeur. Réglage Interface › Disposition › Outils de dessin pour revenir à la colonne de gauche.
- **Barre du haut** : regroupée par usage (symbole et prix, unité de temps et type de graphique, études, alertes et relecture, annuler/rétablir, réglages) sans traits de séparation ; actions en texte discret qui s'éclaire au survol. Le prix ne s'entoure plus d'un bloc coloré à chaque tick : seule sa couleur change un instant.
- **Légende** : valeurs O/H/L/C et volume en couleur neutre, libellés discrets ; vente, écart et achat dans une seule pastille fine.
- **Barre du bas** : plages rapides dans une piste segmentée comme les unités de temps.
- **Volume** : opacité par défaut 18 % au lieu de 28 %.
- **Outils de développement** (TanStack) : masqués par défaut, affichés avec `VITE_DEVTOOLS=true` (`DEVTOOLS=true` pour la pile Docker).

### Vérifié dans le vrai navigateur (Edge)
- Dock affiché sous le graphique en sombre et en clair, menu d'un groupe d'outils ouvert vers le haut.
- Colonne de gauche rétablie quand le réglage est sur « Column on the left ».
- Plus de point animé au dernier prix.

## 2026-12-23 — Cône en indicateur, barre de prix, réglages d'interface

### Fait et vérifié
- **Volatility Horizon** devient un indicateur de la bibliothèque (catégorie volatilité) au lieu d'un dessin imposé sur tous les graphiques. Réglages : période de mesure, nombre de bougies dans le futur, deux largeurs de zone, couleur. Chaque bord porte la probabilité de rester dedans (68 %, 95 %) et le prix atteint.
- **Langage** : `draw path` accepte une liste de points donnée sur une seule bougie (équivalent de `polyline` en Pine).
- **Graphique** : la marge de droite s'agrandit seule quand un indicateur dessine au-delà de la dernière bougie ; les dessins placés entre deux bougies futures ne partent plus vers le bord gauche.
- **Loupe** : n'apparaît que sur une bougie ou à une distance réglable (12 px par défaut).
- **Barre du haut** : symbole avec son nom et sa source, dernier prix en grand (bref éclair vert ou rouge à chaque changement, désactivé en mouvement réduit), variation du jour, état du marché. Les unités de temps sont dans un sélecteur segmenté.
- **Barre du bas** : état du flux de prix (en direct, connexion, reconnexion, pas de flux), annoncé aux lecteurs d'écran ; plages rapides au choix.
- **Onglet Interface** : taille de l'interface (87,5 à 150 %), format des nombres (langue du navigateur ou au choix, appliqué aux prix, axes, volumes et statistiques), mouvement (suivre le système ou réduire), éléments des barres du haut et du bas.
- **Ce qui était fixé dans le code et devient réglable** : opacité et hauteur du volume, opacité des aires, opacité et taille du filigrane, saut de Maj + flèche, pas du zoom, pas des boutons de défilement, rayon de l'aimant faible, paramètres de Renko, line break, range, Kagi et point and figure.

### Vérifié dans le vrai navigateur (Edge, pile de dev)
- Indicateur ajouté par la barre de commande : cône lisse, prix aux quatre bords, place libre à droite.
- Loupe absente quand le curseur est loin des bougies.
- Navigateur en français : prix « 47 284,60 », axes et variations au même format.
- Onglet Interface affiché, flux « Live » en bas à droite.

## 2026-12-23 — Graphique : direction « Horizon »

### Fait et vérifié
- **Identité visuelle** : nouvelle palette d'encre légèrement teintée vers le turquoise de la marque (sombre et clair), rayons courts (2/4/6 px), plus de verre ni de flou. Mona Sans pour l'interface (largeur élargie pour les titres), Martian Mono pour les chiffres et le canevas du graphique (chiffres tabulaires, zéro barré). Geist est retiré.
- **Cône d'horizon** : devant la dernière bougie, la zone de prix attendue à 1σ et 2σ, calculée sur la volatilité réelle des 120 dernières bougies et élargie avec la racine du temps. Réglable dans les paramètres.
- **Pouls en direct** : point au dernier prix avec un anneau à chaque nouveau tick (désactivé si l'utilisateur réduit les animations).
- **Loupe au curseur** : heure, variation, O/H/L/C, amplitude, volume et indicateurs superposés, qui se retourne près des bords.
- **Navigation** : barre de zoom/défilement révélée au survol, bouton « revenir au dernier prix », carte de l'historique sous le graphique (glisser, redimensionner, cliquer pour centrer, clavier).
- **Barre de commande (Ctrl+K)** : une ligne comme « btc 4h rsi » applique le symbole, l'unité de temps et l'indicateur ensemble ; un mot sans symbole correspondant est signalé.
- **Accessibilité** : graphique au clavier (flèches, Maj, Début/Fin, +/−, Échap) avec annonce de chaque bougie aux lecteurs d'écran ; carte de l'historique en curseur natif ; mode daltonien bleu/orange ; états de chargement, d'erreur et de vide annoncés.
- **Finitions** : retour à la pression des boutons, infobulles plus rapides après la première, étiquette du compte à rebours lisible quelle que soit la couleur.

### Vérifié dans le vrai navigateur (Edge, pile de dev)
- Cône et pouls sur BTCUSD 1h, loupe en thème sombre et clair, mode daltonien.
- Carte de l'historique : clic pour centrer, touche Fin, texte annoncé « Showing … to … ».
- Clavier : flèche gauche annonce la bougie (ouverture, plus haut, plus bas, clôture, variation, volume).
- Barre de commande : « btc 4h rsi » propose la combinaison, « eth 4h » signale l'absence de symbole.

## 2026-12-22 — Bibliothèques et éditeur intelligent

### Fait et vérifié
- **Bibliothèques** : `import "Nom" as alias`, appel `alias.fonction(...)`, types, énumérations et constantes exportés (`export fn`, `export type`, `export enum`, `export let`). Les bibliothèques peuvent en importer d'autres ; les cycles, noms inconnus, membres non exportés, alias en double et scripts qui ne sont pas des bibliothèques sont signalés (L001 à L006).
- **Export Pine d'une bibliothèque** : `library("Nom")` et `export f(float x) =>`.
- **Registre web** : les scripts de type bibliothèque sont retrouvés par leur nom ; le cache de compilation est invalidé quand une bibliothèque change ; l'optimiseur reçoit les sources.
- **Éditeur** :
  - survol : type, qualificatif, signature et résumé ;
  - aide à la signature pendant la saisie d'un appel (paramètre actif en gras, arguments nommés compris) ;
  - F12 : aller à la définition ; F2 : renommer partout (refuse les mots-clés et les conflits) ;
  - correctifs rapides « Utiliser … » pour les noms inconnus (distance d'édition avec transposition) ;
  - complétions : types après `nom:`, noms de bibliothèques après `import "`, membres d'une bibliothèque après `alias.`, champs et méthodes selon le type avant le point, membres d'une énumération, noms locaux avec leur type, gabarits (`for`, `switch`, `enum`, `fn`, `enter long`, `draw line`, `trace`, etc.) ;
  - ouverture automatique du menu après `=`, `:` et `,` ;
  - arguments `nom=valeur` du style Python.
- **Langage** : `switch`, `enum` (aussi en paramètre déroulant), `varip`, `trace`, OCO (`group`), `shaped(forme, champ)`, `feed(url, champ)`.

### Vérifié dans le vrai navigateur (Edge, pile de dev)
- Survol d'une fonction (signature + résumé) et d'une variable (type + qualificatif).
- Aide à la signature : `sma(close, ` met le paramètre `length` en évidence.
- Menu de types après `sess: `, menu de valeurs après `style=`, menu de propriétés après `, wi`.
- F2 renomme partout, avec une boîte de saisie ; le menu des membres propose `prev` pour une série.

## 2026-12-22 — Importeur Pine Script

### Fait et vérifié
- Un script Pine (v4/v5) se traduit en NkScript : `importPine(source, { style })` dans `packages/script/src/import/`. Il renvoie le script, les avertissements (ligne + raison), les diagnostics de l'analyseur et un indicateur `ok`.
- Ce qui est traduit : en-têtes `indicator`/`strategy`/`library`, entrées `input.*` (types, bornes, groupes, options), `var`/`varip` avec réaffectations (devient `let x = … then …`, typé quand la valeur de départ est `na`), réaffectations simples et conditionnelles (`if`/`else if`/`else`), fonctions utilisateur, tuples (`macd`, `bb`, `supertrend`…), historique `x[n]`, ternaires, `nz`/`na`, `request.security`, couleurs (`color.new`, hexadécimal), `plot`/`hline`/`fill`/`bgcolor`/`barcolor`/`plotshape`/`plotchar`/`alertcondition`/`alert`, `strategy.entry/exit/close/cancel` (stop et limite rattachés à l'entrée, groupe OCO, stop-limite).
- Les boucles `for` (avec `by`, décomptes inclus) et `while` sont traduites : chaque boucle devient une fonction qui renvoie les variables qu'elle modifie (`if`/`else`, `break`, `continue` et boucles imbriquées compris). Vérifié par exécution (sommes, compteurs).
- Les tableaux Pine (`array.*`, style fonction et style méthode, constructeurs génériques `array.new<float>()`) deviennent des listes ; `var` donne une liste persistante d'une barre à l'autre.
- `label.new`, `line.new`, `box.new` deviennent des dessins (note, ligne, boîte) ; les poignées gardent une clé, ce qui permet `set_text`, `set_xy`, `set_y2`, `delete`… (position en barres convertie en temps).
- `switch` (en expression ou en instruction avec effets de bord) devient une chaîne de conditions.
- Types utilisateur (`type`, `Type.new`, mise à jour de champ), méthodes, dictionnaires (`map.*`), tables (`table.new`/`table.cell`), bibliothèques (`import`, `export`), règles de risque `strategy.risk.*`, trailing stop, `plotcandle`/`plotbar`/`plotarrow`, `display.none`, `time(tf)` / `time(tf, session)`.
- Les conditions numériques d'un `plotshape`/`alertcondition` (série avec `na`) sont réparées automatiquement en `!missing(...)` d'après les diagnostics de l'analyseur.
- Les noms qui sont des mots réservés de NkScript sont renommés (`level` devient `level_`).
- Ce qui n'est pas traduit est signalé, jamais ignoré en silence : une ligne de commentaire en tête du script donne la ligne Pine et la raison.
- Dans l'éditeur web, le bouton Importer accepte les fichiers `.pine` (ou tout fichier contenant `//@version`) et affiche le nombre de points à vérifier.
- Tests : `test/pine-import.test.ts` (22 cas), tous les scripts produits sont validés par l'analyseur.

## 2026-12-23 — Données financières

### Fait et vérifié
- Nouvelle fonction `financial(dataset, field)` : valeur d'un champ d'un jeu de données financières du symbole du graphique (résultats, dividendes, scissions, états financiers, séries économiques) à l'heure de la barre : dernier rapport qui n'est pas postérieur à la barre.
- Serveur : module `fundamentals` (`GET /v1/fundamentals?dataset=&symbol=` et `GET /v1/fundamentals/datasets`). La source est configurée par `FUNDAMENTALS_URL` (modèle avec `{dataset}` et `{symbol}`), les jeux autorisés par `FUNDAMENTALS_DATASETS`. La requête passe par le même relais que `feed` : liste d'hôtes autorisés, refus des adresses privées, taille et délai limités, cache. Sans source configurée, le serveur répond « fundamentals_not_configured » et les valeurs restent vides.
- Web : les clés `fundamental:<jeu>:<symbole>` sont chargées directement depuis le serveur, sans demande de consentement (rien ne quitte le navigateur vers un tiers).
- Importeur Pine : `request.earnings`, `request.dividends`, `request.splits`, `request.financial`, `request.economic` deviennent des appels à `financial`.
- Tests : script (`feed.test.ts`, `pine-import.test.ts`), API (`fundamentals.logic.test.ts`), web (`feed-store.test.ts`).
- Au passage : avertissements de lint résiduels dans `tick-bars.test.ts` supprimés.

### À améliorer ensuite
- Renommer le champ discriminant `kind` de l'arbre syntaxique (jugé peu parlant) : changement transversal, à faire en une seule passe.
- Importeur MQL5 (mis de côté pour le moment).
- Vérification visuelle : faite (voir section ci-dessous) ; reste l'import de bibliothèque et les quick-fix.

## 2026-12-23 Vérification visuelle (Edge, stack dev)

Vérifié : script NkScript (show/fill/shade/mark/paintbar/note), cellules `draw cell`, import d'un fichier `.pine` de bout en bout, journal de la fenêtre de données.

Corrigé :
- L'échelle de prix s'étirait à cause de `fill` (autoscale sur tout l'historique) : désormais limité à la plage visible.
- Les cellules de plusieurs `draw cell` se chevauchaient : un seul primitif de dessin par groupe d'indicateur, une cellule par (colonne, ligne).
- Le journal de la fenêtre de données affiche les traces les plus récentes en premier.

Note : ces commits ont été posés par erreur sur `feat/admin-pages` ; ils ont été repris sur `develop` (ea63af1, 9e1e1f8).

## 2026-12-23 Refonte visuelle du graphique

### Fait et vérifié
- La palette et les polices de l'application restent celles d'origine. Un jeton « chrome » existe pour les barres d'outils ; il vaut la couleur de fond, donc rien ne change à l'écran tant qu'on ne le modifie pas.
- Plus de capitales ni d'espacement élargi sur les libellés, plus de halo lumineux.
- Barre de navigation de l'historique (mini-courbe sous le graphique) supprimée : elle répétait le défilement et le zoom déjà disponibles.
- Dock d'outils flottant supprimé : les outils de dessin restent dans la colonne de gauche, qui ne recouvre plus le volume.
- La légende ne répète plus le nom du symbole déjà affiché dans l'en-tête (nouveau mode « aucun », par défaut). Le logo et le statut de marché ne sont proposés que si un titre est affiché.
- Boutons Vendre et Acheter de la légende : un clic ouvre le ticket de trading fictif, sélectionne le côté choisi et lui donne le focus ; Entrée confirme. L'ordre des boutons est le même partout (vendre à gauche, acheter à droite).
- Taille d'ordre par défaut exprimée en part de la marge libre (10 %), arrondie à deux chiffres significatifs : la même valeur convient au bitcoin comme aux devises. Le prix du ticket suit la précision du symbole.
- Vérifié dans Edge en thème sombre et clair : clic sur Acheter, ticket ouvert, Entrée, position créée.

## 2026-12-28 Plateforme

### Fait et vérifié
- **Travail enregistré sur le serveur** : graphiques, dessins, listes et réglages suivent la personne sur ses appareils. Deux appareils qui modifient en même temps sont réunis. Les versions précédentes se retrouvent dans **Account**. Tests : fusion, hors ligne, changement de compte, refus du serveur.
- **Navigation** : menu, barre en bas sur téléphone, recherche générale (`Ctrl K`) pour les pages, les graphiques et les actions.
- **Application installable** : icône, ouverture sans réseau, avis de nouvelle version. Installation, mise à jour et coupure du réseau essayées dans Chrome sur la version construite.
- **Premières étapes** sur l'accueil, selon les droits. Chaque étape se coche seule. La carte se ferme et se rappelle depuis la recherche.
- **Serveur** : état des services, disque et sauvegardes dans **Monitor**. Sauvegarde et restauration essayées sur la base réelle (7,4 millions de bougies) ; un fichier abîmé est refusé.
- **Chargement** : le premier téléchargement passe de 868 à 287 Ko. Chaque page charge le reste à l'ouverture.
- **Accessibilité** : 26 pages contrôlées avec axe en sombre, en clair et en taille téléphone. Aucun défaut grave, sauf des noms de boutons raccourcis sur le graphique.

### À améliorer ensuite
- Essayer la synchronisation avec deux vrais appareils et un vrai compte.
- Essayer l'installation sur un iPhone et un téléphone Android.
- Fournir un proxy de production essayé de bout en bout.
- Mettre à jour Prisma quand une version corrige les alertes de `npm audit` (`effect`, `mysql2`), qui touchent son outil en ligne de commande.
