import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DAYS, SOUNDS } from "../src/core/data.js";
import { ideasOf } from "../src/domain/trip.js";
import { soundFamily, soundFor } from "../src/domain/sounds.js";
import { loadTripData } from "./helpers.js";

loadTripData();

test("chaque activité a une famille de musique : au moins 2 morceaux, fichiers présents, crédits complets", () => {
  DAYS.forEach((d) => ideasOf(d).forEach((a) => {
    const s = soundFor(a.title);
    assert.ok(s, `pas de musique pour « ${a.title} »`);
    assert.ok(s.tracks.length >= 2, `${s.id} : playlist trop courte`);
    s.tracks.forEach((t) => {
      assert.ok(t.title && t.author && t.license && t.source, `crédit manquant pour ${t.file}`);
      assert.ok(fs.existsSync(new URL("../" + t.file.replace("./", ""), import.meta.url)), `fichier ${t.file} introuvable`);
      assert.ok(t.seconds >= 60, `${t.file} : extrait trop court`);
      assert.ok(!/NC|ND/.test(t.license), `${t.file} : licence incompatible`);
    });
  }));
});

