/* Le Carnet : couverture, « où en est le voyage », stories par jour, onglets (Journées / Coups de cœur) et fil de la journée
   (chapitre par jour, moments dans l’ordre vécu avec leur heure). `ctx` fournit ce qui dépend de l’écran :
   photoBtn(iso, photo, opt) → bouton-photo ; likeHtml(iso, item) → avis ; openStory(jour) → lecteur plein écran.
   Les avis (❤️ / 👎) vivent dans des emplacements stables ([data-react], [data-dayreact]) : l’écran les met à jour sur place,
   sans redessiner le fil (pas de clignotement). */

import { CITIES, COUNTRY, TRAVELERS } from "../core/data.js";
import { esc } from "../core/dom.js";
import { clockTrip } from "../domain/journal.js";
import { storyButtonHtml } from "./story-player.js";
import { bindCarousels } from "./hscroll.js";

/** Onglet (« feed » = Journées, « hearts » = Coups de cœur), jour filtré et personne choisie (gardés tant que la page est ouverte). */
export const feedState = { mode: "feed", filter: null, who: null, vote: "likes" };

const shortDate = (d) => d.date.replace(/\s\d{4}$/, "");                 // « 10 nov »
const shortDay = (d) => `${d.dow.slice(0, 3)} ${shortDate(d)}`;            // « Mar 10 nov »
const dayLabel = (d) => `${d.dow} ${d.date.replace(/\s\d{4}$/, "")}`;
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
const photosOfDay = (x) => x.items.flatMap(it => it.photos.map(name => ({ iso: x.iso, id: it.id, name, title: it.title, when: it.timed ? clockTrip(it.when) : "" })));

/** Diapositives du lecteur « story » pour un jour (photos dans l’ordre vécu). */
export function storySlides(x){
  return photosOfDay(x).map(p => ({ ...p, sub: [`J${x.day.n} · ${dayLabel(x.day)}`, p.when].filter(Boolean).join(" · ") }));
}

/** Un moment : heure sur la frise, titre, photos à faire défiler (points), ❤️, légende. */
function postHtml(ctx, iso, it){
  const likes = ctx.likeHtml ? ctx.likeHtml(iso, it) : "";
  const n = it.photos.length;
  return `<article class="vy-post reveal${n ? "" : " plain"}" data-post="${esc(iso + "|" + it.id)}">` +
    `<header><span class="vy-when">${it.timed ? esc(clockTrip(it.when)) : "✓"}</span><strong>${esc(it.title)}</strong>` +
    (it.isNew ? `<span class="vy-new">Nouveau</span>` : "") +
    (n > 1 ? `<small>${n} photos</small>` : "") + `</header>` +
    (n ? `<div class="vy-media"><div class="vy-car" data-n="${n}">${it.photos.map(name => `<div class="vy-slide">${ctx.photoBtn(iso, { name, title: it.title, id: it.id })}</div>`).join("")}</div>` +
      (n > 1 ? `<span class="vy-count" aria-hidden="true">1 / ${n}</span>` : "") +
      `<span class="vy-heart" aria-hidden="true">❤️</span></div>` +
      (n > 1 ? `<div class="vy-dots" aria-hidden="true">${it.photos.map((_, k) => `<i${k ? "" : ' class="on"'}></i>`).join("")}</div>` : "") : "") +
    `<div class="vy-actions" data-react="${esc(iso + "|" + it.id)}">${likes}</div>` +
    (it.note ? `<p class="vy-caption">${esc(it.note)}</p>` : "") + `</article>`;
}

/** Fiche d’un moment (depuis les coups de cœur) : le moment tel qu’il est dans le fil, avec un retour vers la liste. `from` = libellé du retour. */
export function momentSheetHtml(ctx, iso, it, label, from){
  return `<div class="cn-sheet-bar"><button type="button" class="cn-back" data-sheet-close>‹ ${esc(from)}</button><span>${esc(label)}</span></div>` +
    `<div class="vy-line cn-sheet-body" data-day-label="${esc(label)}">${postHtml(ctx, iso, it).replace("vy-post reveal", "vy-post")}</div>`;   // pas d’apparition au défilement ici : tout est visible tout de suite
}

/** Un chapitre : le jour, son résumé (moments, photos, de telle heure à telle heure), « Revivre », puis ses moments. */
export function dayCardHtml(ctx, x){
  const { day, iso, items } = x;
  const city = CITIES[day.city];
  const extra = day.extraCity && CITIES[day.extraCity] ? " · " + CITIES[day.extraCity].name : "";
  const nPhotos = items.reduce((s, it) => s + it.photos.length, 0);
  const timed = items.filter(it => it.timed);
  const span = timed.length > 1 ? ` · ${clockTrip(timed[0].when)} → ${clockTrip(timed[timed.length - 1].when)}` : "";
  const hero = x.hero ? `<span class="vy-chapter-ph" aria-hidden="true">${ctx.photoBtn(iso, x.hero, { thumb: true, story: true })}</span>` : "";
  return `<section class="vy-daygroup" id="cn-day-${day.n}" data-day-label="${esc(`J${day.n} · ${dayLabel(day)}`)}">` +
    `<div class="vy-chapter reveal${hero ? " has-hero" : ""}">${hero}<div class="vy-chapter-in"><span class="vy-n">Jour ${day.n}</span>${x.tag ? `<span class="vy-tag">${esc(x.tag)}</span>` : ""}<h3>${esc(dayLabel(day))}</h3>` +
    `<p>${esc((city ? city.name : day.city) + extra)} · ${plural(items.length, "moment")}${nPhotos ? " · " + plural(nPhotos, "photo") : ""}${esc(span)}</p>` +
    (nPhotos ? storyButtonHtml(day.n, nPhotos) : "") + `<div class="cn-dayreact-slot" data-dayreact="${esc(iso)}">${ctx.dayLikeHtml ? ctx.dayLikeHtml(iso, x.likes || [], x.dislikes || []) : ""}</div></div></div>` +
    `<div class="vy-line">${items.map(it => postHtml(ctx, iso, it)).join("")}</div></section>`;
}

/** « Où en est le voyage » : jour N sur total, ville, météo du jour, étapes, dernier moment, nouveautés depuis la dernière visite. */
function liveHtml(model){
  const lv = model.live;
  if (!lv || !lv.total) return "";
  const p = lv.progress;
  const title = p.status === "before" ? `Départ dans ${plural(p.until, "jour")}` : p.status === "after" ? `Voyage terminé · ${plural(p.total, "jour")}` : `Jour ${p.n} sur ${p.total}`;
  const where = p.status === "before" ? "" : esc(lv.cityName || "");
  const wx = p.status === "during" ? `<span class="cn-live-wx" data-wx="${esc(lv.todayISO)}" hidden></span>` : "";
  const route = lv.route.length > 1 ? `<ol class="cn-route" aria-label="Étapes du voyage">${lv.route.map(s => `<li class="${s.state}"><i aria-hidden="true"></i>${esc(s.name)}</li>`).join("")}</ol>` : "";
  const last = lv.last ? `<p class="cn-live-last">Dernier moment : <b>${esc(lv.last.title)}</b> · <span data-live-ago>${esc(lv.last.ago)}</span></p>` : "";
  const news = lv.news && lv.news.moments ? `<button type="button" class="cn-news" data-news="${esc(lv.news.first)}"><span aria-hidden="true">✨</span><span><b>${lv.news.moments} ${lv.news.moments > 1 ? "nouveaux moments" : "nouveau moment"}</b>${lv.news.photos ? ` · ${plural(lv.news.photos, "photo")}` : ""}<small>depuis votre dernière visite</small></span><em>Voir ›</em></button>` : "";
  return `<section class="cn-live" aria-label="Où en est le voyage">${news}` +
    `<div class="cn-live-head">${p.status === "during" ? `<span class="cn-pulse" aria-hidden="true"></span>` : ""}<div><b>${esc(title)}</b>${where || wx ? `<small>${where}${wx}</small>` : ""}</div></div>` +
    (p.status === "during" || p.status === "after" ? `<div class="cn-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%"></i></div>` : "") +
    route + last + `</section>`;
}

/** Stories : un rond par jour (vignette de la première photo), le plus récent d’abord ; toucher = revivre la journée. */
function storiesHtml(model, ctx){
  const days = model.days.filter(x => x.items.some(it => it.photos.length)).slice().reverse();
  if (!days.length) return "";
  return `<p class="cn-hint">Revivre une journée en diaporama</p><div class="cn-stories" aria-label="Revivre une journée">` + days.map(x => {
    const first = photosOfDay(x)[0];
    return `<button type="button" class="cn-story" data-story-day="${x.day.n}" aria-label="${esc(`Revivre le jour ${x.day.n}`)}">` +
      `<span class="cn-ring"><span class="cn-ico">${ctx.photoBtn(x.iso, first, { thumb: true, story: true })}</span></span><b>${esc(shortDate(x.day))}</b></button>`;
  }).join("") + `</div>`;
}

/** Coups de cœur : les journées et les moments aimés, par personne (puces) ou par tous. `model.favs` = { days, moments, likers } avec libellés. */
function heartsHtml(model, ctx){
  const f = model.favs || { days: [], moments: [], likers: [] };
  const bad = feedState.vote === "dislikes", icon = bad ? "👎" : "❤️";
  const cnt = f.counts || { likes: 0, dislikes: 0 };
  const votes = `<div class="cn-seg cn-vote" role="tablist" aria-label="Aimés ou pas aimés">` +
    `<button type="button" role="tab" data-vote="likes" aria-pressed="${!bad}" aria-selected="${!bad}">❤️ Aimés${cnt.likes ? ` <b>${cnt.likes}</b>` : ""}</button>` +
    `<button type="button" role="tab" data-vote="dislikes" aria-pressed="${bad}" aria-selected="${bad}">👎 Pas aimés${cnt.dislikes ? ` <b>${cnt.dislikes}</b>` : ""}</button></div>`;
  const chips = votes + `<div class="cn-days cn-who"><button type="button" data-who="" aria-pressed="${!feedState.who}">Tous</button>` +
    f.likers.map(a => `<button type="button" data-who="${esc(a)}" aria-pressed="${feedState.who === a}">${icon} ${esc(a)}</button>`).join("") + `</div>`;
  if (!f.days.length && !f.moments.length) {
    return chips + `<div class="vy-empty cn-empty"><span class="cn-empty-emo" aria-hidden="true">${icon}</span><p>${bad
      ? (feedState.who ? `${esc(feedState.who)} n’a rien marqué « pas aimé ».` : "Rien de « pas aimé » pour l’instant. Touchez le 👎 sous un moment ou une journée pour le noter.")
      : (feedState.who ? `${esc(feedState.who)} n’a pas encore de coup de cœur.` : "Pas encore de coup de cœur. Touchez le ❤️ sous un moment ou une journée pour le retrouver ici.")}</p></div>`;
  }
  const who = (list) => (feedState.who ? "" : `<small>${list.map(esc).join(" · ")}</small>`);
  const daysHtml = f.days.length ? `<h3 class="cn-fav-title">${bad ? "Journées pas aimées" : "Journées adorées"}</h3><div class="cn-favdays">` + f.days.map(d =>
    `<button type="button" class="cn-favday" data-goday="${d.n}">${icon} <span><b>Jour ${d.n}</b> ${esc(d.label)}</span>${who(d.who)}</button>`).join("") + `</div>` : "";
  const momentsHtml = f.moments.length ? `<h3 class="cn-fav-title">${bad ? "Moments pas aimés" : "Moments aimés"}</h3><div class="cn-favs">` + f.moments.map(m =>
    `<article class="cn-fav" role="button" tabindex="0" data-fav-open="${esc(m.iso + "|" + m.id)}" aria-label="${esc(`Ouvrir ${m.title}`)}">` +
    (m.photos.length ? ctx.photoBtn(m.iso, { id: m.id, name: m.photos[0], title: m.title }, { thumb: true, story: true }) : `<span class="cn-fav-ph">${icon}</span>`) +
    `<div><strong>${esc(m.title)}</strong><small>${esc(m.label)}${m.photos.length > 1 ? ` · ${m.photos.length} photos` : ""}</small>${who(m.who)}</div><span class="cn-fav-go" aria-hidden="true">›</span></article>`).join("") + `</div>` : "";
  return chips + daysHtml + momentsHtml;
}

const HELP_KEY = "voyage-trip-carnet-help";
const helpSeen = () => { try { return localStorage.getItem(HELP_KEY) === "1"; } catch (_) { return false; } };

/** Petite carte d’aide pour qui découvre le Carnet (affichée jusqu’à « J’ai compris » ; le ❤️ à poser n’est cité qu’à ceux qui peuvent le faire). */
function helpHtml(model){
  if (helpSeen()) return "";
  const lines = ["👆 Faites défiler pour suivre le voyage, jour après jour.", "🖼 Touchez une photo pour l’agrandir ; glissez pour voir les suivantes.", "▶ « Revivre la journée » : un diaporama avec de la musique."];
  if (!model.readOnly) lines.push("❤️ Touchez le cœur pour dire que vous avez aimé un moment ou une journée, 👎 si vous n’avez pas aimé.");
  return `<aside class="cn-help" role="note"><strong>Comment ça marche ?</strong><ul>${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` +
    `<button type="button" data-help-close>J’ai compris</button></aside>`;
}

/** Page entière du carnet (hors indicateurs de synchro, propres à l’écran). */
export function carnetHtml(model, ctx){
  const days = feedState.filter ? model.days.filter(x => x.day.n === feedState.filter) : model.days;
  const photos = model.days.flatMap(photosOfDay);
  const nMoments = model.days.reduce((s, x) => s + x.items.length, 0);
  const nCities = new Set(model.days.map(x => x.day.city)).size;
  const latest = model.hero || photos[photos.length - 1];   // couverture choisie à la main, sinon la dernière photo
  const stats = [[model.days.length, "jour"], [nMoments, "moment"], [photos.length, "photo"], [nCities, "ville"]];
  const cover = `<section class="cn-cover${latest ? "" : " empty"}">${latest ? ctx.photoBtn(latest.iso, latest, { cover: true }) : ""}` +
    `<div class="cn-cover-text"><p class="vy-kicker">${esc(model.datesLabel || "")}</p><h2>${esc(TRAVELERS.join(" & "))} ${esc(COUNTRY.in)}</h2>` +
    (model.days.length ? `<p class="cn-stats">${stats.map(([n, w]) => `<span><b data-count="${n}">${n}</b> ${w}${n > 1 ? "s" : ""}</span>`).join("")}</p>` : "") + `</div></section>`;
  const tab = (mode, label) => `<button type="button" role="tab" data-mode="${mode}" aria-pressed="${feedState.mode === mode}" aria-selected="${feedState.mode === mode}">${label}</button>`;
  const bar = `<div class="cn-toolbar"><div class="cn-seg" role="tablist" aria-label="Affichage">${tab("feed", "Journées")}${tab("hearts", "❤️ Coups de cœur")}</div>` +
    (feedState.mode === "hearts" ? "" : `<div class="cn-days" aria-label="Choisir un jour"><button type="button" data-fday="" aria-pressed="${!feedState.filter}">Tous les jours</button>` +
    model.days.slice().reverse().map(x => `<button type="button" data-fday="${x.day.n}" aria-pressed="${feedState.filter === x.day.n}" aria-label="${esc(`Jour ${x.day.n}, ${dayLabel(x.day)}`)}">${esc(shortDay(x.day))}</button>`).join("") + `</div>`) + `</div>`;
  let body;
  // Rien à montrer encore : la couverture, où en est le voyage et un message — pas d’onglets ni de compteurs à zéro
  if (!model.days.length) return helpHtml(model) + cover + liveHtml(model) + `<p class="vy-empty">${esc(model.emptyText || "Rien pour l’instant.")}</p>`;
  if (feedState.mode === "hearts") body = heartsHtml(model, ctx);
  else body = days.slice().reverse().map(x => dayCardHtml(ctx, x)).join("");
  return helpHtml(model) + cover + liveHtml(model) + storiesHtml(model, ctx) + bar + body;
}

/**
 * Étapes du voyage : la ville du moment est amenée au milieu de la bande (elle peut être hors écran en fin de voyage).
 * Sans effet tant que l’onglet est caché (largeur nulle) : l’écran rappelle cette fonction quand il s’affiche.
 */
export function centerRoute(root){
  root.querySelectorAll(".cn-route").forEach(r => {
    if (r.dataset.centered || !r.clientWidth) return;
    const now = r.querySelector("li.now") || [...r.querySelectorAll("li.done")].pop();
    if (now) r.scrollLeft = now.offsetLeft - (r.clientWidth - now.offsetWidth) / 2;
    r.dataset.centered = "1";
  });
}

let revealer = null;
let counted = false;

/** Branche la barre d’outils, les stories, les points des carrousels et l’apparition en douceur ; `again()` redessine. */
export function bindCarnet(root, again, ctx){
  root.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => { feedState.mode = b.dataset.mode; again(); }));
  root.querySelectorAll("[data-help-close]").forEach(b => b.addEventListener("click", () => {
    try { localStorage.setItem(HELP_KEY, "1"); } catch (_) { /* pas de stockage : la carte reviendra */ }
    const card = b.closest(".cn-help"); if (card) card.remove();
  }));
  root.querySelectorAll("[data-fav-open]").forEach(b => {
    const open = () => { const [iso, id] = b.dataset.favOpen.split("|"); if (ctx && ctx.openMoment) ctx.openMoment(iso, id); };
    b.addEventListener("click", open);
    b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
  root.querySelectorAll("[data-news]").forEach(b => b.addEventListener("click", () => {
    const key = b.dataset.news;
    feedState.mode = "feed"; feedState.filter = null; again();
    const post = [...root.querySelectorAll(".vy-post[data-post]")].find(p => p.dataset.post === key);
    if (post) { post.classList.add("in"); post.scrollIntoView({ block: "start", behavior: "smooth" }); post.classList.add("flash"); setTimeout(() => post.classList.remove("flash"), 2400); }
  }));
  centerRoute(root);
  bindCarousels(root);   // flèches des carrousels pour la souris (PC)
  root.querySelectorAll("[data-vote]").forEach(b => b.addEventListener("click", () => { feedState.vote = b.dataset.vote; feedState.who = null; again(); }));
  root.querySelectorAll("[data-who]").forEach(b => b.addEventListener("click", () => { feedState.who = b.dataset.who || null; again(); }));
  root.querySelectorAll("[data-goday]").forEach(b => b.addEventListener("click", () => { feedState.mode = "feed"; feedState.filter = Number(b.dataset.goday); again(); }));
  root.querySelectorAll("[data-fday]").forEach(b => b.addEventListener("click", () => { feedState.filter = b.dataset.fday ? Number(b.dataset.fday) : null; again(); }));
  root.querySelectorAll("[data-story-day]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); if (ctx && ctx.openStory) ctx.openStory(Number(b.dataset.storyDay)); }));
  root.querySelectorAll(".vy-car").forEach(car => {
    const post = car.closest(".vy-post");
    const dots = post.querySelectorAll(".vy-dots i");
    if (dots.length < 2) return;
    const count = post.querySelector(".vy-count");
    const sync = () => {
      const i = Math.min(dots.length - 1, Math.round(car.scrollLeft / Math.max(1, car.clientWidth)));
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
      if (count) count.textContent = `${i + 1} / ${dots.length}`;
    };
    car.addEventListener("scroll", sync, { passive: true });
    if (car.scrollLeft) sync();   // position restaurée après un redessin : points et compteur suivent
  });
  // Compteurs de la couverture qui montent (une fois, sauf si les animations sont réduites)
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm && !counted && root.querySelector("[data-count]")) {
    counted = true;
    root.querySelectorAll("[data-count]").forEach(b => {
      const n = Number(b.dataset.count), t0 = performance.now();
      if (n < 2) return;
      const tick = (t) => { const k = Math.min(1, (t - t0) / 700); b.textContent = String(Math.round(n * k)); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }
  // Apparition en douceur au défilement (rien si le navigateur ne sait pas observer : tout reste visible)
  const items = root.querySelectorAll(".reveal");
  // Redessin d’un carnet déjà affiché (`ctx.instant`) : tout reste visible, sans refaire l’apparition en fondu
  if ((ctx && ctx.instant) || !("IntersectionObserver" in window)) { items.forEach(n => n.classList.add("in")); return; }
  if (!revealer) revealer = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); revealer.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  items.forEach(n => revealer.observe(n));
}
