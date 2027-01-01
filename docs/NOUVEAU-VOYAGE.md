# Démarrer un nouveau voyage à partir de ce modèle

Ce dépôt est un **modèle** de carnet de voyage : une PWA statique (GitHub Pages, aucun build, aucune dépendance npm), tirée du carnet « Japon 2026 ». Tout le contenu du voyage vit dans `data/*.json` ; le code ne contient aucun lieu, date, hôtel ni prix.

## 1. Créer le dépôt du voyage
1. Ce modèle est livré sur la branche `voyage-modele` du dépôt Japon (historique neuf, un seul commit). Le pousser comme **`main` d'un dépôt séparé** : `git remote set-url origin <nouveau-depot> && git push -u origin voyage-modele:main`, puis cocher **Template repository** dans les réglages. Dépôt **public** : la page « famille » du Carnet lit le journal par `raw.githubusercontent.com`, ce qui exige un dépôt public. (Ne pas utiliser « Use this template » sur le dépôt Japon : il copierait `main`, donc tout le voyage.)
2. Cloner le nouveau dépôt.

## 2. Donner à l’app son propre identifiant (obligatoire)
Tous les voyages publiés sur le même compte partagent la même origine (`<compte>.github.io`) : sans identifiant propre, leurs clés de stockage local et leurs caches se mélangeraient (jeton, journal, liste de préparatifs, souvenirs).

```sh
node scripts/init-trip.mjs <id-en-minuscules> <année> "Titre du voyage"     # ex. : node scripts/init-trip.mjs islande 2027 "Islande 2027"
npm run precache && npm run check
```

## 3. Remplir les données (`data/*.json`)
Valider à chaque étape : `npm run validate` (contrôle aussi que les dates de `trip.json` correspondent au premier et au dernier jour, que `timezone`, `currency`, `country` et `lang` sont renseignés, et que chaque mp3 est crédité).

| Fichier | Contenu |
|---|---|
| `trip.json` | titre, dates, voyageurs, **fuseau horaire** (`timezone`), **devise** (`currency`), **pays** (`country`), langue des phrases (`lang`), taux par défaut, numéros d’urgence, jours fériés, dépôt du journal (`journal.repo` = `compte/depot`), souvenirs (franchise, personnes, détaxe facultative) |
| `cities.json` | `countryBounds` (emprise du pays) + villes : centre, emprise de carte, séjours et hôtels |
| `days.json` | le programme jour par jour (déplacements, idées avec coordonnées) |
| `legs.json`, `journeys.json` | trajets (horaires, statut, réservations) et trajets en plusieurs étapes |
| `prep.json` | rappels « à faire » et budget |
| `phrases.json`, `places-meta.json`, `practical.json` | phrases utiles, horaires et durées, infos pratiques |
| `photos.json` | photos des lieux (auteur + licence obligatoires) et règles titre → lieu |
| `sounds.json` | ambiances musicales de la story (les morceaux sont dans `audio/`, sous licence libre) |

- Photos : déposer les fichiers dans `img/activities/` (lieux) et `img/hotels/` (hôtels), puis `npm run photos` (compression) et `npm run thumbs` (vignettes, ImageMagick requis).
- Icône : remplacer `img/logo.svg`, puis `npm run icons` (Chromium headless).
- **Devise** : `trip.json › currency` = `{ code, symbol, name, decimals, quick }` (`decimals` : 0 pour le yen ou le baht, 2 pour la livre ou le dollar). **Voyage en euros** : mettre `currency.code` à `"EUR"` : le convertisseur est masqué et Souvenirs n’affiche qu’un seul montant.
- **Phrases** : `data/phrases.json` ne contient que des textes « (à remplacer) » : `jp` = langue locale, `ro` = prononciation ; `trip.json › lang` = code de la langue (`lang=` HTML).
- **Un seul fuseau horaire par voyage** (`trip.json › timezone`, heure d'été gérée).
- **Musiques** : chaque mp3 de `audio/` doit être crédité dans `data/sounds.json` (auteur, source, licence : le validateur le vérifie). Remplacer `sounds.json` sans garder les crédits des morceaux conservés enfreint les licences CC BY / CC BY-SA.

## 4. Journal partagé (facultatif)
- `data/trip.json` › `journal.repo` = `compte/depot`. Vide : la synchro est désactivée.
- Créer un **jeton GitHub « fine-grained »** limité à ce seul dépôt, droit **Contents : lecture et écriture**. Le coller dans Réglages › Journal partagé sur chaque téléphone. **Jamais dans le dépôt.**
- La branche `journal` est créée automatiquement à la première synchro.

## 5. Publier
1. GitHub › Settings › Pages › Deploy from branch `main` / racine (`.nojekyll` est déjà présent).
2. À chaque changement terminé : `npm run check`, `npm run version:bump` (sinon les téléphones gardent l’ancienne version en cache), commit, push.
3. Sur iPhone : ajouter à l’écran d’accueil ; après une mise à jour, Réglages › Rafraîchir l’application.

## 6. Règles à garder
- Aucun numéro de réservation, de billet ni jeton dans un dépôt public.
- Le contenu du voyage reste dans `data/*.json` uniquement (voir `CLAUDE.md`).
- Le passé du voyage est une archive : ne pas réécrire les jours écoulés ni le journal.

## 7. Récupérer les correctifs de code du modèle
Les historiques sont sans lien (le modèle a un historique neuf) :
```sh
git remote add modele https://github.com/<compte>/<modele> && git fetch modele
git cherry-pick -x <sha>          # un commit de code du modèle
# ou, pour un bloc : git diff <dernier-sync>..modele/main -- src styles scripts lib index.html sw.js | git apply -3
```
Noter le SHA du dernier report dans `.upstream-sync`. Les préfixes propres au voyage (`<id>-trip-<année>`) sont répartis dans `sw.js`, `src/config.js`, `index.html`, `package.json`, `scripts/bump-version.mjs` et plusieurs modules (`core/checklist-store.js`, `pwa/journal-store.js`, `shared/cache-names.js`, `ui/…`) : après un report, relancer `node scripts/init-trip.mjs <id> <année>` remet tout d'aplomb. Règle : un commit ne mélange jamais code et données.

## Ce qui change par rapport au carnet Japon
Le code a été rendu générique (comportement identique pour le Japon, à quelques détails près : la limite de déplacement de la carte est calculée à partir de `countryBounds` et non plus fixe ; « JST » n’apparaît plus sans `tzLabel` ; la plage de contrôle du taux de change est plus large) : fuseau horaire (`tripZone`, heure d’été gérée), devise et pays lus dans `trip.json`, emprise de carte dans `cities.json › countryBounds`, validateur plus souple (nom local `jp` facultatif, détaxe facultative, 1 personne ou plus), préfixes de stockage dérivés d’un identifiant (`APP_ID`, `APP_YEAR` dans `src/config.js`).

**Tests à récrire.** 23 tests du carnet Japon vérifiaient des identifiants précis de ce voyage (Tokyo, Kyoto jour 12, Fuji-Kanazawa…) et ont été retirés : ils sont dans l’historique du dépôt Japon. À remplacer par des tests sur vos propres données (jours, séjours, trajets, photos) une fois le voyage rempli. Liste : `docs/TESTS-A-RECRIRE.md`.
