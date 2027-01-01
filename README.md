# Modèle de carnet de voyage (issu de « Japon 2026 »)

> Ce dépôt est un **modèle** : pour démarrer un voyage, lire `docs/NOUVEAU-VOYAGE.md` (identifiant propre avec `scripts/init-trip.mjs`, remplissage de `data/*.json`, journal, publication).

Carnet de voyage interactif : carte 3D du pays, cartes des villes, programme jour par jour,
préparatifs, outils sur place. Site statique publié sur **GitHub Pages**, installable sur iPhone
(écran d’accueil) et utilisable **hors ligne**.

- Aucune étape de build : HTML + CSS + JavaScript en modules ES natifs.
- Toutes les infos du voyage sont dans `data/*.json` — le code ne contient aucun contenu de voyage.
- Carte : [MapLibre GL](https://maplibre.org) (vendorisé dans `lib/`), tuiles OpenFreeMap, relief AWS Terrain Tiles — sans clé API.

## Lancer en local

```sh
npm run serve        # → http://localhost:8000 (python3 -m http.server)
npm run check        # données + architecture + tests unitaires
npm run e2e          # (modèle : à adapter, il attend des données de test précises) Carnet dans un vrai navigateur (Playwright requis : PLAYWRIGHT_DIR=…/node_modules), réseau lent et capricieux
```

Node ≥ 20 suffit pour les scripts et tests (aucune dépendance npm).

## Arborescence

```
index.html            page unique (structure HTML, aucun contenu de voyage)
sw.js                 service worker : cache hors ligne de l’app
data/                 ← CONTENU DU VOYAGE (JSON)
  trip.json             titre, dates du voyage, voyageurs, taux ¥/€ par défaut
  cities.json           villes : hôtels/séjours (+ plages de jours), emprise de carte, étiquette, climat
  days.json             programme jour par jour (déplacements, idées, consignes)
  legs.json             trajets (horaires, statut, réservations, tracé sur la carte)
  journeys.json         trajets en plusieurs étapes (ex. Fuji → Tokyo → Kanazawa)
  prep.json             rappels « à faire » (billets, retraits), budget
  phrases.json          phrases utiles (générales + par contexte)
  places-meta.json      horaires / durées des activités
  practical.json        infos pratiques
  photos.json           photos des lieux (Wikimedia Commons, avec auteur + licence) et motif titre → lieu
  sounds.json           musiques de la story : motif titre → famille ; chaque famille = playlist de morceaux de audio/ (titre, auteur, licence)
src/                  code (modules ES)
  main.js               point d’entrée : charge data/ puis démarre carte + interface
  config.js             version de l’app, clés localStorage
  core/                 données chargées, état partagé, dates, DOM, environnement
  shared/               icônes SVG
  domain/               logique métier pure (jours, trajets, réservations, lieux, photos)
  map/                  carte MapLibre (contrôleur, styles, trajets, villes, hors ligne)
  ui/                   onglets, panneaux, vues (Préparatifs, Sur place, Réglages), alertes
  pwa/                  enregistrement du service worker
styles/               CSS par thème (tokens → base → … → mobile → standalone)
lib/maplibre/         MapLibre GL JS 5.24 (UMD, global `maplibregl`)
img/                  photos des hôtels et activités, logo
audio/                musiques (extraits mp3 de 75 s, CC BY / CC BY-SA, Jamendo ; téléchargés au premier usage) pour la story du Carnet
scripts/              outils Node (validation, précache, version, architecture)
tests/                tests unitaires (node:test)
```

## Journal partagé (ce qu’on a vraiment fait)

Statuts « fait / pas fait » des idées, notes et photos (réduites à ~300 Ko sur le téléphone, `journal/photos/`) : saisis dans l’app,
enregistrés sur le téléphone puis synchronisés avec la branche **`journal`** de ce dépôt (`journal/days/AAAA-MM-JJ.json`)
via l’API GitHub Contents (`src/pwa/journal-store.js`, fusion pure dans `src/domain/journal.js`).
Chaque téléphone qui écrit colle un jeton GitHub à portée limitée dans Réglages › Journal partagé ; sans jeton, l’onglet Carnet se lit quand même (lecture publique, seule) — c’est ce que voit la famille avec le simple lien de l’app. Le Carnet est pensé pour des gens qui ne sont pas sur les réseaux sociaux : deux onglets en toutes lettres (« Journées », « ❤️ Coups de cœur »), jours en dates, bouton « Actualiser » dans la ligne d’état, carte d’aide « Comment ça marche ? » au premier passage. Dépôt/branche : `data/trip.json` › `journal`.

## Modifier le voyage

1. Éditer le fichier JSON concerné dans `data/` (ex. ajouter une idée dans `days.json`,
   passer un trajet à `"status": "paid"` dans `legs.json`).
2. `npm run validate` — vérifie identifiants, références (villes, trajets, jours), coordonnées, dates.
3. Publier (voir plus bas).

**Ne touchez pas aux jours passés** (idées, météo, notes, journal, photos) : ils servent de souvenir du
voyage. On réorganise seulement à partir d’aujourd’hui.

Repères :
- **Ordre fixe** : un jour peut porter `"ordreFixe": true` — l’ordre de ses idées est imposé (déjà vécu, ou commandé par les heures de fermeture) ; les tests ne le réoptimisent pas.
- **Ordre par fermeture** : `"ordreFermeture": true` sur un jour = ses idées vont de ce qui ferme (ou est à faire avant) le plus tôt à ce qui ferme le plus tard ; l’heure vient de `places-meta.json` (`closes` = fermeture, `bestBefore` = « plutôt avant »). Un test vérifie l’ordre.
- **Coordonnées** : `lat` / `lng` en degrés décimaux. Une idée sans coordonnées n’a pas de pin.
- **Itinéraire du jour** (carte ville) : l’ordre des idées dans `days.json` est l’ordre de passage —
  départ de l’hôtel (ou de la gare le jour d’arrivée), retour à l’hôtel (ou à la gare le jour du
  départ). Les durées affichées sont des estimations (à pied ≤ 2 km, sinon transports).
- **Références** : un trajet pointe une ville par `{ "city": "tokyo" }` ou un point précis par
  `{ "id": "tokyo", "lat": …, "lng": … }` ; un jour référence ses trajets par `"leg": "<id>"`.
- **Statuts** : `paid`, `reserved`, `placeholder`.
- **Dates de réservation** : `openFrom` / `remindFrom` au format `AAAA-MM-JJ`.
- **Photos** : `photos.json` → `places.<lieu>` liste les fichiers de `img/activities/` avec auteur et
  licence (affichés sous chaque photo, obligatoire en Creative Commons). Le lieu d’une idée vient de
  son `"slug"` ou du premier motif de `rules` qui correspond au titre (mettre les motifs précis en premier).
  Après avoir ajouté ou remplacé une photo : `npm run thumbs` (vignettes légères des listes, ImageMagick requis).

## Publier une nouvelle version

```sh
npm run check
npm run version:bump      # v164 → v165 dans config.js, sw.js, index.html + précache
git commit -am "…" && git push
```

GitHub Pages sert la branche publiée telle quelle (`.nojekyll`). Sur l’iPhone, l’app se met à
jour toute seule à l’ouverture ; sinon **Réglages → Rafraîchir l’application** (les cartes
hors ligne sont conservées).

## Architecture du code

Dépendances **vers le bas uniquement** (vérifié par `npm run architecture`) :

```
config · core · shared   →   domain   →   map   →   ui · pwa   →   main.js
```

- **core/data.js** charge `data/*.json` et expose les structures (`CITIES`, `DAYS`, `LEGS`…) en
  liaisons « live » : à n’utiliser qu’après `loadData()`, jamais au chargement d’un module.
- **domain/** : fonctions pures sans DOM, testées dans `tests/`.
- **map/controller.js** est l’API de la carte pour l’UI (création, thème, relief, passage
  pays 3D ↔ ville 2D, cadrage des trajets). La carte n’importe jamais l’UI : les actions
  (ouvrir une ville, un trajet, un pin) passent par `core/hooks.js`, relié dans `main.js`.
- **core/state.js** : seul état partagé entre modules (`currentCity`, `panelContext`,
  `lastFocusAct`). Le reste de l’état appartient à son module ; l’état de la carte se modifie via
  les setters de `map/map-view.js`.
- Aucun module n’exécute de code au chargement (sauf `main.js`) : tout démarre par une fonction `init…`.

### Hors ligne

- `sw.js` met en cache l’app (code, styles, données, images) — liste générée par `npm run precache`.
- Les tuiles de carte passent par le protocole `jtcache://` (`src/map/offline-tiles.js`) : cache
  d’abord, réseau ensuite, dans un cache séparé (`voyage-tiles-v1`) conservé entre les versions.
  **Réglages → Télécharger les cartes hors ligne** pré-charge le pays et les villes.
