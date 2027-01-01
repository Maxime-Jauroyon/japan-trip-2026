/* Sur place › Souvenirs : suivi des achats par voyageur (franchise douanière) et par magasin (détaxe du pays), plus une vue douane sobre. Données locales à l’appareil. */

import { COUNTRY, CURRENCY, SOUVENIRS } from "../../core/data.js";
import { tripTodayISO } from "../../core/dates.js";
import { esc } from "../../core/dom.js";
import { addItem, detaxeByStore, level, netItems, parseAmount, remaining, removeItem, setNoTax, toBoth, totalsByPerson } from "../../domain/souvenirs.js";
import { loadSouvenirs, saveSouvenirs } from "../../pwa/souvenirs-store.js";
import { loadFxRate } from "./fx-converter.js";

const fmtEur = (n) => `${(Math.round(n * 100) / 100).toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
const isEuro = () => CURRENCY.code === "EUR";   // voyage en euros : un seul montant, pas de sélecteur ni de colonne en double
const curOf = (st) => (isEuro() ? "eur" : st.currency);
const fmtYen = (n) => `${(Math.round(n * 10 ** CURRENCY.decimals) / 10 ** CURRENCY.decimals).toLocaleString("fr-FR", { minimumFractionDigits: CURRENCY.decimals, maximumFractionDigits: CURRENCY.decimals })} ${CURRENCY.symbol}`;
const dayLabel = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const LEVEL_TEXT = { ok: "Dans la franchise", warn: "Presque à la limite", over: "Franchise dépassée" };

function formHtml(personnes, st){
  const who = personnes.includes(st.who) ? st.who : personnes[0];
  return `<div class="tool-card sv-form">
    <div class="tool-head"><h3>Ajouter un achat</h3></div>
    <label class="sv-field"><span>Quoi ?</span><input type="text" id="sv-label" maxlength="60" placeholder="Ex. figurine, vêtement, snacks…" autocomplete="off" /></label>
    <div class="sv-amount">
      <label class="sv-field"><span>Prix</span><input type="text" id="sv-value" inputmode="decimal" placeholder="0" autocomplete="off" /></label>
      ${isEuro() ? "" : `<div class="sv-seg" role="group" aria-label="Devise saisie">
        <button type="button" data-cur="yen" class="${st.currency === "yen" ? "on" : ""}">${esc(CURRENCY.symbol)}</button>
        <button type="button" data-cur="eur" class="${st.currency === "eur" ? "on" : ""}">€</button>
      </div>`}
    </div>
    <p class="sv-hint" id="sv-hint" aria-live="polite"></p>
    <label class="sv-field"><span>Magasin (facultatif${SOUVENIRS.detaxeMinYen ? ", pour la détaxe" : ""})</span><input type="text" id="sv-store" maxlength="40" placeholder="Ex. nom du magasin" autocomplete="off" /></label>
    <div class="sv-field"><span>Acheté par</span>
      <div class="sv-seg sv-who" role="group" aria-label="Qui l’achète">
        ${personnes.map((p) => `<button type="button" data-who="${esc(p)}" class="${p === who ? "on" : ""}">${esc(p)}</button>`).join("")}
      </div>
    </div>
    <button type="button" class="btn-primary sv-add" id="sv-add">Ajouter</button>
  </div>`;
}

function summaryHtml(items, personnes, refunds){
  const { franchiseEur: max } = SOUVENIRS;
  const t = totalsByPerson(items, personnes, refunds);
  const cards = personnes.map((p) => {
    const eur = t[p].eur;
    const lv = level(eur, max);
    const left = remaining(eur, max);
    const pct = Math.min(100, Math.round(eur / max * 100));
    const msg = left >= 0
      ? `Il reste <strong>${fmtEur(left)}</strong> avant ${fmtEur(max)}`
      : `Franchise dépassée de <strong>${fmtEur(-left)}</strong> : à déclarer à la douane (droits et TVA)`;
    return `<div class="sv-card sv-${lv}">
      <div class="sv-name">${esc(p)} <span class="sv-badge">${LEVEL_TEXT[lv]}</span></div>
      <div class="sv-total">${fmtEur(eur)}<small> à déclarer</small></div>
      <div class="sv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.round(eur)}" aria-label="Franchise de ${esc(p)}"><i style="width:${pct}%"></i></div>
      <div class="sv-left">${msg}</div>
      ${t[p].refund > 0 ? `<div class="sv-sub">Achats ${fmtEur(t[p].gross)} · détaxe reçue −${fmtEur(t[p].refund)}</div>` : ""}
      <div class="sv-sub">${t[p].count} achat${t[p].count > 1 ? "s" : ""}</div>
    </div>`;
  }).join("");
  return `<div class="sv-cards">${cards}</div><p class="sv-note">Valeur à déclarer = prix payé moins la détaxe reçue (à confirmer avec le simulateur de la douane ; gardez les factures).</p>`;
}

/** Vue douane : récapitulatif sobre, lecture seule, des achats de chaque voyageur (montants identiques à ceux de la saisie). */
function customsHtml(items, personnes, refunds){
  const { franchiseEur: max } = SOUVENIRS;
  const t = totalsByPerson(items, personnes, refunds);
  const net = netItems(items, refunds);
  const rate = loadFxRate().toString().replace(".", ",");
  const blocks = personnes.map((p) => {
    const mine = net.filter((it) => it.who === p).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    const over = t[p].eur > max;
    const rows = mine.length
      ? `<table class="sv-cust-table"><thead><tr><th>Date</th><th>Achat</th><th>Magasin</th>${isEuro() ? "" : `<th>${esc(CURRENCY.symbol)}</th>`}<th>€</th></tr></thead><tbody>${mine.map((it) => `<tr><td>${esc(dayLabel(it.day))}</td><td>${esc(it.label || "Achat")}</td><td>${esc(it.store || "—")}</td>${isEuro() ? "" : `<td>${fmtYen(it.yen)}</td>`}<td>${fmtEur(it.eur)}</td></tr>`).join("")}</tbody></table>`
      : `<p class="sv-empty">Aucun achat.</p>`;
    return `<section class="sv-cust-person"><h4>${esc(p)}</h4>${rows}
      <dl class="sv-cust-total"><div><dt>Prix payé</dt><dd>${fmtEur(t[p].gross)}</dd></div>${t[p].refund > 0 ? `<div><dt>Détaxe reçue ${esc(COUNTRY.in)}</dt><dd>−${fmtEur(t[p].refund)}</dd></div>` : ""}<div><dt>Valeur à déclarer</dt><dd><strong>${fmtEur(t[p].eur)}</strong></dd></div></dl>
      <p class="sv-cust-line">${over ? `Franchise de ${fmtEur(max)} dépassée : marchandises à déclarer (droits et TVA).` : `Sous la franchise de ${fmtEur(max)} par voyageur.`}</p></section>`;
  }).join("");
  return `<div class="sv-cust"><h3>Achats rapportés ${esc(COUNTRY.from)}</h3>${blocks}<p class="sv-note">Montants convertis au taux de ${rate} ${esc(CURRENCY.symbol)} pour 1 €. Valeur à déclarer = prix payé moins la détaxe reçue.</p></div>`;
}

function detaxeHtml(items, refunds){
  const g = detaxeByStore(items, SOUVENIRS.detaxeMinYen);
  if (!g.length) return `<p class="sv-empty">Indique le magasin d’un achat pour voir s’il atteint le minimum de détaxe (${fmtYen(SOUVENIRS.detaxeMinYen)} par magasin et par jour).</p>`;
  return `<ul class="sv-detaxe">${g.map((x) => `<li class="${x.removed ? "off" : x.ok ? "ok" : ""}"><span><strong>${esc(x.store)}</strong> · ${esc(dayLabel(x.day))}</span><span>${x.removed ? "détaxe non faite" : `${fmtYen(x.yen)} · ${x.ok ? "détaxable ✓" : `il manque ${fmtYen(x.missing)}`}`}</span><button type="button" class="sv-notax" data-ids="${esc(x.ids.join(","))}" data-on="${x.removed ? "0" : "1"}">${x.removed ? "Rétablir" : "Non détaxable"}</button>${x.removed ? "" : `<label class="sv-refund"><span>Remboursement reçu (¥)</span><input type="text" inputmode="numeric" data-refund="${esc(x.key)}" data-max="${Math.round(x.yen)}" value="${refunds[x.key] ? Math.min(refunds[x.key], Math.round(x.yen)) : ""}" placeholder="0" autocomplete="off" /></label>`}</li>`).join("")}</ul>
    <p class="sv-note">Indicatif (montant hors taxe, règles à confirmer en magasin). « Non détaxable » si le magasin n’a pas fait la démarche (ou pour un seul achat, depuis la liste ci-dessous) : les achats restent comptés dans la franchise. Détaxe à confirmer aux bornes de Haneda T3 avant d’enregistrer les bagages, achats non utilisés + reçus + passeports.</p>`;
}

function listHtml(items){
  if (!items.length) return `<p class="sv-empty">Aucun achat pour l’instant.</p>`;
  let day = "";
  return items.map((it) => {
    const head = it.day !== day ? `<h4 class="sv-day">${esc(dayLabel(it.day))}</h4>` : "";
    day = it.day;
    const main = it.entered === "eur" ? fmtEur(it.eur) : fmtYen(it.yen);
    const alt = it.entered === "eur" ? fmtYen(it.yen) : fmtEur(it.eur);
    return `${head}<div class="sv-row" data-id="${esc(it.id)}">
      <div class="sv-row-main"><strong>${esc(it.label || "Achat")}</strong><span>${main} <small>≈ ${alt}</small>${it.store ? ` · ${esc(it.store)}` : ""} · ${esc(it.who)}${it.noTax ? ` · <em class="sv-nt">non détaxable</em>` : ""}</span></div>
      ${SOUVENIRS.detaxeMinYen ? `<button type="button" class="sv-row-notax${it.noTax ? " on" : ""}" aria-pressed="${it.noTax ? "true" : "false"}">Non détaxable</button>` : ""}
      <button type="button" class="sv-del" aria-label="Supprimer cet achat">✕</button>
    </div>`;
  }).join("");
}

function refresh(root){
  const st = loadSouvenirs();
  const { personnes } = SOUVENIRS;
  root.querySelector("#sv-summary").innerHTML = summaryHtml(st.items, personnes, st.refunds);
  const dx = root.querySelector("#sv-detaxe");   // absent si le voyage n’a pas de détaxe (trip.souvenirs.detaxeMinYen)
  if (dx) dx.innerHTML = detaxeHtml(st.items, st.refunds);
  root.querySelector("#sv-list").innerHTML = listHtml(st.items);
  root.querySelector("#sv-customs").innerHTML = customsHtml(st.items, personnes, st.refunds);
}

function updateHint(root){
  const st = loadSouvenirs();
  const v = parseAmount(root.querySelector("#sv-value").value);
  const hint = root.querySelector("#sv-hint");
  const both = v == null ? null : toBoth(v, curOf(st), loadFxRate(), CURRENCY.decimals);
  hint.textContent = !both ? `Taux : ${loadFxRate().toString().replace(".", ",")} ${CURRENCY.symbol} = 1 €` : curOf(st) === "yen" ? `≈ ${fmtEur(both.eur)}` : `≈ ${fmtYen(both.yen)}`;
}

function bind(root){
  root.addEventListener("click", (e) => {
    const cur = e.target.closest("[data-cur]");
    const who = e.target.closest("[data-who]");
    if (cur) {
      saveSouvenirs({ currency: cur.dataset.cur });
      root.querySelectorAll("[data-cur]").forEach((b) => b.classList.toggle("on", b === cur));
      updateHint(root);
    } else if (who) {
      saveSouvenirs({ who: who.dataset.who });
      root.querySelectorAll("[data-who]").forEach((b) => b.classList.toggle("on", b === who));
    } else if (e.target.closest("[data-customs]")) {
      const on = e.target.closest("[data-customs]").dataset.customs === "1";
      root.querySelector("#sv-edit").hidden = on;
      root.querySelector("#sv-customs").hidden = !on;
      root.querySelector("#sv-customs-bar").hidden = !on;
      if (on) refresh(root);
      window.scrollTo({ top: 0 });
    } else if (e.target.closest("#sv-add")) add(root);
    else if (e.target.closest(".sv-row-notax")) {
      const row = e.target.closest(".sv-row");
      const it = loadSouvenirs().items.find((x) => x.id === row.dataset.id);
      if (!it) return;
      saveSouvenirs({ items: setNoTax(loadSouvenirs().items, [it.id], !it.noTax) });
      refresh(root);
    } else if (e.target.closest(".sv-notax")) {
      const b = e.target.closest(".sv-notax");
      saveSouvenirs({ items: setNoTax(loadSouvenirs().items, b.dataset.ids.split(","), b.dataset.on === "1") });
      refresh(root);
    } else {
      const row = e.target.closest(".sv-row");
      if (!row) return;
      const st = loadSouvenirs();
      if (e.target.closest(".sv-del") && confirm("Supprimer cet achat ?")) saveSouvenirs({ items: removeItem(st.items, row.dataset.id) });
      else return;
      refresh(root);
    }
  });
  root.querySelector("#sv-value").addEventListener("input", () => updateHint(root));
  root.addEventListener("change", (e) => {
    const inp = e.target.closest("[data-refund]");
    if (!inp) return;
    const n = parseAmount(inp.value);
    const max = Number(inp.dataset.max) || 0;
    const refunds = { ...loadSouvenirs().refunds };
    if (n == null || n <= 0) delete refunds[inp.dataset.refund];
    else refunds[inp.dataset.refund] = Math.min(Math.round(n), max);
    saveSouvenirs({ refunds });
    refresh(root);
  });
  root.querySelector(".sv-form").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") add(root); });
}

function add(root){
  const st = loadSouvenirs();
  const v = parseAmount(root.querySelector("#sv-value").value);
  const valueEl = root.querySelector("#sv-value");
  if (v == null || v <= 0) { valueEl.focus(); valueEl.classList.add("bad"); return; }
  valueEl.classList.remove("bad");
  const both = toBoth(v, curOf(st), loadFxRate(), CURRENCY.decimals);
  const who = SOUVENIRS.personnes.includes(st.who) ? st.who : SOUVENIRS.personnes[0];
  const item = {
    id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    label: root.querySelector("#sv-label").value.trim(),
    store: root.querySelector("#sv-store").value.trim(),
    day: tripTodayISO(),
    who, entered: curOf(st), eur: both.eur, yen: both.yen,
  };
  saveSouvenirs({ items: addItem(st.items, item), who });
  ["#sv-label", "#sv-value", "#sv-store"].forEach((s) => { root.querySelector(s).value = ""; });
  updateHint(root);
  refresh(root);
}

export function renderSouvenirs(){
  const root = document.getElementById("onsite-souvenirs");
  if (!root || !SOUVENIRS.personnes.length) return;
  if (!root.dataset.bound) {
    root.dataset.bound = "1";
    const st = loadSouvenirs();
    root.innerHTML = `<div id="sv-edit">
      <div id="sv-summary"></div>
      <button type="button" class="btn-secondary sv-customs-btn" data-customs="1">Vue douane (récapitulatif à montrer)</button>
      ${formHtml(SOUVENIRS.personnes, st)}
      ${SOUVENIRS.detaxeMinYen ? `<div class="tool-card"><div class="tool-head"><h3>Détaxe ${esc(COUNTRY.name)}</h3></div><div id="sv-detaxe"></div></div>` : ""}
      <div class="tool-card"><div class="tool-head"><h3>Achats</h3></div><div id="sv-list"></div></div>
      <p class="sv-note">Franchise douanière UE : ${fmtEur(SOUVENIRS.franchiseEur)} par voyageur en avion. Valeur à déclarer = prix payé moins la détaxe reçue. Gardez les factures. Suivi gardé sur cet appareil.</p>
    </div>
    <div id="sv-customs-bar" hidden><button type="button" class="btn-secondary sv-customs-btn" data-customs="0">← Retour à la saisie</button></div>
    <div id="sv-customs" hidden></div>`;
    bind(root);
    updateHint(root);
  }
  refresh(root);
}
