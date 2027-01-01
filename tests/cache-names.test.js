import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_CACHE_PREFIX, cachesToClear } from "../src/shared/cache-names.js";

test("rafraîchir l’app : seuls les caches du code sont vidés, jamais les photos du journal, images, musiques ni cartes", () => {
  const keys = ["voyage-trip-2027-v249", "voyage-trip-2027-v248", "voyage-journal-v1", "voyage-img-v1", "voyage-audio-v1", "voyage-tiles-v1", "autre"];
  assert.deepEqual(cachesToClear(keys), ["voyage-trip-2027-v249", "voyage-trip-2027-v248"]);
  assert.deepEqual(cachesToClear([]), []);
  assert.deepEqual(cachesToClear(undefined), []);
});

test("le préfixe correspond au cache du service worker", async () => {
  const fs = await import("node:fs");
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, new RegExp(`const CACHE = "${APP_CACHE_PREFIX}v\\d+"`));
  assert.match(sw, /startsWith\("voyage-trip-2027-"\)/);   // le nettoyage du service worker suit la même règle
  assert.match(sw, /const IMG_CACHE = "voyage-img-v1"/);
  assert.match(sw, /const AUDIO_CACHE = "voyage-audio-v1"/);
});
