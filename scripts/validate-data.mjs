#!/usr/bin/env node
/* Vérifie la cohérence des données du voyage (data/*.json) :
   identifiants uniques, références (villes, trajets, journeys, jours), coordonnées,
   emprises de carte, dates. À lancer après chaque modification des données.
   Usage : node scripts/validate-data.mjs   (code de sortie 1 en cas d’erreur) */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validTicket } from "../src/domain/tickets.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, "data");   // DATA_DIR=tests/fixtures/data pour valider un jeu de test
const load = (name) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, name + ".json"), "utf8"));

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where} : ${msg}`);
/* Contenu manquant mais non bloquant (ex. photo pas encore ajoutée) */
const warn = (where, msg) => warnings.push(`${where} : ${msg}`);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = new Set(["paid", "reserved", "placeholder"]);

function checkUnique(list, where, key = "id") {
  const seen = new Set();
  list.forEach((x, i) => {
    if (!isStr(x[key])) err(`${where}[${i}]`, `${key} manquant`);
    else if (seen.has(x[key])) err(`${where}[${i}]`, `${key} en double « ${x[key]} »`);
    seen.add(x[key]);
  });
  return seen;
}
function checkCoord(p, where, optional = false) {
  if (!p || (p.lat == null && p.lng == null)) {
    if (!optional) err(where, "coordonnées manquantes");
    return false;
  }
  if (!isNum(p.lat) || p.lat < -90 || p.lat > 90) err(where, `latitude invalide ${p.lat}`);
  if (!isNum(p.lng) || p.lng < -180 || p.lng > 180) err(where, `longitude invalide ${p.lng}`);
  return true;
}
/** Vignette d’une photo (cf. scripts/make-thumbs.mjs et thumbOf dans src/domain/photos.js). */
const thumbPath = (p) => p.replace(/^\.\//, "").replace(/\/([^/]+?)\.(jpe?g|png|webp)$/i, "/thumb/$1.jpg");
const phraseRefs = [];   // [où, contexte] — vérifiés une fois phrases.json chargé
const inside = (b, p) => p.lng >= b.west && p.lng <= b.east && p.lat >= b.south && p.lat <= b.north;

// —— Villes ——
const citiesFile = load("cities");
const cities = citiesFile.cities;
const cityIds = checkUnique(cities, "cities");
const jb = citiesFile.countryBounds || citiesFile.japanBounds;   // japanBounds : ancien nom, encore accepté
if (!jb || !(jb.west < jb.east && jb.south < jb.north)) err("cities.countryBounds", "emprise invalide");
const stayIds = new Set();
cities.forEach((c) => {
  const w = `ville ${c.id}`;
  if (!isStr(c.name)) err(w, "name manquant");
  if (c.jp != null && !isStr(c.jp)) err(w, "jp (nom local) doit être un texte");
  checkCoord(c, w);
  const b = c.map && c.map.bounds;
  if (!b || !(b.west < b.east && b.south < b.north)) err(w, "map.bounds invalide");
  else if (!inside(b, c)) err(w, "le centre de la ville est hors de map.bounds");
  if (!c.map || !c.map.label || !["left", "right"].includes(c.map.label.side)) err(w, "map.label.side doit valoir left ou right");
  if (c.climate && !(isNum(c.climate.hi) && isNum(c.climate.lo) && c.climate.lo <= c.climate.hi)) err(w, "climate hi/lo invalide");
  (c.stays || []).forEach((s, i) => {
    const ws = `${w} séjour ${s.id || i}`;
    if (s.phrases) phraseRefs.push([ws, s.phrases]);
    if (!isStr(s.id)) err(ws, "id manquant");
    else if (stayIds.has(s.id)) err(ws, "id de séjour en double");
    stayIds.add(s.id);
    ["label", "from", "to"].forEach((k) => { if (!isStr(s[k])) err(ws, `${k} manquant`); });
    if (s.days && !(Number.isInteger(s.days.from ?? 1) && (s.days.to == null || s.days.to >= (s.days.from ?? 1)))) err(ws, "plage days invalide");
    const h = s.hotel;
    if (!h || !isStr(h.name)) { err(ws, "hôtel sans nom"); return; }
    if (h.status && !STATUSES.has(h.status)) err(ws, `statut inconnu ${h.status}`);
    if (h.lat != null && checkCoord(h, ws + " hôtel") && b && !inside(b, h)) err(ws, "hôtel hors de l’emprise de la ville");
    (h.photos || []).forEach((ph) => {
      if (!fs.existsSync(path.join(ROOT, ph))) err(ws, `photo introuvable ${ph}`);
      else if (!fs.existsSync(path.join(ROOT, thumbPath(ph)))) err(ws, `vignette manquante pour ${ph} (npm run thumbs)`);
    });
  });
});

// —— Trajets & journeys ——
const legs = load("legs");
const legIds = checkUnique(legs, "legs");
const journeys = load("journeys");
const journeyIds = checkUnique(journeys, "journeys");
const endpoint = (p, where) => {
  if (!p) return err(where, "extrémité manquante");
  if (p.city) { if (!cityIds.has(p.city)) err(where, `ville inconnue « ${p.city} »`); return; }
  if (p.id && !cityIds.has(p.id)) err(where, `ville inconnue « ${p.id} »`);
  checkCoord(p, where);
};
legs.forEach((l) => {
  if (l.status === "paid" && !validTicket(l.ticket)) err(`legs ${l.id}`, "ticket manquant ou invalide (kind connu, headline, steps) : comment montrer le billet sur place ?");
  else if (l.ticket && !validTicket(l.ticket)) err(`legs ${l.id}`, "ticket invalide (kind connu, headline, steps)");
  const w = `trajet ${l.id}`;
  ["title", "mode"].forEach((k) => { if (!isStr(l[k])) err(w, `${k} manquant`); });
  if (!STATUSES.has(l.status)) err(w, `statut inconnu ${l.status}`);
  endpoint(l.from, w + " from");
  endpoint(l.to, w + " to");
  (l.via || []).forEach((v, i) => checkCoord(v, `${w} via[${i}]`));
  if (l.curveSide && !["north", "south"].includes(l.curveSide)) err(w, `curveSide inconnu ${l.curveSide}`);
  if (l.journey && !journeyIds.has(l.journey)) err(w, `journey inconnu « ${l.journey} »`);
  [["fromStop", l.fromStop], ["toStop", l.toStop]].forEach(([k, s]) => {
    if (s && s.lat != null && checkCoord(s, `${w} ${k}`) && !/aéroport/i.test(s.kind || "")
      && !cities.some((c) => c.map && c.map.bounds && inside(c.map.bounds, s))) err(w, `${k} hors de toute ville du voyage`);
  });
  ((l.bookings && l.bookings.links) || []).forEach((link, i) => {
    const wl = `${w} réservation ${i}`;
    if (!/^https:\/\//.test(link.url || "")) err(wl, "url https manquante");
    if (link.openFrom && !ISO.test(link.openFrom)) err(wl, `openFrom doit être AAAA-MM-JJ (${link.openFrom})`);
  });
});

// —— Jours ——
const days = load("days");
days.forEach((d, i) => {
  const w = `jour ${d.n}`;
  if (d.n !== i + 1) err(w, `numérotation attendue ${i + 1}`);
  if (!cityIds.has(d.city)) err(w, `ville inconnue « ${d.city} »`);
  if (d.extraCity && !cityIds.has(d.extraCity)) err(w, `extraCity inconnue « ${d.extraCity} »`);
  [...(d.ideas || []), ...(d.ideasAfter || [])].forEach((a) => {
    if (a.goshuin != null && !["oui", "non", "possible"].includes(a.goshuin)) err(`${w} « ${a.title} »`, "goshuin : oui, non ou possible attendu");
    if (a.goshuinNote != null && !String(a.goshuinNote).trim()) err(`${w} « ${a.title} »`, "goshuinNote vide");
  });
  if (d.ordreFermeture != null && typeof d.ordreFermeture !== "boolean") err(w, "ordreFermeture doit être un booléen");
  if (d.ordreFixe != null && typeof d.ordreFixe !== "boolean") err(w, "ordreFixe doit être un booléen");
  if (d.wake != null && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.wake.time || "") || !String(d.wake.why || "").trim())) err(w, "wake : { time: \"HH:MM\", why } attendu");
  if (!/^\d{1,2} \p{L}+\.? \d{4}$/u.test(d.date || "")) err(w, `date au format « 8 nov 2026 » attendue (${d.date})`);
  (d.moves || []).forEach((m, k) => {
    if (m.leg && !legIds.has(m.leg)) err(`${w} déplacement ${k}`, `trajet inconnu « ${m.leg} »`);
    if (m.journey && !journeyIds.has(m.journey)) err(`${w} déplacement ${k}`, `journey inconnu « ${m.journey} »`);
  });
  if (d.reminders != null && !Array.isArray(d.reminders)) err(w, "reminders doit être une liste");
  (d.reminders || []).forEach((r, k) => { if (!isStr(r.title)) err(`${w} reminders[${k}]`, "title manquant"); });
  ["ideas", "ideasAfter"].forEach((key) => (d[key] || []).forEach((a, k) => {
    const wa = `${w} ${key}[${k}] « ${a.title} »`;
    if (!isStr(a.title)) err(wa, "titre manquant");
    if (a.mapsQuery != null && !isStr(a.mapsQuery)) err(wa, "mapsQuery : texte non vide attendu (nom + adresse du lieu)");
    if (a.phrases) phraseRefs.push([wa, a.phrases]);
    if ((a.lat != null || a.lng != null) && checkCoord(a, wa)) {
      // Un pin mal géocodé tombe souvent dans une autre région : il doit être dans l’emprise d’une ville
      if (!cities.some((c) => c.map && c.map.bounds && inside(c.map.bounds, a))) err(wa, "coordonnées hors de toute ville du voyage");
    }
  }));
  // Deux idées consécutives au même point : l’itinéraire n’en garde qu’une et l’autre passerait en « Autres idées »
  const seq = [].concat(d.ideas || [], d.ideasAfter || []).filter((a) => a.lat != null && a.lng != null);
  for (let k = 1; k < seq.length; k++) {
    if (Math.abs(seq[k].lat - seq[k - 1].lat) <= 1e-5 && Math.abs(seq[k].lng - seq[k - 1].lng) <= 1e-5) {
      err(`${w} « ${seq[k].title} »`, `mêmes coordonnées que « ${seq[k - 1].title} » juste avant : décaler un peu l’une des deux (sinon elle passe en « Autres idées »)`);
    }
  }
});
journeys.forEach((j) => {
  const w = `journey ${j.id}`;
  (j.legs || []).forEach((id) => { if (!legIds.has(id)) err(w, `trajet inconnu « ${id} »`); });
  if (j.day != null && !days.some((d) => d.n === j.day)) err(w, `jour inconnu ${j.day}`);
});

// —— Préparatifs, phrases, voyage ——
const prep = load("prep");
checkUnique(prep.checks, "prep.checks");
prep.checks.forEach((c) => {
  if (c.remindFrom && !ISO.test(c.remindFrom)) err(`prep ${c.id}`, `remindFrom doit être AAAA-MM-JJ (${c.remindFrom})`);
});
(prep.budget || []).forEach((b, i) => {
  const w = `prep.budget[${i}] (${b.label})`;
  if (b.locked != null && typeof b.locked !== "boolean") err(w, "locked doit être un booléen");
});
const phrases = load("phrases");
const checkPhrase = (where) => (p, i) => {
  if (!isStr(p.fr) || !isStr(p.jp) || !isStr(p.ro)) err(`${where} phrase ${i}`, "fr / jp / ro manquant");
};
(phrases.onsite || []).forEach((g, k) => {
  if (!isStr(g.title) || !Array.isArray(g.phrases) || !g.phrases.length) err(`phrases.onsite[${k}]`, "title + phrases attendus");
  else g.phrases.forEach(checkPhrase(`phrases.onsite « ${g.title} »`));
});
Object.entries(phrases.context || {}).forEach(([key, c]) => {
  if (!isStr(c.label) || !Array.isArray(c.phrases) || !c.phrases.length) err(`phrases.context.${key}`, "label + phrases attendus");
  else c.phrases.forEach(checkPhrase(`phrases.context.${key}`));
});
const daily = phrases.daily || { basics: [], periods: [] };
(daily.basics || []).forEach(checkPhrase("phrases.daily.basics"));
(daily.periods || []).forEach((per, k) => {
  const w = `phrases.daily.periods[${k}]`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(per.from || "")) err(w, "from : HH:MM attendu");
  if (k && per.from <= daily.periods[k - 1].from) err(w, "périodes à ranger par heure croissante");
  if (!isStr(per.label)) err(w, "label manquant");
  checkPhrase(`${w}.hello`)(per.hello || {}, 0);
  checkPhrase(`${w}.bye`)(per.bye || {}, 0);
});
// Contexte imposé sur un lieu / un séjour (« phrases »: "park") : doit exister
phraseRefs.forEach(([where, key]) => {
  if (!phrases.context || !phrases.context[key]) err(where, `contexte de phrases inconnu « ${key} »`);
});
const trip = load("trip");
(trip.emergency || []).forEach((e, i) => {
  if (!isStr(e.label) || !/^\+?[0-9]{3,15}$/.test(e.number || "")) err(`trip.emergency[${i}]`, "label + number (chiffres, + autorisé) attendus");
});
["title", "shortTitle", "datesLabel", "datesLabelLong", "startLabel", "climateMonth"].forEach((k) => {
  if (!isStr(trip[k])) err("trip", `${k} manquant`);
});
if (!ISO.test(trip.startDate || "") || !ISO.test(trip.endDate || "") || trip.startDate > trip.endDate) err("trip", "startDate / endDate (AAAA-MM-JJ) invalides");
if (!Array.isArray(trip.travelers) || !trip.travelers.length) err("trip", "travelers vide");
if (!isNum(trip.fxDefault) || trip.fxDefault <= 0) err("trip", "fxDefault invalide");
if (!isStr(trip.timezone)) err("trip.timezone", "fuseau horaire requis (ex. \"Europe/Paris\") : sans lui l’app retombe sur Asia/Tokyo");
if (!isStr(trip.lang)) err("trip.lang", "code de langue des phrases requis (ex. \"fr\", \"th\")");
if (trip.currency == null) err("trip.currency", "devise requise");
if (trip.country == null) err("trip.country", "pays requis");
if (trip.timezone != null) { try { new Intl.DateTimeFormat("en", { timeZone: trip.timezone }); } catch (_) { err("trip.timezone", `fuseau inconnu ${trip.timezone}`); } }
if (trip.currency != null && (!isStr(trip.currency.code) || !isStr(trip.currency.symbol) || !isStr(trip.currency.name) || !Array.isArray(trip.currency.quick) || !trip.currency.quick.every(isNum) || (trip.currency.decimals != null && !(Number.isInteger(trip.currency.decimals) && trip.currency.decimals >= 0 && trip.currency.decimals <= 3)))) err("trip.currency", "code, symbol, name et quick attendus");
if (trip.country != null && (!isStr(trip.country.name) || !isStr(trip.country.in) || !isStr(trip.country.from))) err("trip.country", "name, in et from attendus");
const sv = trip.souvenirs || {};
if (!isNum(sv.franchiseEur) || sv.franchiseEur <= 0) err("trip.souvenirs", "franchiseEur invalide");
if (sv.detaxeMinYen != null && (!isNum(sv.detaxeMinYen) || sv.detaxeMinYen <= 0)) err("trip.souvenirs", "detaxeMinYen invalide (facultatif)");
if (!Array.isArray(sv.personnes) || sv.personnes.length < 1 || !sv.personnes.every(isStr)) err("trip.souvenirs", "personnes : au moins 1 nom attendu");
load("practical").forEach((p, i) => { if (!isStr(p.title) || !Array.isArray(p.items)) err(`practical[${i}]`, "title / items"); });
{
  const iso = (d) => { const m = String(d.date || "").match(/^(\d{1,2}) (\p{L}+)\.? (\d{4})$/u); const k = m ? ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"].findIndex((p) => m[2].toLowerCase().startsWith(p)) : -1; return m && k >= 0 ? `${m[3]}-${String(k + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null; };
  const all = load("days");
  if (all.length && iso(all[0]) && iso(all[0]) !== trip.startDate) err("trip.startDate", `${trip.startDate} ne correspond pas au premier jour (${all[0].date})`);
  if (all.length && iso(all[all.length - 1]) && iso(all[all.length - 1]) !== trip.endDate) err("trip.endDate", `${trip.endDate} ne correspond pas au dernier jour (${all[all.length - 1].date})`);
}
(trip.holidays || []).forEach((h, i) => { if (!ISO.test(h)) err(`trip.holidays[${i}]`, "date AAAA-MM-JJ attendue"); });
Object.entries(load("places-meta")).forEach(([slug, m]) => {
  ["closes", "bestBefore"].forEach((k) => { if (m[k] != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(m[k])) err(`places-meta.${slug}`, `${k} : HH:MM attendu`); });
  if (m.closes != null && m.bestBefore != null) err(`places-meta.${slug}`, "closes et bestBefore ne vont pas ensemble");
  if (!m.closed) return;
  const c = m.closed;
  if (!Array.isArray(c.days) || !c.days.length || c.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    err(`places-meta.${slug}.closed`, "days : jours 0 (dimanche) à 6 attendus");
  }
  if (!isStr(c.note)) err(`places-meta.${slug}.closed`, "note manquante");
});
const photos = load("photos");
photos.rules.forEach((r, i) => {
  try { new RegExp(r.match); } catch (e) { err(`photos.rules[${i}]`, `motif invalide ${r.match}`); }
  if (!photos.places[r.slug]) warn(`photos « ${r.match} »`, `aucune photo pour « ${r.slug} »`);
});
Object.entries(photos.places).forEach(([slug, list]) => list.forEach((ph, i) => {
  const w = `photos.places.${slug}[${i}]`;
  if (!fs.existsSync(path.join(ROOT, "img/activities", ph.file || ""))) err(w, `img/activities/${ph.file} introuvable`);
  else if (!fs.existsSync(path.join(ROOT, thumbPath("img/activities/" + ph.file)))) err(w, `vignette manquante pour ${ph.file} (npm run thumbs)`);
  if (!isStr(ph.author) || !isStr(ph.license)) err(w, "auteur / licence manquants (crédit obligatoire)");
}));

const sounds = load("sounds");
const audioUsed = new Set();   // chaque mp3 de audio/ doit être crédité dans sounds.json (licences CC BY : attribution obligatoire)
Object.entries(sounds.families).forEach(([id, f]) => {
  const w = `sounds.families.${id}`;
  if (!Array.isArray(f.tracks) || f.tracks.length < 2) err(w, "au moins 2 morceaux attendus (playlist)");
  (f.tracks || []).forEach((t, i) => {
    const wt = `${w}.tracks[${i}]`;
    if (!fs.existsSync(path.join(ROOT, "audio", t.file || ""))) err(wt, `audio/${t.file} introuvable`);
    audioUsed.add(t.file);
    if (!isStr(t.title) || !isStr(t.author) || !isStr(t.license) || !isStr(t.source)) err(wt, "titre / auteur / licence / source manquants (crédit obligatoire)");
    if (/NC|ND/i.test(t.license || "")) err(wt, "licence non commerciale ou sans modification : interdite (le morceau est coupé)");
  });
  if (f.volume != null && !(f.volume > 0 && f.volume <= 1)) err(w, "volume : nombre entre 0 et 1 attendu");
});
sounds.rules.forEach((r, i) => {
  try { new RegExp(r.match); } catch (e) { err(`sounds.rules[${i}]`, `motif invalide ${r.match}`); }
  if (!sounds.families[r.family]) err(`sounds.rules[${i}]`, `famille inconnue « ${r.family} »`);
});
if (!sounds.families[sounds.fallback]) err("sounds.fallback", "famille par défaut inconnue");
fs.readdirSync(path.join(ROOT, "audio")).filter((f) => f.endsWith(".mp3") && !audioUsed.has(f)).forEach((f) => err("audio", `${f} n’est pas crédité dans sounds.json (l’ajouter avec auteur et licence, ou le supprimer)`));

if (warnings.length) console.warn(`⚠ ${warnings.length} avertissement(s) :\n  - ` + warnings.join("\n  - "));
if (errors.length) {
  console.error(`✗ ${errors.length} erreur(s) dans data/ :\n  - ` + errors.join("\n  - "));
  process.exit(1);
}
console.log(`✓ données valides : ${cities.length} villes, ${days.length} jours, ${legs.length} trajets, ${journeys.length} journeys`);
