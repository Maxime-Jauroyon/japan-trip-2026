/* Initialise un nouveau voyage à partir du modèle : donne à l’app son propre identifiant (clés de stockage local et noms de cache)
   pour qu’elle ne se mélange pas avec un autre voyage publié sur le même compte GitHub (même origine github.io).
   Usage : node scripts/init-trip.mjs <id> <année> ["Titre du voyage"]      ex. : node scripts/init-trip.mjs islande 2027 "Islande 2027"
   Remplace partout le préfixe actuel (lu dans src/config.js : APP_ID) par <id>. À lancer une seule fois, juste après avoir créé le dépôt. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [id, year, title] = process.argv.slice(2);
if (!id || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id) || !/^\d{4}$/.test(year || "")) {
  console.error('Usage : node scripts/init-trip.mjs <id-en-minuscules> <année> ["Titre"]   (ex. islande 2027 "Islande 2027")');
  process.exit(1);
}
const conf = fs.readFileSync(path.join(ROOT, "src/config.js"), "utf8");
const cur = (conf.match(/export const APP_ID = "([^"]+)"/) || [])[1];
const curYear = (conf.match(/export const APP_YEAR = "([^"]+)"/) || [])[1];
if (!cur || !curYear) { console.error("src/config.js : APP_ID / APP_YEAR introuvables."); process.exit(1); }
if (cur === id && curYear === year) { console.log("Déjà initialisé pour", id, year); process.exit(0); }

const DIRS = ["src", "scripts", "tests"];
const FILES = ["sw.js", "manifest.webmanifest", "package.json", "index.html", "README.md", "CLAUDE.md"];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? (e.name === "fixtures" ? walk(p) : walk(p)) : [p];
});
const files = [...DIRS.flatMap((d) => walk(path.join(ROOT, d))), ...FILES.map((f) => path.join(ROOT, f))]
  .filter((f) => fs.existsSync(f) && /\.(js|mjs|json|webmanifest|html|md)$/.test(f) && path.basename(f) !== "init-trip.mjs");
let changed = 0;
for (const f of files) {
  const s = fs.readFileSync(f, "utf8");
  // préfixes « <cur>-… » (clés, caches) : uniquement en début de mot, pour ne pas toucher à du texte courant
  const n = s.replace(new RegExp(`\\b${cur}-trip-${curYear}\\b`, "g"), `${id}-trip-${year}`)
    .replace(new RegExp(`\\b${cur}-trip-`, "g"), `${id}-trip-`)
    .replace(new RegExp(`\\b${cur}-trip:`, "g"), `${id}-trip:`)
    .replace(new RegExp(`\\b${cur}-(img|audio|journal|tiles)-`, "g"), `${id}-$1-`)
    .replace(new RegExp(`APP_ID = "${cur}"`, "g"), `APP_ID = "${id}"`)
    .replace(new RegExp(`APP_YEAR = "${curYear}"`, "g"), `APP_YEAR = "${year}"`);
  if (n !== s) { fs.writeFileSync(f, n); changed++; }
}
if (title) {
  const html = title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const idx = path.join(ROOT, "index.html");
  fs.writeFileSync(idx, fs.readFileSync(idx, "utf8").replace(/Mon voyage/g, () => html));
  for (const [f, keys] of [["manifest.webmanifest", ["name", "short_name"]], ["data/trip.json", ["title"]]]) {
    const p = path.join(ROOT, f);
    const o = JSON.parse(fs.readFileSync(p, "utf8"));
    keys.forEach((k) => { o[k] = title; });
    fs.writeFileSync(p, JSON.stringify(o, null, 2) + "\n");
  }
}
console.log(`Voyage « ${id} ${year} » : ${changed} fichiers mis à jour. Pensez à lancer : npm run precache && npm run check`);
