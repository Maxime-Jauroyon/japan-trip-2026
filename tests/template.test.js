import { test } from "node:test";
import assert from "node:assert/strict";
import { dayToISO, findTripDayByISO, daysUntilISO } from "../src/core/dates.js";
import { COUNTRY, CURRENCY, DAYS, LEGS, TRIP } from "../src/core/data.js";
import { toBoth } from "../src/domain/souvenirs.js";
import { sunTimes } from "../src/domain/sun.js";
import { setTripZone } from "../src/core/tz.js";
import { loadTripData } from "./helpers.js";

loadTripData();

test("les données d’exemple sont complètes : fuseau, devise, pays, voyageurs", () => {
  assert.ok(TRIP.timezone && TRIP.lang);
  assert.ok(CURRENCY.symbol && CURRENCY.quick.length > 0 && Number.isInteger(CURRENCY.decimals));
  assert.ok(COUNTRY.name && COUNTRY.in && COUNTRY.from);
  assert.ok(TRIP.travelers.length >= 1);
});

test("dates des jours ↔ ISO : les 12 mois, accents compris", () => {
  const mois = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];
  mois.forEach((m, k) => assert.equal(dayToISO({ date: `5 ${m} 2027` }), `2027-${String(k + 1).padStart(2, "0")}-05`));
  assert.equal(dayToISO({ date: "1 févr. 2027" }), "2027-02-01");
  assert.equal(dayToISO({ date: "n’importe quoi" }), null);
});

test("jours du voyage : premier et dernier jour suivent trip.json", () => {
  assert.equal(dayToISO(DAYS[0]), TRIP.startDate);
  assert.equal(dayToISO(DAYS[DAYS.length - 1]), TRIP.endDate);
  assert.equal(findTripDayByISO(TRIP.startDate), DAYS[0]);
  assert.ok(Number.isFinite(daysUntilISO(TRIP.startDate)));
});

test("vols d’exemple : un trajet « arrive » et un « depart », tous deux avec des arrêts", () => {
  ["arrive", "depart"].forEach((id) => {
    const l = LEGS.find((x) => x.id === id);
    assert.ok(l && l.fromStop && l.toStop, id);
  });
});

test("argent : devise à centimes et devise entière", () => {
  assert.deepEqual(toBoth(12.5, "yen", 0.86, 2), { yen: 12.5, eur: 14.53 });
  assert.deepEqual(toBoth(10, "eur", 0.86, 2), { eur: 10, yen: 8.6 });
  assert.deepEqual(toBoth(1000, "yen", 160, 0), { yen: 1000, eur: 6.25 });
});

test("soleil : minutes toujours dans [0, 1440[, même à l’ouest de Greenwich", () => {
  setTripZone("America/Los_Angeles");
  const t = sunTimes(34.05, -118.24, "2027-06-21");
  try { assert.ok(t.rise >= 0 && t.rise < 1440 && t.set >= 0 && t.set < 1440); } finally { setTripZone("Asia/Bangkok"); }
});
