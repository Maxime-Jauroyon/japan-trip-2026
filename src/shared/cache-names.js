/* Noms des caches du navigateur : ce que « Rafraîchir l’application » peut vider, et ce qu’il doit garder. */

/** Préfixe des caches du CODE de l’app (un par version, ex. voyage-trip-2027-v249) : les seuls à jeter pour récupérer une version propre. */
export const APP_CACHE_PREFIX = "voyage-trip-2027-";

/**
 * Caches à supprimer pour rafraîchir l’app. Tout le reste est gardé : photos et vidéos du journal (voyage-journal-v1), images du
 * site (voyage-img-v1, remises à jour par empreinte), musiques (voyage-audio-v1) et cartes hors ligne (voyage-tiles-v1) — sinon
 * tout se retélécharge, ce qui est long et coûte des données en voyage.
 */
export const cachesToClear = (keys) => (keys || []).filter((k) => String(k).startsWith(APP_CACHE_PREFIX));
