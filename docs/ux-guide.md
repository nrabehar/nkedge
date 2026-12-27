# Guide UX de NkEdge

À lire avant d'ajouter ou de modifier un écran.

## Pour qui

Ces besoins viennent de notre analyse du produit, pas d'entretiens. À corriger dès que de vrais utilisateurs les contredisent.

| Personne | Ce qu'elle veut | Où |
| --- | --- | --- |
| Membre, souvent non technique | Savoir s'il y a quelque chose à faire maintenant, et pourquoi | Accueil, graphique |
| Responsable des données | Voir ce qui ne marche plus et le réparer sans chercher | Monitor, Sources, Fundamentals |
| Responsable des signaux | Activer un modèle et comprendre s'il est fiable | Signals, Library |
| Responsable des personnes | Inviter, donner ou retirer un accès, comprendre qui peut quoi | People |
| Propriétaire | Régler la sécurité, l'IA et les clés | Security, AI, Secrets |

## Navigation

- Le détail d'un élément s'ouvre sur la page en cours. Le fermer rend la même page, au même endroit.
- Un lien vers une autre section affiche « Back to … » en haut de la page d'arrivée. Le menu et le fil d'Ariane n'en affichent pas.
- Un lien vers une page interdite devient du texte. Une page interdite ouverte par son adresse dit quel accès manque.

## Quel composant, quand

| Situation | Composant |
| --- | --- |
| Moins de 7 choix à comparer | Cartes ou boutons radio |
| 7 à 12 choix | Liste déroulante |
| Plus de 12 choix | Liste avec recherche (automatique dans `Select`) |
| 10 lignes ou moins | Liste seule, sans recherche ni filtre |
| Plus de 10 lignes | Recherche ou filtre |
| Plus de 25 lignes | 25 lignes, puis un bouton pour la suite |
| Créer ou modifier en une étape | Modale |
| Regarder un détail sans perdre la page | Tiroir |
| Travail long ou en plusieurs étapes | Page |
| Action irréversible | Confirmation qui dit la conséquence |

Les seuils de 10 lignes et de 12 choix sont les nôtres : aucune source ne donne de chiffre exact.

## Réglages

- Ce que l'on peut créer, on peut le modifier, avec le même formulaire.
- Une valeur qui change le comportement du produit se règle à l'écran, avec une valeur conseillée.
- Les réglages rares sont repliés. L'unité est toujours écrite.

## Textes

- Des mots courants, des phrases de moins de 20 mots.
- Un écran vide dit quoi faire ensuite.
- Un statut ne contredit jamais un autre : si les prix n'arrivent plus, rien n'affiche « Live ».

## Sources

- [Elastic, choisir un composant de sélection](https://eui.elastic.co/docs/components/forms/selection/overview/)
- [GOV.UK, boutons radio](https://design-system.service.gov.uk/components/radios/)
- [Smashing Magazine, pagination et « voir plus »](https://smashingmagazine.com/2016/03/pagination-infinite-scrolling-load-more-buttons)
- [Carbon, filtres](https://carbondesignsystem.com/patterns/filtering/)
- [NN/g, modales](https://www.nngroup.com/articles/modal-nonmodal-dialog/)
- [NN/g, révélation progressive](https://www.nngroup.com/articles/progressive-disclosure/)
- [NN/g, langage simple](https://www.nngroup.com/articles/plain-language-experts/)

## Recommandation

- « Buy » et « Sell » n'apparaissent que si la même règle a gagné de l'argent sur le passé, frais compris. Sinon on écrit « Leaning up » ou « Leaning down », avec le résultat du test.
- La jauge est pâle tant que la règle n'est pas prouvée.
- Une annonce importante proche affiche « Wait ». Une économie prouvée qui dit le contraire affiche « Stay out ».
- Le prix et l'économie sont toujours montrés côte à côte, avec le même poids visuel. L'économie dit son effet sur le prix (« Pushes up »), jamais son propre mouvement.
- La recherche automatique choisit une seule règle, puis la juge une seule fois sur des mois jamais vus. Un échec est affiché, pas caché.
