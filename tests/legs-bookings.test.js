import { test } from "node:test";
import assert from "node:assert/strict";
import { LEGS, PREP_CHECKS } from "../src/core/data.js";
import { bookingOpenStatus, collectDoneTodos, collectPrepReminders, collectTodos, todoDueLabel } from "../src/domain/bookings.js";
import { pinKind, stopPinKind } from "../src/domain/classify.js";
import { legEndPoint, legRouteParts, legsInJourney, legVehicleKind } from "../src/domain/legs.js";
import { loadTripData } from "./helpers.js";

loadTripData();
// Les données n’ont plus d’alerte Préparatifs (voyage terminé) : un rappel factice à date fixe garde la logique testée.
PREP_CHECKS.push({ id: "kintetsu-eticket", label: "Rappel de test", meta: "", remindFrom: "2026-11-20", done: false });

test("type de véhicule selon le mode", () => {
  assert.equal(legVehicleKind("Avion"), "plane");
  assert.equal(legVehicleKind("Shinkansen Hokuriku"), "shinkansen");
  assert.equal(legVehicleKind("Bus"), "bus");
  assert.equal(legVehicleKind("Train Hida"), "train");
  assert.equal(legVehicleKind("Correspondance"), "transfer");
  assert.equal(legVehicleKind("Métro Ginza"), "metro");
});


test("statut d’ouverture des réservations", () => {
  assert.equal(bookingOpenStatus({ openFrom: "2000-01-01" }, { status: "placeholder" }).key, "bookable");
  assert.equal(bookingOpenStatus({ openFrom: "2099-01-01" }, { status: "placeholder" }).key, "wait");
  assert.equal(bookingOpenStatus({ openFrom: "2000-01-01" }, { status: "paid" }).key, "reserved");
  assert.equal(bookingOpenStatus({ optional: true }, null).key, "optional");
});

test("rappels : une case cochée disparaît", () => {
  const all = collectPrepReminders({});
  if (!all.length) return;
  const first = all[0];
  assert.ok(!collectPrepReminders({ [first.id]: true }).some((r) => r.id === first.id));
});

test("icônes de pins", () => {
  assert.equal(pinKind("Sanctuaire Meiji"), "torii");
  assert.equal(pinKind("Marché Nishiki"), "market");
  assert.equal(stopPinKind({ kind: "Aéroport", name: "Haneda" }), "plane");
  assert.equal(stopPinKind({ kind: "Gare / terminal bus", name: "Shinjuku" }), "bus");
});

test("à faire : urgence et tri", () => {
  const today = new Date(2026, 10, 1);
  const todos = collectTodos({}, new Set(), today);
  // tâches cochées dans les données (billets USJ et Fuji-Q achetés) : jamais dans les alertes
  assert.ok(!todos.some((t) => t.id === "usj-tickets" || t.id === "fujiq-tickets"));
  assert.equal(collectTodos({}, new Set(), new Date(2026, 10, 15)).find((t) => t.id === "kintetsu-eticket").urgency, "soon");
  // passé la date de rappel : en retard
  const late = collectTodos({}, new Set(), new Date(2026, 10, 25)).find((t) => t.id === "kintetsu-eticket");
  assert.equal(late.urgency, "late");
  assert.equal(todoDueLabel(late), "En retard · depuis 5 j");
  // trié : retards d’abord
  const rank = { late: 0, now: 1, soon: 2 };
  for (let i = 1; i < todos.length; i++) assert.ok(rank[todos[i - 1].urgency] <= rank[todos[i].urgency]);
  // fait = disparaît (case cochée, réservation marquée)
  assert.ok(!collectTodos({ "kintetsu-eticket": true }, new Set(), today).some((t) => t.id === "kintetsu-eticket"));
  assert.ok(!collectTodos({}, new Set(["nara-osa:0"]), new Date(2026, 9, 20)).some((t) => t.id === "nara-osa:0"));
  // le jour même : « now », pas « late »
  assert.equal(collectTodos({}, new Set(), new Date(2026, 10, 20)).find((t) => t.id === "kintetsu-eticket").urgency, "now");
});

