/* Configuration de l’app (pas de contenu de voyage) : version, clés de stockage local, cache des tuiles. */

/** Identifiant et année du voyage : préfixent les clés de stockage local et les caches (scripts/init-trip.mjs les réécrit pour un nouveau voyage). */
export const APP_ID = "voyage";
export const APP_YEAR = "2027";

/** Version affichée — garder en sync avec sw.js (scripts/bump-version.mjs). */
export const APP_VERSION = "v420";

/* Clés localStorage (préfixe voyage-trip-, suffixe -vN pour migrer un format). */
export const CHECK_KEY = "voyage-trip-check-v1";
/** Souvenirs : achats, devise saisie et dernier porteur (par appareil). */
export const SOUVENIRS_KEY = "voyage-trip-souvenirs-v1";
export const FX_KEY = "voyage-trip-fx-rate-v1";
/** Dernier taux du jour récupéré en ligne { rate, at, date } et indicateur « taux saisi à la main ». */
export const FX_LIVE_KEY = "voyage-trip-fx-live-v1";
/** Carnet (famille) : instant du dernier moment déjà vu, pour signaler les nouveautés à la visite suivante. */
export const CARNET_SEEN_KEY = "voyage-trip-carnet-seen-v1";
export const FX_MANUAL_KEY = "voyage-trip-fx-manual-v1";
export const THEME_KEY = "voyage-trip-theme-v1";
export const MAP_RELIEF_KEY = "voyage-trip-map-relief-v1";
export const WEATHER_CACHE_KEY = "voyage-trip-weather-v1";
export const IOS_INSTALL_KEY = "voyage-trip-ios-install-dismiss-v1";
/** Carte « À faire » repoussée : date ISO du jour où elle a été masquée (revient le lendemain). */
export const TODO_SNOOZE_KEY = "voyage-trip-todo-snooze-v2";
/** Réservations de trajets marquées « faites » sur cet appareil (ids « trajet:lien »). */
export const TODO_DONE_KEY = "voyage-trip-todo-done-v2";
/** Section ouverte dans Préparatifs (todo, budget, infos). */
export const PREP_PANE_KEY = "voyage-trip-prep-pane-v1";
export const ONSITE_PANE_KEY = "voyage-trip-onsite-pane-v1";
export const OFFLINE_MAPS_KEY = "voyage-trip-offline-maps-v1";
/** Version pour laquelle la vue du pays a été pré-chargée en tâche de fond (ordinateur). */
/** Étapes du jour cochées « Fait » (carte « Et maintenant ? ») : { "AAAA-MM-JJ": [titres] }. */
export const DAY_PROGRESS_KEY = "voyage-trip-day-progress-v1";
/** Journal de voyage : jours saisis + synchro (cf. pwa/journal-store.js) et réglages (jeton, auteur). */
export const JOURNAL_KEY = "voyage-trip-journal-v1";
export const JOURNAL_CFG_KEY = "voyage-trip-journal-cfg-v1";
export const TILES_WARM_KEY = "voyage-trip-tiles-warm-v1";

/* Tuiles de carte : cache séparé conservé entre les versions (cf. map/offline-tiles.js, sw.js). */
export const TILE_CACHE = "voyage-tiles-v1";
export const TILE_PROTOCOL = "jtcache";
