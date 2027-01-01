import { test } from "node:test";
import assert from "node:assert/strict";
import { tzOffsetMin, zonedToMs } from "../src/core/tz.js";

test("décalage : Tokyo fixe, Paris avec heure d’été", () => {
  const hiver = Date.parse("2027-01-15T12:00:00Z"), ete = Date.parse("2027-07-15T12:00:00Z");
  assert.equal(tzOffsetMin(hiver, "Asia/Tokyo"), 540);
  assert.equal(tzOffsetMin(ete, "Asia/Tokyo"), 540);
  assert.equal(tzOffsetMin(hiver, "Europe/Paris"), 60);
  assert.equal(tzOffsetMin(ete, "Europe/Paris"), 120);
  assert.equal(tzOffsetMin(ete, "America/Los_Angeles"), -420);
});

test("heure locale → instant : minuit et changement d’heure", () => {
  assert.equal(zonedToMs("2027-03-01", "00:00", "Asia/Bangkok"), Date.parse("2027-02-28T17:00:00Z"));
  assert.equal(zonedToMs("2027-07-14", "23:30", "Europe/Paris"), Date.parse("2027-07-14T21:30:00Z"));
  assert.equal(zonedToMs("2027-03-28", "12:00", "Europe/Paris"), Date.parse("2027-03-28T10:00:00Z"));   // jour du passage à l’heure d’été
  assert.ok(Number.isNaN(zonedToMs("pas-une-date", "00:00", "Asia/Tokyo")));
});
