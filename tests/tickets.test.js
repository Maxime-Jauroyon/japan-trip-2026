import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS, LEGS } from "../src/core/data.js";
import { TICKET_KINDS, ticketTimeline, validTicket } from "../src/domain/tickets.js";
import { loadTripData } from "./helpers.js";

loadTripData();

test("ticket valide", () => {
  assert.ok(validTicket({ kind: "qr", headline: "QR", steps: ["a"] }));
  assert.ok(!validTicket({ kind: "inconnu", headline: "QR", steps: ["a"] }));
  assert.ok(!validTicket({ kind: "qr", headline: "", steps: ["a"] }));
  assert.ok(!validTicket({ kind: "qr", headline: "QR", steps: [] }));
  assert.ok(!validTicket(null));
});

test("chaque trajet payé a une méthode pour montrer le billet", () => {
  LEGS.filter((l) => l.status === "paid").forEach((l) => assert.ok(validTicket(l.ticket), `ticket manquant ou invalide : ${l.id}`));
  Object.keys(TICKET_KINDS).forEach((k) => assert.ok(TICKET_KINDS[k].label && TICKET_KINDS[k].icon));
});

