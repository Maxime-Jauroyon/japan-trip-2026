/* Fuseau horaire du voyage (data/trip.json › timezone) : décalage à un instant donné (heure d’été comprise) et conversions.
   Le fuseau est fixé une fois au chargement des données (setTripZone, appelé par core/data.js). Pas de DOM. */

let ZONE = "Asia/Tokyo";

export function setTripZone(zone){ if (zone) ZONE = zone; }
export function tripZone(){ return ZONE; }

/** Décalage (minutes, positif à l’est de UTC) du fuseau du voyage à l’instant `ms`. */
export function tzOffsetMin(ms, zone = ZONE){
  try {
    const p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  } catch (_) { return 0; }
}

/** Instant (ms) d’une date « AAAA-MM-JJ » et d’une heure « HH:MM » vue dans le fuseau du voyage ; NaN si invalide. */
export function zonedToMs(iso, hm = "00:00", zone = ZONE){
  const guess = Date.parse(`${iso}T${hm}:00Z`);
  if (!Number.isFinite(guess)) return NaN;
  const first = guess - tzOffsetMin(guess, zone) * 60000;
  return guess - tzOffsetMin(first, zone) * 60000;
}
